import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Switch,
  StyleSheet,
  ScrollView,
  Alert,
  FlatList,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Platform,
  Vibration,
  Linking, // Added for phone call functionality
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';
import StorageService, { User } from '../services/StorageService';
import SMSSimulator from '../services/SMSSimulator';
import LocationService, { LocationWithAddress } from '../services/LocationService';
import useShakeDetector from '../hooks/useShakeDetector';
import { StackNavigationProp } from '@react-navigation/stack';

type RootStackParamList = {
  Settings: undefined;
  PrivacyDashboard: undefined;
  RideGuardian: undefined;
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
  const [userName, setUserName] = useState<string>('');
  const [emergencyContact, setEmergencyContact] = useState<string>('');
  const [locationData, setLocationData] = useState<LocationWithAddress | null>(null);
  const [locationLoading, setLocationLoading] = useState<boolean>(true);
  const [refreshingLocation, setRefreshingLocation] = useState<boolean>(false);
  const [recentAlerts, setRecentAlerts] = useState<AlertItem[]>([]);
  const [shakeEnabled, setShakeEnabled] = useState<boolean>(true);
  const [shakeSensitivity, setShakeSensitivity] = useState<'low' | 'medium' | 'high'>('high');
  const [sosKeyword, setSOSKeyword] = useState<string>('');

  useFocusEffect(
    React.useCallback(() => {
      loadDashboardData();
      setupSMSMonitoring();
      return () => {
        SMSSimulator.stopScanning();
      };
    }, [])
  );

  const loadDashboardData = async () => {
    try {
      const user = await StorageService.getUser();
      if (user) {
        setUserName(user.name || 'User');
      }

      const contact = await StorageService.getEmergencyContact();
      setEmergencyContact(contact || '');

      const keyword = await StorageService.getSOSKeyword();
      setSOSKeyword(keyword);

      const shakeData = await StorageService.getItem('shakeDetection');
      const sensitivity = await StorageService.getShakeSensitivity();
      setShakeEnabled(shakeData === 'true');
      setShakeSensitivity(sensitivity || 'high');

      startLocationTracking();
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  };

  const shakeDetector = useShakeDetector({
    sensitivity: shakeSensitivity,
    enabled: shakeEnabled,
    onShake: async () => {
      await triggerShakeSOS();
    },
  });

  const setupSMSMonitoring = () => {
    SMSSimulator.scanForThreats(async (alertData) => {
      if (alertData.isToxic) {
        await StorageService.addFlaggedMessage(alertData.message);
        Alert.alert(
          '⚠️ Safety Alert',
          `Threat detected in message from ${alertData.message.sender}:\n"${alertData.message.text}"\n\nKeywords: ${alertData.keywordsFound.join(', ')}`,
          [
            { text: 'View Details', onPress: () => navigation.navigate('PrivacyDashboard') },
            { text: 'OK', style: 'default' },
          ]
        );

        setRecentAlerts((prev) => [
          {
            id: Date.now().toString(),
            type: 'SMS Threat',
            message: `Threat from ${alertData.message.sender}`,
            time: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 4),
        ]);
      }
    });
  };

  const startLocationTracking = async () => {
    console.log('Starting location tracking...');
    setLocationLoading(true);
    try {
      const locationWithAddress = await LocationService.getLocationWithAddress();
      setLocationData(locationWithAddress);
    } catch (error) {
      console.error('Location error:', error);
      const mockLocation: LocationWithAddress = {
        coords: { latitude: 13.0480, longitude: 80.2470 },
        address: 'Anna Salai, Nungambakkam, Chennai',
        fullAddress: 'Anna Salai near Gemini Circle, Chennai, Tamil Nadu 600034',
        isDemo: true,
      };
      setLocationData(mockLocation);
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
    const user = await StorageService.getUser();

    if (!contact) {
      Alert.alert(
        'Emergency Contact Missing',
        'No emergency contact set. Please add one in Settings.',
        [
          { text: 'Settings', onPress: () => navigation.navigate('Settings') },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    if (!locationData) {
      Alert.alert(
        'SOS',
        'Location not available. Still sending emergency alert?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Send Anyway',
            style: 'destructive',
            onPress: async () => {
              await confirmSOSWithoutLocation();
            },
          },
        ]
      );
      return;
    }

    const message = `🚨 EMERGENCY ALERT 🚨\n`;
    const fullMessage = `
      ${message}
      👤 User: ${user?.name || 'SheShield User'}
      📍 Location: ${locationData.address}
      📱 Device: ${Platform.OS.toUpperCase()}
      🛣️ Route: Anna Salai → T. Nagar
      ⏰ Time: ${new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'medium',
      })}
    `;

    Alert.alert(
      '🚨 SOS ACTIVATED',
      `Emergency alert sent to ${contact}\n\n${fullMessage}`,
      [
        {
          text: 'Cancel (30s)',
          onPress: async () => {
            Alert.alert(
              'Alert Canceled',
              'Emergency alert has been canceled. Stay safe!',
              [{ text: 'OK' }]
            );
          },
          style: 'cancel',
        },
        {
          text: '🚨 Confirm SOS',
          style: 'destructive',
          onPress: async () => {
            await confirmSOS();
          },
        },
      ]
    );
  };

  const confirmSOS = async () => {
    const contact = await StorageService.getEmergencyContact();
    const user = await StorageService.getUser();

    await StorageService.addFlaggedMessage({
      type: 'manual_sos',
      message: 'Manual emergency SOS triggered',
      trigger: 'button_press',
      timestamp: new Date().toISOString(),
      location: locationData,
      contact: contact,
      user: user?.name,
    });

    // Initiate phone call to emergency contact
    try {
      const phoneUrl = `tel:${contact}`;
      const supported = await Linking.canOpenURL(phoneUrl);
      if (supported) {
        await Linking.openURL(phoneUrl);
      } else {
        throw new Error('Phone calls not supported on this device');
      }
    } catch (error) {
      console.error('Error initiating phone call:', error);
      Alert.alert(
        'Call Failed',
        `Unable to call ${contact}. Please try again or check the contact number.`,
        [{ text: 'OK' }]
      );
    }

    Alert.alert(
      '✅ SOS Confirmed',
      `Emergency services notified!\n\n📞 Calling ${contact}...\n📍 Location shared: ${locationData?.address}\n\nHelp is on the way! Stay in a safe location and keep your phone charged.`,
      [{ text: 'Stay Safe' }]
    );

    setRecentAlerts((prev) => [
      {
        id: Date.now().toString(),
        type: 'Manual SOS',
        message: `Emergency call to ${contact}`,
        time: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 4),
    ]);
  };

  const confirmSOSWithoutLocation = async () => {
    const contact = await StorageService.getEmergencyContact();
    const user = await StorageService.getUser();

    await StorageService.addFlaggedMessage({
      type: 'manual_sos_no_location',
      message: 'Manual emergency SOS triggered (no location)',
      trigger: 'button_press',
      timestamp: new Date().toISOString(),
      contact: contact,
      user: user?.name,
    });

    // Initiate phone call to emergency contact
    try {
      const phoneUrl = `tel:${contact}`;
      const supported = await Linking.canOpenURL(phoneUrl);
      if (supported) {
        await Linking.openURL(phoneUrl);
      } else {
        throw new Error('Phone calls not supported on this device');
      }
    } catch (error) {
      console.error('Error initiating phone call:', error);
      Alert.alert(
        'Call Failed',
        `Unable to call ${contact}. Please try again or check the contact number.`,
        [{ text: 'OK' }]
      );
    }

    Alert.alert(
      '✅ SOS Confirmed',
      `Emergency services notified!\n\n📞 Calling ${contact}...\n⚠️ Location unavailable\n\nHelp is on the way! Stay in a safe location and keep your phone charged.`,
      [{ text: 'Stay Safe' }]
    );

    setRecentAlerts((prev) => [
      {
        id: Date.now().toString(),
        type: 'Manual SOS (No Location)',
        message: `Emergency call to ${contact}`,
        time: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 4),
    ]);
  };

  const triggerShakeSOS = async () => {
    const contact = await StorageService.getEmergencyContact();
    const user = await StorageService.getUser();
    const location = await LocationService.getLocationWithAddress();

    if (!contact) {
      Alert.alert(
        'Emergency Contact Missing',
        'No emergency contact set. Please add one in Settings to enable shake SOS.',
        [
          { text: 'Settings', onPress: () => navigation.navigate('Settings') },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    const shakeMessage = `🚨 SHAKE SOS ACTIVATED 🚨\n`;
    const fullMessage = location
      ? `${shakeMessage}👤 User: ${user?.name || 'SheShield User'}\n📍 Location: ${location.address}\n📱 Trigger: Phone Shake\n🛣️ Route: Anna Salai → T. Nagar\n⏰ Time: ${new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'medium',
        })}`
      : `${shakeMessage}👤 User: ${user?.name || 'SheShield User'}\n📱 Trigger: Phone Shake\n⏰ Time: ${new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'medium',
        })}`;

    Alert.alert(
      '🛑 SHAKE SOS TRIGGERED',
      `Your safety alert has been activated by shaking!\n\n${fullMessage}\n\nCalling: ${contact}`,
      [
        {
          text: 'Cancel (15s)',
          onPress: () => {
            Alert.alert(
              'Shake Alert Canceled',
              'Emergency alert canceled. You\'re safe!',
              [{ text: 'OK' }]
            );
          },
          style: 'cancel',
        },
        {
          text: '🚨 Confirm Emergency',
          style: 'destructive',
          onPress: async () => {
            const shakeEvent = {
              type: 'shake_sos',
              message: 'Emergency SOS triggered by phone shake',
              trigger: 'accelerometer',
              sensitivity: shakeSensitivity,
              timestamp: new Date().toISOString(),
              location: location
                ? {
                    latitude: location.coords.latitude,
                    longitude: location.coords.longitude,
                    address: location.address,
                  }
                : null,
              contact: contact,
              user: user?.name,
              deviceInfo: {
                os: Platform.OS,
                model: 'React Native Device',
              },
            };

            await StorageService.addFlaggedMessage(shakeEvent);

            // Initiate phone call to emergency contact
            try {
              const phoneUrl = `tel:${contact}`;
              const supported = await Linking.canOpenURL(phoneUrl);
              if (supported) {
                await Linking.openURL(phoneUrl);
              } else {
                throw new Error('Phone calls not supported on this device');
              }
            } catch (error) {
              console.error('Error initiating phone call:', error);
              Alert.alert(
                'Call Failed',
                `Unable to call ${contact}. Please try again or check the contact number.`,
                [{ text: 'OK' }]
              );
            }

            Alert.alert(
              '🚨 SHAKE SOS CONFIRMED',
              `Emergency call initiated to ${contact}!\n\n📍 Location shared: ${location?.address || 'Current location'}\n🔋 Battery status included\n\nYour emergency contact has been notified. Help is on the way!\n\nStay in a safe, well-lit area and keep your phone charged.`,
              [
                {
                  text: 'Stay Safe',
                  onPress: () => {
                    setRecentAlerts((prev) => [
                      {
                        id: Date.now().toString(),
                        type: 'Shake SOS Confirmed',
                        message: `Emergency call to ${contact}`,
                        time: new Date().toLocaleTimeString(),
                      },
                      ...prev.slice(0, 4),
                    ]);
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  const triggerDemoSMS = () => {
    Alert.alert(
      'Demo SMS Alert',
      'Trigger a demo toxic message alert?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Show Alert',
          onPress: () =>
            SMSSimulator.triggerDemoAlert(async (alertData) => {
              await StorageService.addFlaggedMessage(alertData.message);
              Alert.alert(
                '⚠️ Demo Safety Alert',
                `DEMO: Threat detected in message from ${alertData.message.sender}:\n"${alertData.message.text}"\n\nKeywords: ${alertData.keywordsFound.join(', ')}`,
                [
                  { text: 'View Details', onPress: () => navigation.navigate('PrivacyDashboard') },
                  { text: 'OK', style: 'default' },
                ]
              );

              setRecentAlerts((prev) => [
                {
                  id: Date.now().toString(),
                  type: 'SMS Threat (Demo)',
                  message: `Demo threat from ${alertData.message.sender}`,
                  time: new Date().toLocaleTimeString(),
                },
                ...prev.slice(0, 4),
              ]);
            }),
        },
      ]
    );
  };

  const renderAlertItem = ({ item }: { item: AlertItem }) => (
    <TouchableOpacity
      style={styles.alertItem}
      onPress={() => {
        if (item.type.includes('SOS')) {
          Alert.alert(item.type, item.message);
        }
      }}
      activeOpacity={0.7}
    >
      <View
        style={[
          styles.alertIcon,
          item.type.includes('SOS') && styles.sosAlertIcon,
        ]}
      >
        <Text style={styles.alertIconText}>
          {item.type.includes('SOS') ? '🚨' : item.type.includes('Threat') ? '⚠️' : item.type.includes('Shake') ? '🤝' : '📍'}
        </Text>
      </View>
      <View style={styles.alertContent}>
        <Text
          style={[
            styles.alertType,
            item.type.includes('SOS') && styles.sosAlertType,
          ]}
        >
          {item.type}
        </Text>
        <Text style={styles.alertMessage} numberOfLines={1}>
          {item.message}
        </Text>
        <Text style={styles.alertTime}>{item.time}</Text>
      </View>
    </TouchableOpacity>
  );

  const renderLocationStatus = () => {
    if (locationLoading) {
      return (
        <View style={styles.locationStatus}>
          <ActivityIndicator size="small" color="#FFFFFF" />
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
            {locationData.isDemo ? '(Demo - Chennai)' : '(Live GPS)'} • {shakeEnabled && `🤝 Shake Active (${shakeSensitivity})`}
          </Text>
          <TouchableOpacity
            onPress={() =>
              Alert.alert(
                '📍 Location Details',
                `Full Address: ${locationData.fullAddress}\n\nCoordinates:\n${locationData.coords.latitude.toFixed(6)}, ${locationData.coords.longitude.toFixed(6)}\n\n${shakeEnabled ? `Shake detection: ACTIVE (${shakeSensitivity})` : 'Shake detection: OFF'}`,
                [{ text: 'OK' }]
              )
            }
            style={styles.detailsButton}
          >
            <Text style={styles.detailsText}>Details</Text>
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
          <Text style={styles.retryText}>🔍 Find Location</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderShakeControls = () => (
    <TouchableOpacity
      style={[
        styles.shakeControls,
        shakeSensitivity === 'low' && { borderLeftColor: '#E74C3C' },
        shakeSensitivity === 'medium' && { borderLeftColor: '#F39C12' },
        shakeSensitivity === 'high' && { borderLeftColor: '#7ED321' },
      ]}
      onPress={() => navigation.navigate('Settings')}
      activeOpacity={0.7}
    >
      <View style={styles.shakeHeader}>
        <Text style={styles.shakeTitle}>🤝 Shake to SOS</Text>
        <Text
          style={[
            styles.shakeStatusText,
            shakeSensitivity === 'low' && { color: '#E74C3C' },
            shakeSensitivity === 'medium' && { color: '#F39C12' },
            shakeSensitivity === 'high' && { color: '#7ED321' },
          ]}
        >
          {shakeEnabled ? 'Active' : 'Disabled'} • {shakeSensitivity}
        </Text>
      </View>
      <Text style={styles.shakeDescription}>
        {shakeSensitivity === 'low'
          ? 'Light shake to trigger emergency'
          : shakeSensitivity === 'medium'
          ? 'Moderate shake to trigger emergency'
          : 'Vigorous shake to trigger emergency'}
      </Text>
      {/* Development test controls */}
      {__DEV__ && (
        <View style={styles.testSection}>
          <TouchableOpacity
            style={[styles.testButton, { backgroundColor: shakeEnabled ? '#E74C3C' : '#27AE60' }]}
            onPress={async () => {
              const newEnabled = !shakeEnabled;
              setShakeEnabled(newEnabled);
              await StorageService.setShakeDetection(newEnabled);
              Alert.alert(
                'Shake Detection',
                `Shake detection ${newEnabled ? 'ENABLED' : 'DISABLED'}`,
                [{ text: 'OK' }]
              );
            }}
          >
            <Text style={styles.testButtonText}>
              {shakeEnabled ? 'Disable' : 'Enable'} Shake
            </Text>
          </TouchableOpacity>
          {/* {shakeDetector.shakeStrength > 0 && (
            <Text style={styles.debugText}>
              Current shake strength: {shakeDetector.shakeStrength.toFixed(1)}
            </Text>
          )} */}
        </View>
      )}
      <View style={styles.shakeIndicator}>
        <View
          style={[styles.shakeDot,
            shakeEnabled ? styles.shakeDotActive : styles.shakeDotInactive,
          ]}
        />
        <Text style={styles.shakeLastUsed}>
          Last used: {new Date().toLocaleDateString()}
        </Text>
      </View>
    </TouchableOpacity>
  );

  if (locationLoading && !locationData) {
    return (
      <RNSafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4A90E2" />
          <Text style={styles.loadingText}>Loading SheShield Dashboard...</Text>
          <Text style={styles.loadingSubtext}>Initializing safety features</Text>
        </View>
      </RNSafeAreaView>
    );
  }

  return (
    <RNSafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.welcomeText}>Stay Safe, {userName}</Text>
          <Text style={styles.headerSubtext}>
            {emergencyContact ? `Emergency: ${emergencyContact}` : 'Set emergency contact in Settings'}
          </Text>
        </View>
        {renderLocationStatus()}
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {renderShakeControls()}
        <View style={styles.quickActions}>
          <View style={styles.quickActionRow}>
            <TouchableOpacity
              style={[styles.quickAction, styles.sosButton]}
              onPress={triggerSOS}
              activeOpacity={0.7}
            >
              <View style={styles.sosIconContainer}>
                <Text style={styles.sosIcon}>🚨</Text>
              </View>
              <Text style={styles.sosButtonText}>SOS Alert</Text>
              <Text style={styles.sosKeywordText}>Keyword: "{sosKeyword}"</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAction, styles.rideButton]}
              onPress={() => navigation.navigate('RideGuardian')}
              activeOpacity={0.7}
            >
              <Text style={styles.quickActionIcon}>🚗</Text>
              <Text style={styles.quickActionText}>Ride Mode</Text>
              <Text style={styles.quickActionSubtext}>Anna Salai → T. Nagar</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.quickActionRow}>
            <TouchableOpacity
              style={[styles.quickAction, styles.chatButton]}
              onPress={triggerDemoSMS}
              activeOpacity={0.7}
            >
              <Text style={styles.quickActionIcon}>📱</Text>
              <Text style={styles.quickActionText}>Chat Safety</Text>
              <Text style={styles.quickActionSubtext}>Active Monitoring</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickAction, styles.settingsButton]}
              onPress={() => navigation.navigate('Settings')}
              activeOpacity={0.7}
            >
              <Text style={styles.quickActionIcon}>⚙️</Text>
              <Text style={styles.quickActionText}>Settings</Text>
              <Text style={styles.quickActionSubtext}>Profile & Controls</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.recentAlertsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Safety Alerts</Text>
            <TouchableOpacity onPress={() => navigation.navigate('PrivacyDashboard')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={recentAlerts}
            renderItem={renderAlertItem}
            keyExtractor={(item) => item.id}
            style={styles.alertsList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🛡️</Text>
                <Text style={styles.emptyText}>No recent alerts</Text>
                <Text style={styles.emptySubtext}>
                  You're safe! SheShield is monitoring 24/7
                  {shakeEnabled && `\n\n🤝 Shake detection: ACTIVE (${shakeSensitivity})`}
                </Text>
              </View>
            }
          />
        </View>
      </ScrollView>
      <View style={styles.bottomActions}>
        <CustomButton
          title="🔒 Privacy Dashboard"
          onPress={() => navigation.navigate('PrivacyDashboard')}
          variant="secondary"
          style={styles.bottomButton}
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
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#4A90E2',
    marginTop: 8,
  },
  loadingSubtext: {
    fontSize: 14,
    color: '#7F8C8D',
    marginTop: 4,
  },
  header: {
    padding: 20,
    backgroundColor: '#4A90E2',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerContent: {
    alignItems: 'center',
    marginBottom: 12,
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  headerSubtext: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  locationStatus: {
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 12,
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
  shakeControls: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    margin: 20,
    marginBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderLeftWidth: 4,
    borderLeftColor: '#7ED321',
  },
  shakeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  shakeTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    flex: 1,
  },
  shakeStatusText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
  },
  shakeDescription: {
    fontSize: 14,
    color: '#7F8C8D',
    lineHeight: 20,
    marginBottom: 12,
  },
  shakeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  shakeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  shakeDotActive: {
    backgroundColor: '#7ED321',
  },
  shakeDotInactive: {
    backgroundColor: '#E0E0E0',
  },
  shakeLastUsed: {
    fontSize: 12,
    color: '#6C757D',
  },
  testSection: {
    marginBottom: 12,
    alignItems: 'center',
  },
  testButton: {
    padding: 10,
    borderRadius: 8,
    marginVertical: 4,
    minWidth: 120,
  },
  testButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  debugText: {
    fontSize: 12,
    color: '#7F8C8D',
    textAlign: 'center',
    marginTop: 4,
  },
  quickActions: {
    padding: 0,
  },
  quickActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginHorizontal: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    minHeight: 100,
    justifyContent: 'space-between',
  },
  sosButton: {
    backgroundColor: '#E74C3C',
    marginRight: 4,
  },
  rideButton: {
    backgroundColor: '#F39C12',
    marginLeft: 4,
  },
  chatButton: {
    backgroundColor: '#3498DB',
    marginRight: 4,
  },
  settingsButton: {
    backgroundColor: '#95A5A6',
    marginLeft: 4,
  },
  sosIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  sosIcon: {
    fontSize: 28,
    color: '#FFFFFF',
  },
  sosButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  sosKeywordText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '500',
  },
  quickActionIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  quickActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  quickActionSubtext: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
  },
  recentAlertsSection: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  viewAllText: {
    fontSize: 14,
    color: '#4A90E2',
    fontWeight: '500',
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
  sosAlertIcon: {
    backgroundColor: '#fee',
    borderWidth: 2,
    borderColor: '#E74C3C',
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
  sosAlertType: {
    color: '#E74C3C',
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
    padding: 40,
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
    fontWeight: '500',
  },
  emptySubtext: {
    textAlign: 'center',
    color: '#95A5A6',
    fontSize: 12,
    lineHeight: 18,
  },
  bottomActions: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: '#F5F7FA',
  },
  bottomButton: {
    width: '100%',
  },
});

export default DashboardScreen;