import React, { ReactNode } from 'react';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, ViewStyle } from 'react-native';

interface SafeAreaViewProps {
  children: ReactNode;
  style?: ViewStyle;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}

const SafeAreaView: React.FC<SafeAreaViewProps> = ({ children, style, edges = ['top'] }) => {
  return (
    <RNSafeAreaView style={[styles.container, style]} edges={edges}>
      {children}
    </RNSafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
});

export { SafeAreaView };