import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

import OnboardingScreen from './src/screens/OnboardingScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import PrivacyDashboardScreen from './src/screens/PrivacyDashboardScreen';
import RideGuardianScreen from './src/screens/RideGuardianScreen';

const Stack = createStackNavigator();

const App: React.FC = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator 
        initialRouteName="Onboarding"
        screenOptions={{
          headerStyle: { backgroundColor: '#4A90E2' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Stack.Screen 
          name="Onboarding" 
          component={OnboardingScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="Dashboard" 
          component={DashboardScreen}
          options={{ title: 'SheShield Dashboard' }}
        />
        <Stack.Screen 
          name="Settings" 
          component={SettingsScreen}
          options={{ title: 'Settings' }}
        />
        <Stack.Screen 
          name="PrivacyDashboard" 
          component={PrivacyDashboardScreen}
          options={{ title: 'Privacy Dashboard' }}
        />
        <Stack.Screen 
          name="RideGuardian" 
          component={RideGuardianScreen}
          options={{ title: 'Ride Guardian' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default App;