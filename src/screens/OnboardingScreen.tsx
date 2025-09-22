import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  StatusBar,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';
import LocationService from '../services/LocationService';
import StorageService from '../services/StorageService';
import { PermissionsAndroid } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';

type RootStackParamList = {
  Dashboard: undefined;
  // other routes...
};

interface OnboardingScreenProps {
  navigation: StackNavigationProp<RootStackParamList, 'Dashboard'>;
}

interface User {
  name?: string;
  email: string;
  password: string;
  aadhar?: string;
  isNewUser: boolean;
}

interface Step {
  title: string;
  description: string;
  icon: string;
}

const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ navigation }) => {
  const [screen, setScreen] = useState<'login' | 'signup' | 'onboarding'>('login');
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [permissionsGranted, setPermissionsGranted] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');

  // Signup state
  const [signupName, setSignupName] = useState<string>('');
  const [signupEmail, setSignupEmail] = useState<string>('');
  const [signupPassword, setSignupPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [aadhar, setAadhar] = useState<string>('');
  const [signupError, setSignupError] = useState<string>('');

  const steps: Step[] = [
    {
      title: 'Welcome to SheShield',
      description: "Your personal safety companion designed to keep Chennai's women protected 24/7.",
      icon: '🛡️',
    },
    {
      title: 'Smart Protection',
      description: 'AI-powered monitoring for your messages, location, and Chennai commutes.',
      icon: '🤖',
    },
    {
      title: 'Your Privacy First',
      description: 'All data stays on your device. You control what gets shared in Chennai.',
      icon: '🔒',
    },
  ];

  useEffect(() => {
    // Check if user exists in local storage
    checkUserExists();
  }, []);

  const checkUserExists = async () => {
    try {
      const userData = await StorageService.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        if (user.email) {
          setIsLoading(false);
          navigation.replace('Dashboard');
          return;
        }
      }
    } catch (error) {
      console.error('Error checking user:', error);
    }
    setIsLoading(false);
  };

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePassword = (password: string): boolean => {
    return password.length >= 6;
  };

  const validateAadhar = (aadhar: string): boolean => {
    const aadharRegex = /^\d{12}$/;
    return aadharRegex.test(aadhar.replace(/\s/g, ''));
  };

  const handleLogin = async () => {
    setLoginError('');
    
    if (!loginEmail || !loginPassword) {
      setLoginError('Please enter both email and password');
      return;
    }

    if (!validateEmail(loginEmail)) {
      setLoginError('Please enter a valid email address');
      return;
    }

    if (!validatePassword(loginPassword)) {
      setLoginError('Password must be at least 6 characters long');
      return;
    }

    try {
      const userData = await StorageService.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        if (user.email === loginEmail && user.password === loginPassword) {
          // Request permissions
          await requestPermissions();
          navigation.replace('Dashboard');
        } else {
          setLoginError('Invalid email or password');
        }
      } else {
        setLoginError('No account found. Please sign up first.');
      }
    } catch (error) {
      console.error('Login error:', error);
      setLoginError('Login failed. Please try again.');
    }
  };

  const handleSignup = async () => {
    setSignupError('');

    // Validation
    if (!signupName || !signupEmail || !signupPassword || !confirmPassword || !aadhar) {
      setSignupError('Please fill all fields');
      return;
    }

    if (!validateEmail(signupEmail)) {
      setSignupError('Please enter a valid email address');
      return;
    }

    if (!validatePassword(signupPassword)) {
      setSignupError('Password must be at least 6 characters long');
      return;
    }

    if (signupPassword !== confirmPassword) {
      setSignupError('Passwords do not match');
      return;
    }

    if (!validateAadhar(aadhar)) {
      setSignupError('Please enter a valid 12-digit Aadhar number');
      return;
    }

    try {
      // Check if user already exists
      const existingUserData = await StorageService.getItem('userData');
      if (existingUserData) {
        const existingUser = JSON.parse(existingUserData);
        if (existingUser.email === signupEmail) {
          setSignupError('Email already registered. Please login.');
          return;
        }
      }

      // Save new user
      const newUser: User = {
        name: signupName.trim(),
        email: signupEmail.trim().toLowerCase(),
        password: signupPassword,
        aadhar: aadhar.replace(/\s/g, ''),
        isNewUser: true,
      };

      await StorageService.setItem('userData', JSON.stringify(newUser));
      
      // Request permissions
      await requestPermissions();
      
      // Clear form
      setSignupName('');
      setSignupEmail('');
      setSignupPassword('');
      setConfirmPassword('');
      setAadhar('');
      
      // Show onboarding steps
      setScreen('onboarding');
      
      Alert.alert(
        'Welcome to SheShield!',
        `Hello ${signupName}! Your account has been created successfully.\n\nLet's set up your safety features.`,
        [{ text: 'Continue' }]
      );
    } catch (error) {
      console.error('Signup error:', error);
      setSignupError('Signup failed. Please try again.');
    }
  };

  const requestPermissions = async () => {
    try {
      const locationGranted = await LocationService.requestLocationPermission();
      let micGranted = true;
      
      if (Platform.OS === 'android') {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'SheShield needs microphone access for voice-activated SOS.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        micGranted = result === PermissionsAndroid.RESULTS.GRANTED;
      }
      
      setPermissionsGranted(locationGranted && micGranted);
      
      // Save permission status
      await StorageService.setItem('permissionsGranted', JSON.stringify({
        location: locationGranted,
        microphone: micGranted,
        grantedAt: new Date().toISOString()
      }));
    } catch (error) {
      console.error('Permission error:', error);
      setPermissionsGranted(false);
    }
  };

  const skipOnboarding = () => {
    // Set default settings
    StorageService.setEmergencyContact('+91 98765 43210')
      .then(() => StorageService.setSOSKeyword('help me'))
      .catch(console.error);
    
    navigation.replace('Dashboard');
  };

  const handleCompleteSetup = async () => {
    // Set default settings
    await StorageService.setEmergencyContact('+91 98765 43210');
    await StorageService.setSOSKeyword('help me');
    
    Alert.alert(
      'Setup Complete!',
      'SheShield is ready to protect you in Chennai. Your safety is our priority.',
      [{ text: 'Start Protecting', onPress: () => navigation.replace('Dashboard') }]
    );
  };

  const renderLoginScreen = () => (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.screenContainer}
    >
      <View style={styles.logoContainer}>
        <Text style={styles.logoText}>SheShield</Text>
        <Text style={styles.logoSubtext}>Your Safety, Our Priority</Text>
      </View>

      <View style={styles.formContainer}>
        <Text style={styles.formTitle}>Welcome Back</Text>
        <Text style={styles.formSubtitle}>Sign in to your account</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Email</Text>
          <TextInput
            style={[styles.textInput, loginError && styles.errorInput]}
            value={loginEmail}
            onChangeText={setLoginEmail}
            placeholder="Enter your email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Password</Text>
          <TextInput
            style={[styles.textInput, loginError && styles.errorInput]}
            value={loginPassword}
            onChangeText={setLoginPassword}
            placeholder="Enter your password"
            secureTextEntry={true}
            autoCapitalize="none"
          />
        </View>

        {loginError ? (
          <Text style={styles.errorText}>{loginError}</Text>
        ) : null}

        <CustomButton
          title="Sign In"
          onPress={handleLogin}
          disabled={!loginEmail || !loginPassword}
        />

        <TouchableOpacity 
          style={styles.linkButton}
          onPress={() => setScreen('signup')}
        >
          <Text style={styles.linkText}>Don't have an account? Sign up</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );

  const renderSignupScreen = () => (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.screenContainer}
    >
      <View style={styles.logoContainer}>
        <Text style={styles.logoText}>SheShield</Text>
        <Text style={styles.logoSubtext}>Join thousands of safe women in Chennai</Text>
      </View>

      <ScrollView style={styles.formScroll}>
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Create Account</Text>
          <Text style={styles.formSubtitle}>Join SheShield for safety</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={[styles.textInput, signupError && styles.errorInput]}
              value={signupName}
              onChangeText={setSignupName}
              placeholder="Enter your full name"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Email</Text>
            <TextInput
              style={[styles.textInput, signupError && styles.errorInput]}
              value={signupEmail}
              onChangeText={setSignupEmail}
              placeholder="Enter your email"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={[styles.textInput, signupError && styles.errorInput]}
              value={signupPassword}
              onChangeText={setSignupPassword}
              placeholder="Create password (min 6 chars)"
              secureTextEntry
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Confirm Password</Text>
            <TextInput
              style={[styles.textInput, signupError && styles.errorInput]}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Confirm your password"
              secureTextEntry
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Aadhar Number</Text>
            <TextInput
              style={[styles.textInput, signupError && styles.errorInput]}
              value={aadhar}
              onChangeText={setAadhar}
              placeholder="Enter 12-digit Aadhar number"
              keyboardType="number-pad"
              maxLength={16}
            />
            <Text style={styles.inputHelper}>For verification purposes only. Securely stored on device.</Text>
          </View>

          {signupError ? (
            <Text style={styles.errorText}>{signupError}</Text>
          ) : null}

          <CustomButton
            title="Create Account"
            onPress={handleSignup}
            disabled={!signupName || !signupEmail || !signupPassword || !confirmPassword || !aadhar}
          />

          <TouchableOpacity 
            style={styles.linkButton}
            onPress={() => setScreen('login')}
          >
            <Text style={styles.linkText}>Already have an account? Sign in</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderOnboardingSteps = () => (
    <ScrollView 
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.logoContainer}>
        <Text style={styles.logoText}>Welcome!</Text>
        <Text style={[styles.logoSubtext, { fontSize: 16, marginTop: 8 }]}>
          { signupName || 'Priya'}
        </Text>
      </View>

      {renderStep()}

      <View style={styles.progressBar}>
        {steps.map((_, index) => (
          <View
            key={index}
            style={[
              styles.progressDot,
              { backgroundColor: index <= currentStep ? '#4A90E2' : '#E0E0E0' }
            ]}
          />
        ))}
      </View>

      <View style={styles.buttonContainer}>
        {currentStep < steps.length - 1 ? (
          <CustomButton
            title="Next"
            onPress={() => setCurrentStep(currentStep + 1)}
          />
        ) : (
          <>
            <CustomButton
              title={permissionsGranted ? "Complete Setup" : "Grant Permissions"}
              onPress={permissionsGranted ? handleCompleteSetup : requestPermissions}
              disabled={!permissionsGranted}
            />
            {!permissionsGranted && (
              <Text style={styles.permissionText}>
                Please grant permissions to enable all safety features in Chennai
              </Text>
            )}
            <TouchableOpacity 
              style={styles.skipButton}
              onPress={skipOnboarding}
            >
              <Text style={styles.skipText}>Skip for now</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );

  const renderStep = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepIcon}>{steps[currentStep].icon}</Text>
      <Text style={styles.stepTitle}>{steps[currentStep].title}</Text>
      <Text style={styles.stepDescription}>{steps[currentStep].description}</Text>
    </View>
  );

  if (isLoading) {
    return (
      <RNSafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </RNSafeAreaView>
    );
  }

  return (
    <RNSafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#4A90E2" />
      
      {screen === 'login' && renderLoginScreen()}
      {screen === 'signup' && renderSignupScreen()}
      {screen === 'onboarding' && renderOnboardingSteps()}
    </RNSafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  formScroll: {
    flex: 1,
  },
  logoContainer: {
    alignItems: 'center',
    paddingTop: 40,
    paddingBottom: 32,
  },
  logoText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#4A90E2',
    textAlign: 'center',
  },
  logoSubtext: {
    fontSize: 16,
    color: '#7F8C8D',
    textAlign: 'center',
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  formTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2C3E50',
    textAlign: 'center',
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 16,
    color: '#7F8C8D',
    textAlign: 'center',
    marginBottom: 32,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    color: '#2C3E50',
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  errorInput: {
    borderColor: '#E74C3C',
    backgroundColor: '#FFF5F5',
  },
  inputHelper: {
    fontSize: 12,
    color: '#7F8C8D',
    marginTop: 4,
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  linkButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  linkText: {
    color: '#4A90E2',
    fontSize: 16,
    fontWeight: '600',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  stepContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  stepIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2C3E50',
    textAlign: 'center',
    marginBottom: 12,
  },
  stepDescription: {
    fontSize: 16,
    color: '#7F8C8D',
    textAlign: 'center',
    lineHeight: 24,
  },
  progressBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: 32,
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginHorizontal: 6,
  },
  buttonContainer: {
    width: '100%',
    alignItems: 'center',
  },
  skipButton: {
    marginTop: 16,
  },
  skipText: {
    color: '#7F8C8D',
    fontSize: 14,
    textAlign: 'center',
  },
  permissionText: {
    color: '#E74C3C',
    textAlign: 'center',
    marginTop: 12,
    fontSize: 14,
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
});

export default OnboardingScreen;