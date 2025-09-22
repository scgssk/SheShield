import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import CustomButton from '../components/CustomButton';
import LocationService, { LocationWithAddress } from '../services/LocationService';
import StorageService from '../services/StorageService';
import { StackNavigationProp } from '@react-navigation/stack';

type RootStackParamList = {
  // routes...
};

interface RideGuardianScreenProps {
  navigation: StackNavigationProp<RootStackParamList>;
}

interface Coordinate {
  latitude: number;
  longitude: number;
}

const { width, height } = Dimensions.get('window');

// Leaflet HTML template for OpenStreetMap
const MAP_HTML = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SheShield Map</title>
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
        html, body, #map { 
            height: 100%; 
            margin: 0; 
            padding: 0; 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .leaflet-container {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .custom-popup {
            font-size: 14px;
            max-width: 200px;
        }
        .leaflet-popup-content-wrapper {
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .leaflet-popup-tip {
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
    </style>
</head>
<body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
        // Initialize map - Centered on Chennai
        const map = L.map('map').setView([13.0827, 80.2707], 12);
        
        // Add OpenStreetMap tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }).addTo(map);
        
        // Route polyline - Route from Anna Nagar to T. Nagar, Chennai
        const routeCoords = [
            [13.0833, 80.2138],  // Anna Nagar West, Chennai
            [13.0750, 80.2200],  // Near Nungambakkam
            [13.0400, 80.2350],  // Near Saidapet
            [13.0270, 80.2390]   // T. Nagar, Chennai
        ];
        
        const routeLine = L.polyline(routeCoords, {
            color: '#4A90E2',
            weight: 4,
            opacity: 0.8,
            dashArray: '10, 10'
        }).addTo(map);
        
        // Start marker - Anna Nagar West
        const startMarker = L.marker([13.0833, 80.2138], {
            icon: L.divIcon({
                html: '<div style="background: #4A90E2; color: white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">🚗</div>',
                iconSize: [24, 24],
                className: 'custom-div-icon'
            })
        }).addTo(map)
        .bindPopup('<b>Trip Start</b><br>Anna Nagar West, Chennai')
        .openPopup();
        
        // End marker - T. Nagar
        const endMarker = L.marker([13.0270, 80.2390], {
            icon: L.divIcon({
                html: '<div style="background: #7ED321; color: white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">🏁</div>',
                iconSize: [24, 24],
                className: 'custom-div-icon'
            })
        }).addTo(map)
        .bindPopup('<b>Destination</b><br>T. Nagar, Chennai');
        
        // Current location marker
        let currentMarker = null;
        let currentPolyline = null;
        
        // Message handler for React Native
        window.postMessage = (data) => {
            if (typeof window.ReactNativeWebView !== 'undefined') {
                window.ReactNativeWebView.postMessage(JSON.stringify(data));
            }
        };
        
        // Listen for messages from React Native
        document.addEventListener('message', (event) => {
            const data = JSON.parse(event.data);
            if (data.type === 'updateLocation') {
                const { lat, lng, address, isTracking, deviationDetected } = data;
                
                // Update or create current location marker
                if (currentMarker) {
                    currentMarker.setLatLng([lat, lng]);
                } else {
                    const iconColor = deviationDetected ? '#E74C3C' : '#7ED321';
                    const iconText = deviationDetected ? '⚠️' : '📍';
                    
                    currentMarker = L.marker([lat, lng], {
                        icon: L.divIcon({
                            html: \`<div style="background: \${iconColor}; color: white; border-radius: 50%; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: bold; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);">\${iconText}</div>\`,
                            iconSize: [30, 30],
                            className: 'current-location-marker'
                        })
                    }).addTo(map)
                    .bindPopup(\`<div class="custom-popup"><b>\${iconText} You are here</b><br>\${address}</div>\`);
                }
                
                // Update popup
                if (currentMarker) {
                    currentMarker.bindPopup(\`<div class="custom-popup"><b>\${deviationDetected ? '⚠️ ALERT' : '📍 Current Location'}</b><br>\${address}</div>\`);
                }
                
                // Update route tracking line
                if (isTracking && data.routeCoords) {
                    if (currentPolyline) {
                        map.removeLayer(currentPolyline);
                    }
                    const routeColor = deviationDetected ? '#E74C3C' : '#7ED321';
                    currentPolyline = L.polyline(data.routeCoords, {
                        color: routeColor,
                        weight: 5,
                        opacity: 0.9
                    }).addTo(map);
                }
                
                // Fit map to show route and current location
                if (isTracking) {
                    map.fitBounds(routeLine.getBounds().pad(0.1));
                } else {
                    map.setView([lat, lng], 15);
                }
                
                // Send map ready status back
                postMessage({ type: 'mapReady', status: 'success' });
            }
        });
        
        // Send initial ready message
        setTimeout(() => {
            postMessage({ type: 'mapReady', status: 'initial' });
        }, 1000);
        
        // Handle map click
        map.on('click', function(e) {
            postMessage({ 
                type: 'mapClicked', 
                lat: e.latlng.lat, 
                lng: e.latlng.lng 
            });
        });
    </script>
</body>
</html>
`;

const mockUsualRoute: Coordinate[] = [
  { latitude: 13.0833, longitude: 80.2138 }, // Anna Nagar West, Chennai
  { latitude: 13.0750, longitude: 80.2200 }, // Near Nungambakkam
  { latitude: 13.0400, longitude: 80.2350 }, // Near Saidapet
  { latitude: 13.0270, longitude: 80.2390 }, // T. Nagar, Chennai
];

const RideGuardianScreen: React.FC<RideGuardianScreenProps> = ({ navigation }) => {
  const [locationData, setLocationData] = useState<LocationWithAddress | null>(null);
  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [deviationDetected, setDeviationDetected] = useState<boolean>(false);
  const [totalDistance, setTotalDistance] = useState<number>(0);
  const [currentRoute, setCurrentRoute] = useState<Coordinate[]>([]);
  const [locationStatus, setLocationStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const webViewRef = useRef<WebView | null>(null);
  const watchId = useRef<number | null>(null);

  useEffect(() => {
    getInitialLocation();
    
    return () => {
      if (watchId.current !== null) {
        LocationService.clearWatch(watchId.current);
      }
    };
  }, []);

  const getInitialLocation = async () => {
    setLocationStatus('loading');
    try {
      const locationWithAddress = await LocationService.getLocationWithAddress();
      if (locationWithAddress) {
        setLocationData(locationWithAddress);
        setLocationStatus('success');
        updateMapLocation(locationWithAddress, false, false);
      } else {
        throw new Error('No location data');
      }
    } catch (error) {
      console.error('Location error:', error);
      setLocationStatus('error');
      
      const mockLocation: LocationWithAddress = {
        coords: { latitude: 13.0833, longitude: 80.2138 },
        address: 'Anna Nagar West, Chennai',
        fullAddress: 'Anna Nagar West, Chennai, Tamil Nadu, India',
        isDemo: true
      };
      setLocationData(mockLocation);
      setLocationStatus('success');
      updateMapLocation(mockLocation, false, false);
    }
  };

  const updateMapLocation = (location: LocationWithAddress, tracking: boolean, deviation: boolean) => {
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        window.postMessage({
          type: 'updateLocation',
          lat: ${location.coords.latitude},
          lng: ${location.coords.longitude},
          address: "${location.address.replace(/"/g, '\\"')}",
          isTracking: ${tracking},
          deviationDetected: ${deviation},
          routeCoords: ${JSON.stringify(currentRoute.map(c => [c.latitude, c.longitude]))}
        });
        true;
      `);
    }
  };

  const startRideTracking = async () => {
    if (!locationData) {
      Alert.alert('No Location', 'Unable to get your location.');
      return;
    }

    const hasPermission = await LocationService.requestLocationPermission();
    if (!hasPermission) {
      Alert.alert('Permission Required', 'Location access is needed for ride tracking');
      return;
    }

    setIsTracking(true);
    setCurrentRoute([locationData.coords]);
    setDeviationDetected(false);
    setTotalDistance(0);

    watchId.current = LocationService.watchPosition(
      async (position) => {
        const coords = position.coords;
        
        // Only geocode every 30 seconds to avoid rate limiting
        let updatedLocation = locationData;
        if (!locationData || 
            Math.abs(coords.latitude - locationData.coords.latitude) > 0.001 || 
            Math.abs(coords.longitude - locationData.coords.longitude) > 0.001) {
          
          try {
            const geocodeResult = await LocationService.reverseGeocode(coords.latitude, coords.longitude);
            
            updatedLocation = {
              coords,
              address: geocodeResult?.address || `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`,
              fullAddress: geocodeResult?.fullAddress || `Lat: ${coords.latitude.toFixed(6)}, Lon: ${coords.longitude.toFixed(6)}`,
              isDemo: false
            };
            
            setLocationData(updatedLocation);
          } catch (error) {
            console.log('Geocoding failed during tracking, using coordinates');
            updatedLocation = {
              coords,
              address: `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`,
              fullAddress: `Lat: ${coords.latitude.toFixed(6)}, Lon: ${coords.longitude.toFixed(6)}`,
              isDemo: false
            };
            setLocationData(updatedLocation);
          }
        } else {
          updatedLocation = {
            ...locationData,
            coords
          };
        }

        setCurrentRoute(prev => {
          const newRoute = [...prev, coords];
          if (newRoute.length > 1) {
            const distance = LocationService.calculateDistance(
              newRoute[newRoute.length - 2].latitude,
              newRoute[newRoute.length - 2].longitude,
              coords.latitude,
              coords.longitude
            );
            setTotalDistance(prevDist => prevDist + distance);
          }
          return newRoute;
        });

        // Check for route deviation
        if (currentRoute.length > 3) {
          const onRoute = LocationService.isOnRoute(coords, mockUsualRoute);
          if (!onRoute && !deviationDetected) {
            setDeviationDetected(true);
            triggerDetourAlert();
          }
        }

        // Update map
        updateMapLocation(updatedLocation, true, deviationDetected);
      },
      (error) => {
        console.error('Location tracking error:', error);
      },
      { 
        distanceFilter: 15,
        enableHighAccuracy: false 
      }
    );

    Alert.alert('Tracking Started', `Started from: ${locationData.fullAddress}`);
  };

  const stopRideTracking = async () => {
    if (watchId.current !== null) {
      LocationService.clearWatch(watchId.current);
      watchId.current = null;
    }

    setIsTracking(false);

    // Save ride data
    if (currentRoute.length > 0 && locationData) {
      await StorageService.saveRideData({
        route: currentRoute,
        usualRoute: mockUsualRoute,
        totalDistance,
        deviationDetected,
        startTime: new Date().toISOString(),
        startAddress: locationData.address,
        endAddress: locationData.address,
      });
    }

    Alert.alert(
      'Tracking Stopped',
      `Ride completed!\nDistance: ${Math.round(totalDistance)}m\n${deviationDetected ? '⚠️ Detour detected' : '✅ Safe route'}`,
      [{ text: 'OK' }]
    );
  };

  const triggerDetourAlert = () => {
    Alert.alert(
      '⚠️ Route Deviation Detected',
      `You're at: ${locationData?.address || 'Unknown'}\n\nYour route has deviated by more than 50m. Send alert?`,
      [
        {
          text: 'Send SOS',
          onPress: () => {
            Alert.alert('SOS Sent', `Alert sent from: ${locationData?.address || 'Unknown'}`);
          },
          style: 'destructive',
        },
        { text: 'Continue', style: 'cancel' },
        { text: 'Recalculate', onPress: () => setDeviationDetected(false) },
      ]
    );
  };

  const renderLocationStatus = () => {
    if (locationStatus === 'loading') {
      return (
        <View style={styles.statusContainer}>
          <Text style={styles.statusText}>🔄 Loading location...</Text>
        </View>
      );
    }

    if (locationData) {
      return (
        <View style={styles.statusContainer}>
          <Text style={styles.statusText} numberOfLines={1} ellipsizeMode="tail">
            📍 {locationData.fullAddress}
          </Text>
          <Text style={styles.statusSubtext}>
            {locationData.isDemo ? '(Demo Mode)' : '(Live Location)'}
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.statusContainer}>
        <Text style={[styles.statusText, { color: '#E74C3C' }]}>❌ No location</Text>
      </View>
    );
  };

  const onWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'mapReady') {
        console.log('Map is ready:', data.status);
        if (locationData) {
          updateMapLocation(locationData, isTracking, deviationDetected);
        }
      } else if (data.type === 'mapClicked') {
        console.log('Map clicked at:', data.lat, data.lng);
        // Handle map clicks if needed
      }
    } catch (error) {
      console.error('WebView message error:', error);
    }
  };

  if (locationStatus === 'loading' && !locationData) {
    return (
      <RNSafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading SheShield Map</Text>
          <Text style={styles.subText}>Using OpenStreetMap</Text>
        </View>
      </RNSafeAreaView>
    );
  }

  return (
    <RNSafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.webViewContainer}>
        <WebView
          ref={webViewRef}
          source={{ html: MAP_HTML }}
          style={styles.map}
          scalesPageToFit={true}
          scrollEnabled={false}
          bounces={false}
          onMessage={onWebViewMessage}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={styles.loadingOverlay}>
              <Text style={styles.loadingTextMap}>Loading OpenStreetMap...</Text>
            </View>
          )}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.error('WebView error:', nativeEvent);
          }}
        />
      </View>

      <View style={styles.bottomCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>
            {isTracking ? `🟢 Tracking (${Math.round(totalDistance)}m)` : '🚗 Ride Guardian'}
          </Text>
          <Text style={styles.mapProviderText}>🗺️ OpenStreetMap</Text>
        </View>

        {renderLocationStatus()}

        <View style={styles.buttonContainer}>
          {isTracking ? (
            <>
              <View style={styles.statusRow}>
                <Text style={[
                  styles.statusIndicator, 
                  deviationDetected ? styles.dangerStatus : styles.safeStatus
                ]}>
                  {deviationDetected ? '⚠️ DETOUR DETECTED' : '✅ ON ROUTE'}
                </Text>
              </View>
              <CustomButton
                title="Stop Tracking"
                onPress={stopRideTracking}
                style={styles.stopButton}
              />
            </>
          ) : locationStatus === 'success' ? (
            <CustomButton
              title="Start Tracking"
              onPress={startRideTracking}
              style={styles.startButton}
            />
          ) : (
            <TouchableOpacity 
              style={styles.retryButton} 
              onPress={getInitialLocation}
            >
              <Text style={styles.retryText}>Retry Location</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </RNSafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  webViewContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(245, 247, 250, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingTextMap: {
    fontSize: 16,
    color: '#4A90E2',
    fontWeight: '600',
  },
  bottomCard: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'white',
    borderRadius: 16,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 2,
  },
  mapProviderText: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  statusContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 2,
  },
  statusSubtext: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  statusRow: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  statusIndicator: {
    fontSize: 12,
    fontWeight: 'bold',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  safeStatus: {
    backgroundColor: '#7ED321',
    color: 'white',
  },
  dangerStatus: {
    backgroundColor: '#E74C3C',
    color: 'white',
  },
  buttonContainer: {
    padding: 16,
  },
  startButton: {
    backgroundColor: '#7ED321',
  },
  stopButton: {
    backgroundColor: '#E74C3C',
  },
  retryButton: {
    padding: 12,
    backgroundColor: '#4A90E2',
    borderRadius: 8,
    alignItems: 'center',
  },
  retryText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4A90E2',
    marginBottom: 8,
  },
  subText: {
    fontSize: 16,
    color: '#7F8C8D',
  },
});

export default RideGuardianScreen;