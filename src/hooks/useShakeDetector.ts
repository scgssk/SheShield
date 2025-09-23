import { useEffect, useRef, useState } from 'react';
import { accelerometer, setUpdateIntervalForType, SensorTypes } from 'react-native-sensors';
import { Alert } from 'react-native';
import StorageService from '../services/StorageService';
import { LocationWithAddress } from '../services/LocationService';

interface ShakeOptions {
  sensitivity?: 'low' | 'medium' | 'high';
  onShake: (location?: LocationWithAddress) => void;
  enabled?: boolean;
}

const SHAKE_THRESHOLD = {
  low: 15,
  medium: 18,
  high: 22
};

const useShakeDetector = ({ sensitivity = 'medium', onShake, enabled = true }: ShakeOptions) => {
  const [lastUpdate, setLastUpdate] = useState<number>(0);
  const lastX = useRef<number>(0);
  const lastY = useRef<number>(0);
  const lastZ = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;

    const threshold = SHAKE_THRESHOLD[sensitivity];
    let shakeCount = 0;
    let lastShakeTime = 0;

    const handleAccelerometer = ({ x, y, z }: { x: number; y: number; z: number }) => {
      const currentTime = Date.now();
      
      // Check if enough time has passed between readings
      if (currentTime - lastUpdate < 100) return;
      setLastUpdate(currentTime);

      const speed = Math.abs(x + y + z - lastX.current - lastY.current - lastZ.current) / 100;
      
      lastX.current = x;
      lastY.current = y;
      lastZ.current = z;

      // Detect shake based on speed
      if (speed > threshold) {
        const now = Date.now();
        
        // Count consecutive shakes
        if (now - lastShakeTime < 1000) {
          shakeCount++;
        } else {
          shakeCount = 1;
        }
        
        lastShakeTime = now;

        // Trigger SOS after 3 consecutive shakes within 1 second
        if (shakeCount >= 3) {
          shakeCount = 0;
          console.log('Shake SOS triggered!');
          onShake();
        }
      } else {
        // Reset if no shake detected for 1 second
        if (Date.now() - lastShakeTime > 1000) {
          shakeCount = 0;
        }
      }
    };

    const subscription = accelerometer.subscribe(handleAccelerometer);

    // Set update interval to 100ms for responsive detection
    setUpdateIntervalForType(SensorTypes.accelerometer, 100);

    return () => {
      subscription.unsubscribe();
      setUpdateIntervalForType(SensorTypes.accelerometer, 1000); // Reset to default
    };
  }, [sensitivity, onShake, enabled]);

  return {
    isDetecting: enabled,
    sensitivity,
  };
};

export default useShakeDetector;