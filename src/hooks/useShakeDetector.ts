import { useEffect, useRef, useState } from 'react';
import { accelerometer, setUpdateIntervalForType, SensorTypes } from 'react-native-sensors';
import { Alert, Vibration, DevSettings, Platform, Linking } from 'react-native';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';

interface ShakeOptions {
  sensitivity?: 'low' | 'medium' | 'high';
  onShake: () => void;
  enabled?: boolean;
}

const SHAKE_THRESHOLD = {
  low: 20, // Increased from 10
  medium: 30, // Increased from 15
  high: 40, // Increased from 20
};

const DEBOUNCE_TIME = 5000; // Increased to 5 seconds to prevent spamming

const useShakeDetector = ({ sensitivity = 'medium', onShake, enabled = true }: ShakeOptions) => {
  const [lastUpdate, setLastUpdate] = useState<number>(0);
  const [isDetecting, setIsDetecting] = useState<boolean>(false);
  const [shakeStrength, setShakeStrength] = useState<number>(0);
  const [hasVibratePermission, setHasVibratePermission] = useState<boolean>(true); // Default to true for iOS
  const lastX = useRef<number>(0);
  const lastY = useRef<number>(0);
  const lastZ = useRef<number>(0);
  const lastShakeTime = useRef<number>(0);

  // Check and request VIBRATE permission on Android
  // useEffect(() => {
  //   const checkVibratePermission = async () => {
  //     if (Platform.OS === 'android') {
  //       try {
  //         const result = await check(PERMISSIONS.ANDROID.VIBRATE);
  //         if (result === RESULTS.GRANTED) {
  //           setHasVibratePermission(true);
  //         } else {
  //           const requestResult = await request(PERMISSIONS.ANDROID.VIBRATE);
  //           setHasVibratePermission(requestResult === RESULTS.GRANTED);
  //           if (requestResult !== RESULTS.GRANTED) {
  //             console.warn('Vibrate permission denied');
  //             Alert.alert(
  //               'Permission Required',
  //               'Vibration permission is needed for shake feedback. Please enable it in app settings.',
  //               [
  //                 {
  //                   text: 'Open Settings',
  //                   onPress: () => Linking.openSettings(),
  //                 },
  //                 { text: 'OK', style: 'cancel' },
  //               ]
  //             );
  //           }
  //         }
  //       } catch (error) {
  //         console.error('Error checking vibrate permission:', error);
  //         setHasVibratePermission(false);
  //       }
  //     }
  //   };

  //   checkVibratePermission();
  // }, []);

  useEffect(() => {
    // Disable dev menu shake in development mode
    if (__DEV__) {
      DevSettings.addMenuItem('Disable Dev Menu Shake', () => {
        console.log('Dev menu shake disabled for testing');
      });
    }

    if (!enabled) {
      setIsDetecting(false);
      return;
    }

    setIsDetecting(true);
    const threshold = SHAKE_THRESHOLD[sensitivity];

    const handleAccelerometer = ({ x, y, z }: { x: number; y: number; z: number }) => {
      const currentTime = Date.now();

      // Throttle updates to 100ms
      if (currentTime - lastUpdate < 100) return;
      setLastUpdate(currentTime);

      // Calculate change in acceleration (delta)
      const deltaX = Math.abs(x - lastX.current);
      const deltaY = Math.abs(y - lastY.current);
      const deltaZ = Math.abs(z - lastZ.current);

      // Update last values
      lastX.current = x;
      lastY.current = y;
      lastZ.current = z;

      // Calculate shake strength based on change in acceleration
      const currentShakeStrength = Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ);

      setShakeStrength(currentShakeStrength);

      if (__DEV__) {
        console.log(
          `Shake strength: ${currentShakeStrength.toFixed(2)} (threshold: ${threshold}, sensitivity: ${sensitivity})`
        );
      }

      // Detect shake
      if (currentShakeStrength > threshold) {
        const timeSinceLastShake = currentTime - lastShakeTime.current;

        if (timeSinceLastShake > DEBOUNCE_TIME) {
          lastShakeTime.current = currentTime;
          if (hasVibratePermission) {
            Vibration.vibrate(200); // Haptic feedback
          }

          // Show shake alert
          Alert.alert(
            'Shake Detected!',
            'You shook your phone! Do you want to trigger an emergency SOS?',
            [
              {
                text: 'Cancel',
                style: 'cancel',
                onPress: () => {
                  console.log('Shake canceled');
                },
              },
              {
                text: 'Trigger SOS',
                style: 'destructive',
                onPress: () => {
                  console.log('🚨 Shake SOS triggered');
                  onShake();
                },
              },
            ],
            { cancelable: true }
          );
        }
      }
    };

    console.log(`Starting shake detector: ${sensitivity} (threshold: ${threshold})`);

    const subscription = accelerometer.subscribe(handleAccelerometer);
    setUpdateIntervalForType(SensorTypes.accelerometer, 100);

    return () => {
      subscription.unsubscribe();
      setUpdateIntervalForType(SensorTypes.accelerometer, 1000);
      setIsDetecting(false);
      console.log('Shake detector stopped');
    };
  }, [sensitivity, onShake, enabled]);

  // Manual test function for development
  const testShake = () => {
    if (__DEV__) {
      console.log('🧪 Manual shake test triggered');
      if (hasVibratePermission) {
        Vibration.vibrate(500);
      }
      Alert.alert(
        'Test Shake Detected!',
        'You triggered a manual shake test. Proceed with SOS?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Trigger SOS',
            style: 'destructive',
            onPress: onShake,
          },
        ]
      );
    }
  };

  return {
    isDetecting,
    sensitivity,
    threshold: SHAKE_THRESHOLD[sensitivity],
    shakeStrength,
    testShake,
    hasVibratePermission,
  };
};

export default useShakeDetector;