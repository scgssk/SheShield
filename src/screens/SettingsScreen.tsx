import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Switch,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity, 
} from 'react-native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';
import StorageService from '../services/StorageService';
import { StackNavigationProp } from '@react-navigation/stack';

type RootStackParamList = {
  // routes...
};

interface SettingsScreenProps {
  navigation: StackNavigationProp<RootStackParamList>;
}

const SettingsScreen: React.FC<SettingsScreenProps> = ({ navigation }) => {
  const [emergencyContact, setEmergencyContact] = useState<string>('');
  const [sosKeyword, setSOSKeyword] = useState<string>('');
  const [smsMonitoring, setSMSMonitoring] = useState<boolean>(true);
  const [locationTracking, setLocationTracking] = useState<boolean>(true);
  const [voiceSOS, setVoiceSOS] = useState<boolean>(true);
  const [userData, setUserData] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  useEffect(() => {
    loadSettings();
    loadUserData();
  }, []);

  const loadSettings = async () => {
    const contact = await StorageService.getEmergencyContact();
    const keyword = await StorageService.getSOSKeyword();
    setEmergencyContact(contact || '');
    setSOSKeyword(keyword || 'I need help');
  };

  const loadUserData = async () => {
    try {
      const userDataString = await StorageService.getItem('userData');
      if (userDataString) {
        const user = JSON.parse(userDataString);
        setUserData(user);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const saveSettings = async () => {
    const contactSaved = await StorageService.setEmergencyContact(emergencyContact);
    const keywordSaved = await StorageService.setSOSKeyword(sosKeyword);
    
    if (contactSaved && keywordSaved) {
      Alert.alert(
        'Settings Saved',
        'Your safety settings have been updated successfully.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } else {
      Alert.alert('Error', 'Failed to save settings. Please try again.');
    }
  };

  const deleteAccount = async () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all associated data including flagged messages, ride history, and settings. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              // Clear all user data
              await StorageService.deleteUser();
              
              // Clear current state
              setUserData(null);
              setEmergencyContact('');
              setSOSKeyword('I need help');
              setSmsMonitoring(true);
              setLocationTracking(true);
              setVoiceSOS(true);
              
              Alert.alert(
                'Account Deleted',
                'Your account has been permanently deleted. All your data has been removed from the device.',
                [
                  {
                    text: 'Go to Login',
                    onPress: () => {
                      navigation.reset({
                        index: 0,
                        routes: [{ name: 'Onboarding' }],
                      });
                    }
                  }
                ]
              );
            } catch (error) {
              console.error('Error deleting account:', error);
              Alert.alert(
                'Error',
                'Failed to delete account. Please try again.',
                [{ text: 'OK' }]
              );
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const logout = async () => {
    Alert.alert(
      'Logout',
      'You will need to sign in again to access your safety features.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: () => {
            // Clear sensitive data but keep user account
            StorageService.setItem('lastLogin', JSON.stringify({
              email: userData?.email,
              logoutTime: new Date().toISOString()
            }));
            
            navigation.reset({
              index: 0,
              routes: [{ name: 'Onboarding' }],
            });
          },
        },
      ]
    );
  };

  const validateContact = (contact: string): boolean => {
    const phoneRegex = /^[\+]?[0-9\s\-\(\)]{10,15}$/;
    return phoneRegex.test(contact.replace(/\s/g, ''));
  };

  const handleContactChange = (text: string) => {
    // Allow numbers, spaces, +, -, (), for Indian numbers
    const cleaned = text.replace(/[^\+0-9\s\-\(\)]/g, '');
    setEmergencyContact(cleaned);
  };

  const renderToggleItem = (
    label: string, 
    value: boolean, 
    onValueChange: (value: boolean) => void, 
    description: string
  ) => (
    <View style={styles.toggleItem}>
      <View style={styles.toggleContent}>
        <Text style={styles.toggleLabel}>{label}</Text>
        <Text style={styles.toggleDescription}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#E0E0E0', true: '#4A90E2' }}
        thumbColor={value ? '#FFFFFF' : '#F5F5F5'}
      />
    </View>
  );

  const renderUserInfo = () => (
    <View style={styles.userInfoContainer}>
      <View style={styles.userHeader}>
        <Text style={styles.userTitle}>Account Information</Text>
        <Text style={styles.userEmail}>{userData?.email}</Text>
      </View>
      
      {userData?.name && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Name:</Text>
          <Text style={styles.infoValue}>{userData.name}</Text>
        </View>
      )}
      
      {userData?.aadhar && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Aadhar:</Text>
          <Text style={styles.infoValue}>{userData.aadhar.replace(/(\d{4})(\d{4})(\d{4})/, '$1-$2-$3')}</Text>
        </View>
      )}
    </View>
  );

  const renderAccountActions = () => (
    <View style={styles.accountActions}>
      <TouchableOpacity style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
      
      <CustomButton
        title={isDeleting ? "Deleting..." : "Delete Account"}
        onPress={deleteAccount}
        variant="secondary"
        disabled={isDeleting}
        style={styles.deleteButton}
      />
    </View>
  );

  if (!userData) {
    return (
      <RNSafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </RNSafeAreaView>
    );
  }

  return (
    <RNSafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* User Information Section */}
        {renderUserInfo()}

        <Text style={styles.sectionTitle}>Emergency Contact</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Emergency Contact</Text>
          <TextInput
            style={[
              styles.textInput,
              !validateContact(emergencyContact) && emergencyContact.length > 0 && styles.errorInput
            ]}
            value={emergencyContact}
            onChangeText={handleContactChange}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
            autoCapitalize="none"
          />
          {!validateContact(emergencyContact) && emergencyContact.length > 0 && (
            <Text style={styles.errorText}>Please enter a valid phone number (10-15 digits)</Text>
          )}
          <Text style={styles.inputHelper}>This contact will receive your SOS alerts</Text>
        </View>

        <Text style={styles.sectionTitle}>Voice SOS Settings</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>SOS Keyword</Text>
          <TextInput
            style={styles.textInput}
            value={sosKeyword}
            onChangeText={setSOSKeyword}
            placeholder="help me"
          />
          <Text style={styles.inputDescription}>
            Say this phrase to trigger emergency alert (case insensitive)
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Safety Features</Text>
        
        {renderToggleItem(
          'Smart Chat Safety',
          smsMonitoring,
          setSMSMonitoring,
          'Monitor incoming messages for potential threats and harassment'
        )}
        
        {renderToggleItem(
          'Location Tracking',
          locationTracking,
          setLocationTracking,
          'Track your location for ride safety and emergency response in Chennai'
        )}
        
        {renderToggleItem(
          'Voice SOS',
          voiceSOS,
          setVoiceSOS,
          'Enable voice-activated emergency alerts with keyword detection'
        )}

        {/* <View style={styles.sectionSpacer} /> */}
        <View style={styles.buttonContainer}>
        <CustomButton 
          title="Save Settings" 
          onPress={saveSettings}
          variant="primary"
        />
        <CustomButton 
          title="Test SOS" 
          onPress={() => Alert.alert('Test', 'SOS system is active! Say your keyword to test.')}
          variant="secondary"
          style={styles.testButton}
        />
        
        {/* Account Actions */}
        {renderAccountActions()}
      </View>
      </ScrollView>

      
    </RNSafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  scrollView: {
    flex: 1,
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#4A90E2',
    textAlign: 'center',
  },
  // User Info Section
  userInfoContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  userHeader: {
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  userTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: '#4A90E2',
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8F9FA',
  },
  infoLabel: {
    fontSize: 14,
    color: '#6C757D',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#2C3E50',
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 24,
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  errorInput: {
    borderColor: '#E74C3C',
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 12,
    marginTop: 4,
  },
  inputDescription: {
    fontSize: 14,
    color: '#7F8C8D',
    marginTop: 4,
  },
  inputHelper: {
    fontSize: 12,
    color: '#7F8C8D',
    marginTop: 4,
    fontStyle: 'italic',
  },
  toggleItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  toggleContent: {
    flex: 1,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 2,
  },
  toggleDescription: {
    fontSize: 14,
    color: '#7F8C8D',
  },
  sectionSpacer: {
    height: 100,
  },
  buttonContainer: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: '#F5F7FA',
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
  },
  testButton: {
    marginBottom: 16,
  },
  // Account Actions
  accountActions: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
  },
  logoutButton: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E74C3C',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  logoutText: {
    color: '#6C757D',
    fontSize: 16,
    fontWeight: '500',
  },
  deleteButton: {
    backgroundColor: '#E74C3C',
    borderColor: '#E74C3C',
    borderWidth: 1,
  },
});

export default SettingsScreen;