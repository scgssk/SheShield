import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  FlatList,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';
import StorageService from '../services/StorageService';
import SMSSimulator from '../services/SMSSimulator';
import LocationService, { LocationWithAddress } from '../services/LocationService';
import { StackNavigationProp } from '@react-navigation/stack';
import getItem from '../services/StorageService';

type RootStackParamList = {
  Settings: undefined;
  PrivacyDashboard: undefined;
  RideGuardian: undefined;
  // other routes...
};

interface DashboardScreenProps {
  navigation: StackNavigationProp<RootStackParamList>;
}

interface AlertItem {
  id: string;
  type: string;
  message: string;
  time: string;
}

const { width } = Dimensions.get('window');

const DashboardScreen: React.FC<DashboardScreenProps> = ({ navigation }) => {
  const [emergencyContact, setEmergencyContact] = useState<string>('');
  const [sosKeyword, setSOSKeyword] = useState<string>('');
  const [recentAlerts, setRecentAlerts] = useState<AlertItem[]>([]);
  const [userName, setUserName] = useState<string>('');
  const [locationData, setLocationData] = useState<LocationWithAddress | null>(null);
  const [locationLoading, setLocationLoading] = useState<boolean>(true);
  const [refreshingLocation, setRefreshingLocation] = useState<boolean>(false);

  useEffect(() => {
    loadSettings();
    setupSMSMonitoring();
    startLocationTracking();
    
    // Cleanup on unmount
    return () => {
      SMSSimulator.stopScanning();
    };
  }, []);

  const loadSettings = async () => {
    const contact = await StorageService.getEmergencyContact();
    const keyword = await StorageService.getSOSKeyword();
    setEmergencyContact(contact || '');
    setSOSKeyword(keyword || 'I need help');
  };

  const setupSMSMonitoring = () => {
    SMSSimulator.scanForThreats(async (alertData) => {
      if (alertData.isToxic) {
        await StorageService.addFlaggedMessage(alertData.message);
        
        Alert.alert(
          '⚠️ Safety Alert',
          `Threat detected in message from ${alertData.message.sender}:\n"${alertData.message.text}"\n\nKeywords: ${alertData.keywordsFound.join(', ')}`,
          [
            { text: 'View Details', onPress: () => navigation.navigate('PrivacyDashboard') },
            { text: 'OK', style: 'default' }
          ]
        );

        setRecentAlerts(prev => [
          {
            id: Date.now().toString(),
            type: 'SMS Threat',
            message: `Threat from ${alertData.message.sender}`,
            time: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 4)
        ]);
      }
    });
  };

  const startLocationTracking = async () => {
    console.log('Starting location tracking with address...');
    setLocationLoading(true);
    
    try {
      const locationWithAddress = await LocationService.getLocationWithAddress();
      setLocationData(locationWithAddress);
    } catch (error) {
      console.error('Location tracking error:', error);
    } finally {
      setLocationLoading(false);
    }
  };

  const refreshLocation = async () => {
    setRefreshingLocation(true);
    await startLocationTracking();
    setRefreshingLocation(false);
  };

  const triggerSOS = async () => {
    const contact = await StorageService.getEmergencyContact();
    
    if (!locationData) {
      Alert.alert('SOS', 'Location not available. Still sending emergency alert?');
    } else {
      const message = `🚨 EMERGENCY ALERT 🚨\nLocation: ${locationData.fullAddress}\nCoordinates: ${locationData.coords.latitude.toFixed(4)}, ${locationData.coords.longitude.toFixed(4)}\nTime: ${new Date().toLocaleString()}`;
      
      Alert.alert(
        'SOS ACTIVATED',
        `Emergency alert sent to ${contact}\n\n${message}`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Call Emergency', onPress: () => Alert.alert('Calling...', 'Simulating emergency call') }
        ]
      );
    }

    setRecentAlerts(prev => [
      {
        id: Date.now().toString(),
        type: 'SOS Triggered',
        message: `Emergency alert sent to ${contact}`,
        time: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 4)
    ]);
  };

  const triggerDemoSMS = () => {
    Alert.alert(
      'Demo SMS Alert',
      'Trigger a demo toxic message alert?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Show Alert', onPress: () => SMSSimulator.triggerDemoAlert(async (alertData) => {
          await StorageService.addFlaggedMessage(alertData.message);
          
          Alert.alert(
            '⚠️ Demo Safety Alert',
            `DEMO: Threat detected in message from ${alertData.message.sender}:\n"${alertData.message.text}"\n\nKeywords: ${alertData.keywordsFound.join(', ')}`,
            [
              { text: 'View Details', onPress: () => navigation.navigate('PrivacyDashboard') },
              { text: 'OK', style: 'default' }
            ]
          );

          setRecentAlerts(prev => [
            {
              id: Date.now().toString(),
              type: 'SMS Threat (Demo)',
              message: `Demo threat from ${alertData.message.sender}`,
              time: new Date().toLocaleTimeString(),
            },
            ...prev.slice(0, 4)
          ]);
        }) }
      ]
    );
  };

  const renderAlertItem = ({ item }: { item: AlertItem }) => (
    <View style={styles.alertItem}>
      <View style={styles.alertIcon}>
        <Text style={styles.alertIconText}>
          {item.type.includes('SOS') ? '🚨' : item.type.includes('Threat') ? '⚠️' : '📍'}
        </Text>
      </View>
      <View style={styles.alertContent}>
        <Text style={styles.alertType}>{item.type}</Text>
        <Text style={styles.alertMessage} numberOfLines={1}>{item.message}</Text>
        <Text style={styles.alertTime}>{item.time}</Text>
      </View>
    </View>
  );

  const renderQuickAction = (icon: string, title: string, onPress: () => void, color: string) => (
    <TouchableOpacity style={[styles.quickAction, { backgroundColor: color }]} onPress={onPress}>
      <Text style={styles.quickActionIcon}>{icon}</Text>
      <Text style={styles.quickActionText}>{title}</Text>
    </TouchableOpacity>
  );

  const renderLocationStatus = () => {
    if (locationLoading) {
      return (
        <View style={styles.locationStatus}>
          <Text style={styles.locationText}>🔄 Getting your location...</Text>
          <Text style={styles.locationSubtext}>This may take up to 30 seconds</Text>
        </View>
      );
    }

    if (locationData) {
      return (
        <View style={styles.locationStatus}>
          <View style={styles.addressContainer}>
            <Text style={styles.locationText} numberOfLines={1} ellipsizeMode="tail">
              📍 {locationData.fullAddress}
            </Text>
            <TouchableOpacity onPress={refreshLocation} style={styles.refreshButton}>
              <Text style={styles.refreshText}>
                {refreshingLocation ? '🔄' : '↻'}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.locationSubtext}>
            {locationData.isDemo ? '(Demo Mode - San Francisco)' : '(Live Location)'}
          </Text>
          <TouchableOpacity 
            onPress={() => Alert.alert('Location Details', `Full Address:\n${locationData.fullAddress}\n\nCoordinates:\n${locationData.coords.latitude.toFixed(6)}, ${locationData.coords.longitude.toFixed(6)}`)}
            style={styles.detailsButton}
          >
            <Text style={styles.detailsText}>View Details</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.locationStatus}>
        <Text style={[styles.locationText, { color: '#E74C3C' }]}>
          ❌ Location unavailable
        </Text>
        <TouchableOpacity onPress={startLocationTracking} disabled={refreshingLocation}>
          <Text style={styles.retryText}>Retry Location</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <RNSafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.welcomeText}>Stay Safe, {emergencyContact ? 'Priya' : 'User'}</Text>
        {renderLocationStatus()}
      </View>

      <View style={styles.quickActions}>
        <View style={styles.quickActionRow}>
          {renderQuickAction('🚨', 'SOS Alert', triggerSOS, '#E74C3C')}
          {renderQuickAction('🚗', 'Ride Mode', () => navigation.navigate('RideGuardian'), '#F39C12')}
        </View>
        <View style={styles.quickActionRow}>
          {renderQuickAction('📱', 'Chat Safety', triggerDemoSMS, '#3498DB')}
          {renderQuickAction('⚙️', 'Settings', () => navigation.navigate('Settings'), '#95A5A6')}
        </View>
      </View>

      <View style={styles.recentAlertsSection}>
        <Text style={styles.sectionTitle}>Recent Alerts</Text>
        <FlatList
          data={recentAlerts}
          renderItem={renderAlertItem}
          keyExtractor={(item) => item.id}
          style={styles.alertsList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🛡️</Text>
              <Text style={styles.emptyText}>No recent alerts. You're safe!</Text>
              <Text style={styles.emptySubtext}>SMS monitoring active (checks every minute)</Text>
            </View>
          }
        />
      </View>

      <View style={styles.bottomActions}>
        <CustomButton
          title="Privacy Dashboard"
          onPress={() => navigation.navigate('PrivacyDashboard')}
          variant="secondary"
        />
      </View>
    </RNSafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  header: {
    padding: 20,
    backgroundColor: '#4A90E2',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 12,
    textAlign: 'center',
  },
  locationStatus: {
    alignItems: 'center',
    marginBottom: 8,
  },
  addressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  locationText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.95)',
    textAlign: 'center',
    maxWidth: width * 0.7,
  },
  locationSubtext: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  refreshButton: {
    marginLeft: 8,
    padding: 4,
  },
  refreshText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
  },
  detailsButton: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  detailsText: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
    textDecorationLine: 'underline',
  },
  retryText: {
    color: '#4A90E2',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  quickActions: {
    padding: 20,
  },
  quickActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginHorizontal: 8,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  quickActionIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  quickActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  recentAlertsSection: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 12,
  },
  alertsList: {
    flex: 1,
  },
  alertItem: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F4FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  alertIconText: {
    fontSize: 16,
  },
  alertContent: {
    flex: 1,
  },
  alertType: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 2,
  },
  alertMessage: {
    fontSize: 12,
    color: '#7F8C8D',
    marginBottom: 4,
  },
  alertTime: {
    fontSize: 11,
    color: '#95A5A6',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    padding: 20,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    textAlign: 'center',
    color: '#7F8C8D',
    fontSize: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    textAlign: 'center',
    color: '#95A5A6',
    fontSize: 12,
  },
  bottomActions: {
    padding: 20,
    paddingBottom: 40,
  },
});

export default DashboardScreen;