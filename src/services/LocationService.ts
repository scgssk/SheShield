import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

interface Position {
  coords: {
    latitude: number;
    longitude: number;
    [key: string]: any;
  };
  [key: string]: any;
}

type SuccessCallback = (position: Position) => void;
type ErrorCallback = (error: any) => void;

interface WatchOptions {
  enableHighAccuracy?: boolean;
  distanceFilter?: number;
  interval?: number;
  [key: string]: any;
}

interface RoutePoint {
  latitude: number;
  longitude: number;
}

interface GeocodeResult {
  place_id: number;
  licence: string;
  osm_type: string;
  osm_id: number;
  lat: string;
  lon: string;
  class: string;
  type: string;
  place_rank: number;
  importance: number;
  addresstype: string;
  name: string;
  display_name: string;
  address: {
    [key: string]: string;
  };
  boundingbox: string[];
}

interface LocationWithAddress {
  coords: Coords;
  address: string;
  fullAddress: string;
  isDemo: boolean;
}

interface Coords {
  latitude: number;
  longitude: number;
}

class LocationService {
  // Nominatim API base URL for reverse geocoding
  private static readonly NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
  
  static requestLocationPermission = async (): Promise<boolean> => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message: 'SheShield needs access to your location to ensure your safety.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        },
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    // iOS permission handled automatically by Geolocation
    return true;
  };

  static getCurrentPosition = (successCallback: SuccessCallback, errorCallback: ErrorCallback): void => {
    Geolocation.getCurrentPosition(
      successCallback,
      errorCallback,
      { 
        enableHighAccuracy: false,
        timeout: 30000,
        maximumAge: 30000
      }
    );
  };

  static watchPosition = (successCallback: SuccessCallback, errorCallback: ErrorCallback, options: WatchOptions = {}): number => {
    const defaultOptions = {
      enableHighAccuracy: false,
      distanceFilter: 20,
      timeout: 30000,
      maximumAge: 30000,
      ...options
    };

    return Geolocation.watchPosition(
      successCallback,
      (error) => {
        console.log('Location watch error:', error.code, error.message);
        errorCallback(error);
      },
      defaultOptions
    );
  };

  static clearWatch = (watchId: number): void => {
    Geolocation.clearWatch(watchId);
  };

  // Reverse geocode coordinates to human-readable address using OpenStreetMap Nominatim
  static async reverseGeocode(latitude: number, longitude: number): Promise<{ address: string; fullAddress: string } | null> {
    try {
      const url = `${this.NOMINATIM_URL}?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;
      
      console.log('Reverse geocoding URL:', url);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'SheShield/1.0 (contact@example.com)', // Nominatim requires User-Agent
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: GeocodeResult = await response.json();
      
      if (data && data.display_name) {
        // Create concise address for display
        const addressParts = [];
        
        if (data.address.road) addressParts.push(data.address.road);
        if (data.address.neighbourhood) addressParts.push(data.address.neighbourhood);
        if (data.address.city || data.address.town) {
          addressParts.push(data.address.city || data.address.town);
        }
        if (data.address.state) addressParts.push(data.address.state);
        if (data.address.country) addressParts.push(data.address.country);

        const address = addressParts.length > 0 ? addressParts.join(', ') : data.display_name;
        const fullAddress = data.display_name;

        console.log('Geocoding result:', { address, fullAddress });
        return { address, fullAddress };
      }

      return null;
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      
      // Fallback to coordinates if geocoding fails
      return {
        address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
        fullAddress: `Lat: ${latitude.toFixed(6)}, Lon: ${longitude.toFixed(6)}`
      };
    }
  }

  // Get location with address
  static async getLocationWithAddress(): Promise<LocationWithAddress | null> {
    return new Promise((resolve) => {
      this.getCurrentPosition(
        async (position) => {
          const coords: Coords = position.coords;
          const geocodeResult = await this.reverseGeocode(coords.latitude, coords.longitude);
          
          if (geocodeResult) {
            resolve({
              coords,
              address: geocodeResult.address,
              fullAddress: geocodeResult.fullAddress,
              isDemo: false
            });
          } else {
            resolve(null);
          }
        },
        (error) => {
          console.error('Location with address error:', error);
          
          // Fallback to mock location with mock address
          if (error.code === 3) { // TIMEOUT
            console.log('Using mock location with address');
            const mockLocation: LocationWithAddress = {
              coords: {
                latitude: 37.7749,
                longitude: -122.4194
              },
              address: 'San Francisco, CA, USA',
              fullAddress: 'San Francisco, California, United States',
              isDemo: true
            };
            resolve(mockLocation);
          } else {
            resolve(null);
          }
        }
      );
    });
  }

  // Calculate distance between two coordinates (Haversine formula)
  static calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  };

  static isOnRoute = (currentLocation: RoutePoint, routePoints: RoutePoint[], tolerance: number = 50): boolean => {
    return routePoints.some(point => {
      const distance = this.calculateDistance(
        currentLocation.latitude,
        currentLocation.longitude,
        point.latitude,
        point.longitude
      );
      return distance <= tolerance;
    });
  };
}

export default LocationService;
export type { LocationWithAddress, Coords };