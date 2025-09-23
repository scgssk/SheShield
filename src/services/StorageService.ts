import AsyncStorage from '@react-native-async-storage/async-storage';

interface FlaggedMessage {
  message: string;
  timestamp: string;
}

interface RideData {
  timestamp: string;
  [key: string]: any;
}

interface User {
  name?: string;
  email: string;
  password: string;
  aadhar?: string;
  isNewUser: boolean;
}

class StorageService {
  // Emergency contact storage
  static async setEmergencyContact(contact: string): Promise<boolean> {
    try {
      await AsyncStorage.setItem('emergencyContact', contact);
      return true;
    } catch (error) {
      console.error('Error saving emergency contact:', error);
      return false;
    }
  }

  static async getEmergencyContact(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem('emergencyContact');
    } catch (error) {
      console.error('Error retrieving emergency contact:', error);
      return null;
    }
  }

  // SOS keyword storage
  static async setSOSKeyword(keyword: string): Promise<boolean> {
    try {
      await AsyncStorage.setItem('sosKeyword', keyword);
      return true;
    } catch (error) {
      console.error('Error saving SOS keyword:', error);
      return false;
    }
  }

  static async getSOSKeyword(): Promise<string> {
    try {
      return (await AsyncStorage.getItem('sosKeyword')) || 'I need help';
    } catch (error) {
      console.error('Error retrieving SOS keyword:', error);
      return 'I need help';
    }
  }

  // Flagged messages storage
  static async addFlaggedMessage(message: any): Promise<boolean> {
    try {
      const existing = await this.getFlaggedMessages();
      const updated = [...existing, { ...message, timestamp: new Date().toISOString() }];
      await AsyncStorage.setItem('flaggedMessages', JSON.stringify(updated));
      return true;
    } catch (error) {
      console.error('Error adding flagged message:', error);
      return false;
    }
  }

  static async getFlaggedMessages(): Promise<FlaggedMessage[]> {
    try {
      const data = await AsyncStorage.getItem('flaggedMessages');
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error retrieving flagged messages:', error);
      return [];
    }
  }

  static async clearFlaggedMessages(): Promise<boolean> {
    try {
      await AsyncStorage.removeItem('flaggedMessages');
      return true;
    } catch (error) {
      console.error('Error clearing flagged messages:', error);
      return false;
    }
  }

  // Ride tracking data
  static async saveRideData(routeData: any): Promise<boolean> {
    try {
      const timestamp = new Date().toISOString();
      const rideData: RideData = { ...routeData, timestamp };
      await AsyncStorage.setItem(`ride_${timestamp}`, JSON.stringify(rideData));
      return true;
    } catch (error) {
      console.error('Error saving ride data:', error);
      return false;
    }
  }

  static async getRideHistory(): Promise<RideData[]> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const rideKeys = keys.filter(key => key.startsWith('ride_'));
      const rideData: RideData[] = [];
      
      for (const key of rideKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          rideData.push({ id: key, ...JSON.parse(data) });
        }
      }
      
      return rideData;
    } catch (error) {
      console.error('Error retrieving ride history:', error);
      return [];
    }
  }

  // User management
  static async saveUser(user: User): Promise<boolean> {
    try {
      await AsyncStorage.setItem('userData', JSON.stringify(user));
      return true;
    } catch (error) {
      console.error('Error saving user:', error);
      return false;
    }
  }

  static async getUser(): Promise<User | null> {
    try {
      const data = await AsyncStorage.getItem('userData');
      return data ? JSON.parse(data) as User : null;
    } catch (error) {
      console.error('Error retrieving user:', error);
      return null;
    }
  }

  static async deleteUser(): Promise<boolean> {
    try {
      console.log('Starting user data deletion...');
      
      // Get all keys first
      const allKeys = await AsyncStorage.getAllKeys();
      console.log('Found keys:', allKeys);
      
      // Remove user-specific data
      const keysToRemove: string[] = [];
      
      // User data
      keysToRemove.push('userData');
      
      // Permissions
      keysToRemove.push('permissionsGranted');
      
      // Settings
      keysToRemove.push('emergencyContact');
      keysToRemove.push('sosKeyword');
      keysToRemove.push('settings');
      
      // Safety data
      keysToRemove.push('flaggedMessages');
      
      // Ride history
      const rideKeys = allKeys.filter(key => key.startsWith('ride_'));
      keysToRemove.push(...rideKeys);
      
      // User-specific data
      const userKeys = allKeys.filter(key => 
        key.startsWith('user_') || 
        key === 'lastLogin' ||
        key === 'onboardingComplete'
      );
      keysToRemove.push(...userKeys);
      
      console.log('Keys to remove:', keysToRemove);
      
      // Remove all identified keys
      if (keysToRemove.length > 0) {
        await AsyncStorage.multiRemove(keysToRemove);
        console.log(`Removed ${keysToRemove.length} keys`);
      }
      
      // Clear any remaining app-specific data (be careful with this)
      const appKeys = allKeys.filter(key => 
        key.startsWith('SheShield_') || 
        key.includes('safety')
      );
      if (appKeys.length > 0) {
        await AsyncStorage.multiRemove(appKeys);
        console.log(`Removed additional ${appKeys.length} app keys`);
      }
      
      console.log('User deletion completed successfully');
      return true;
    } catch (error) {
      console.error('Error deleting user data:', error);
      return false;
    }
  }

  // Generic storage helpers
  static async setItem(key: string, value: string): Promise<boolean> {
    try {
      await AsyncStorage.setItem(key, value);
      return true;
    } catch (error) {
      console.error(`Error setting item ${key}:`, error);
      return false;
    }
  }

  static async getItem(key: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      console.error(`Error getting item ${key}:`, error);
      return null;
    }
  }

  static async removeItem(key: string): Promise<boolean> {
    try {
      await AsyncStorage.removeItem(key);
      return true;
    } catch (error) {
      console.error(`Error removing item ${key}:`, error);
      return false;
    }
  }

  // Permission management
  static async savePermissions(permissions: {
    location: boolean;
    microphone: boolean;
    grantedAt: string;
  }): Promise<boolean> {
    try {
      await AsyncStorage.setItem('permissionsGranted', JSON.stringify(permissions));
      return true;
    } catch (error) {
      console.error('Error saving permissions:', error);
      return false;
    }
  }

  static async getPermissions(): Promise<{
    location: boolean;
    microphone: boolean;
    grantedAt?: string;
  } | null> {
    try {
      const data = await AsyncStorage.getItem('permissionsGranted');
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error retrieving permissions:', error);
      return null;
    }
  }

  // Onboarding status
  static async setOnboardingComplete(): Promise<boolean> {
    try {
      await AsyncStorage.setItem('onboardingComplete', 'true');
      return true;
    } catch (error) {
      console.error('Error marking onboarding complete:', error);
      return false;
    }
  }

  static async isOnboardingComplete(): Promise<boolean> {
    try {
      const data = await AsyncStorage.getItem('onboardingComplete');
      return data === 'true';
    } catch (error) {
      console.error('Error checking onboarding status:', error);
      return false;
    }
  }
// Add this to your existing StorageService

// Shake detection settings
// Add these to your StorageService class if they're missing

// Shake detection enable/disable
static async setShakeDetection(enabled: boolean): Promise<boolean> {
  try {
    await AsyncStorage.setItem('shakeDetection', enabled.toString());
    return true;
  } catch (error) {
    console.error('Error saving shake detection setting:', error);
    return false;
  }
}

static async getShakeDetection(): Promise<boolean> {
  try {
    const data = await AsyncStorage.getItem('shakeDetection');
    return data === 'true';
  } catch (error) {
    console.error('Error retrieving shake detection setting:', error);
    return true; // Default to enabled
  }
}

// Shake sensitivity (this should already be there)
static async setShakeSensitivity(level: 'low' | 'medium' | 'high'): Promise<boolean> {
  try {
    await AsyncStorage.setItem('shakeSensitivity', level);
    return true;
  } catch (error) {
    console.error('Error saving shake sensitivity:', error);
    return false;
  }
}

static async getShakeSensitivity(): Promise<'low' | 'medium' | 'high'> {
  try {
    const level = await AsyncStorage.getItem('shakeSensitivity');
    return (level as 'low' | 'medium' | 'high') || 'low'; // Default to 'low'
  } catch (error) {
    console.error('Error retrieving shake sensitivity:', error);
    return 'low'; // Default to 'low'
  }
}

}

export default StorageService;
export type { User, FlaggedMessage, RideData };