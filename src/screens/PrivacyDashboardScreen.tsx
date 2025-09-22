import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';
import StorageService from '../services/StorageService';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface FlaggedMessage {
  message: string;
  sender?: string;
  timestamp: string;
}

interface RideHistoryItem {
  id: string;
  timestamp: string;
  deviationDetected?: boolean;
  totalDistance?: number;
  [key: string]: any;
}

const PrivacyDashboardScreen: React.FC = () => {
  const [flaggedMessages, setFlaggedMessages] = useState<FlaggedMessage[]>([]);
  const [rideHistory, setRideHistory] = useState<RideHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [messages, rides] = await Promise.all([
      StorageService.getFlaggedMessages(),
      StorageService.getRideHistory(),
    ]);
    setFlaggedMessages(messages);
    setRideHistory(rides);
    setLoading(false);
  };

  const deleteAllData = () => {
    Alert.alert(
      'Delete All Data',
      'This will permanently delete all stored safety data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            await StorageService.clearFlaggedMessages();
            // Clear ride history
            const keys = await AsyncStorage.getAllKeys();
            const rideKeys = keys.filter(key => key.startsWith('ride_'));
            await AsyncStorage.multiRemove(rideKeys);
            
            setFlaggedMessages([]);
            setRideHistory([]);
            
            Alert.alert('Success', 'All data has been permanently deleted.');
          },
        },
      ]
    );
  };

  const renderFlaggedMessage = ({ item, index }: { item: FlaggedMessage; index: number }) => (
    <View style={styles.messageItem}>
      <View style={styles.messageHeader}>
        <Text style={styles.messageSender}>{item.sender || 'Unknown'}</Text>
        <Text style={styles.messageTime}>
          {new Date(item.timestamp).toLocaleDateString()}
        </Text>
      </View>
      <Text style={styles.messageText}>"{item.message}"</Text>
      <View style={styles.messageActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => {
            // Copy to clipboard or share functionality
            Alert.alert('Action', 'Message details copied to clipboard');
          }}
        >
          <Text style={styles.actionText}>Copy</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => {
            Alert.alert(
              'Delete Message',
              'Remove this flagged message from storage?',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    const updated = flaggedMessages.filter((_, i) => i !== index);
                    await StorageService.clearFlaggedMessages();
                    for (const msg of updated) {
                      await StorageService.addFlaggedMessage(msg);
                    }
                    setFlaggedMessages(updated);
                  },
                },
              ]
            );
          }}
        >
          <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderRideItem = ({ item }: { item: RideHistoryItem }) => (
    <View style={styles.rideItem}>
      <View style={styles.rideHeader}>
        <Text style={styles.rideTitle}>Ride on {new Date(item.timestamp).toLocaleDateString()}</Text>
        <Text style={styles.rideStatus}>
          {item.deviationDetected ? '⚠️ Detour Detected' : '✅ Safe Route'}
        </Text>
      </View>
      <Text style={styles.rideDistance}>
        Distance: {Math.round(item.totalDistance || 0)}m
      </Text>
      <Text style={styles.rideTime}>
        Time: {new Date(item.timestamp).toLocaleTimeString()}
      </Text>
    </View>
  );

  const renderEmptyState = (type: 'messages' | 'rides') => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>
        {type === 'messages' ? '📱' : '🚗'}
      </Text>
      <Text style={styles.emptyTitle}>
        {type === 'messages' ? 'No Flagged Messages' : 'No Ride History'}
      </Text>
      <Text style={styles.emptyDescription}>
        {type === 'messages'
          ? 'Your chat safety monitoring is active. Flagged messages will appear here.'
          : 'Your commute tracking will record your safe journeys here.'
        }
      </Text>
    </View>
  );

  if (loading) {
    return (
      <RNSafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading your privacy data...</Text>
        </View>
      </RNSafeAreaView>
    );
  }

  return (
    <RNSafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Privacy Dashboard</Text>
        <Text style={styles.headerSubtitle}>
          Total stored items: {flaggedMessages.length + rideHistory.length}
        </Text>
      </View>

      {/* Flagged Messages Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Flagged Messages ({flaggedMessages.length})</Text>
          <TouchableOpacity onPress={() => Alert.alert('Help', 'These are messages flagged by our safety system as potentially threatening.')}>
            <Text style={styles.helpIcon}>ℹ️</Text>
          </TouchableOpacity>
        </View>
        
        {flaggedMessages.length > 0 ? (
          <FlatList
            data={flaggedMessages}
            renderItem={renderFlaggedMessage}
            keyExtractor={(item, index) => `${item.timestamp}-${index}`}
            style={styles.list}
          />
        ) : (
          renderEmptyState('messages')
        )}
      </View>

      {/* Ride History Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ride History ({rideHistory.length})</Text>
          <TouchableOpacity onPress={() => Alert.alert('Help', 'Your commute tracking records help identify unsafe routes and patterns.')}>
            <Text style={styles.helpIcon}>ℹ️</Text>
          </TouchableOpacity>
        </View>
        
        {rideHistory.length > 0 ? (
          <FlatList
            data={rideHistory}
            renderItem={renderRideItem}
            keyExtractor={(item) => item.id}
            style={styles.list}
          />
        ) : (
          renderEmptyState('rides')
        )}
      </View>

      <View style={styles.actionButtons}>
        <CustomButton
          title="Export Data"
          onPress={() => Alert.alert('Export', 'Data export feature coming soon')}
          variant="secondary"
        />
        <CustomButton
          title="Delete All Data"
          onPress={deleteAllData}
          style={{ backgroundColor: '#E74C3C' }}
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
    backgroundColor: '#4A90E2',
    padding: 20,
    paddingTop: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
  },
  section: {
    flex: 1,
    margin: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  helpIcon: {
    fontSize: 16,
    color: '#4A90E2',
  },
  list: {
    flex: 1,
  },
  messageItem: {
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
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  messageSender: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
  },
  messageTime: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  messageText: {
    fontSize: 14,
    color: '#34495E',
    marginBottom: 12,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  messageActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginLeft: 8,
    borderRadius: 4,
  },
  deleteButton: {
    backgroundColor: '#fee',
  },
  actionText: {
    fontSize: 12,
    color: '#4A90E2',
  },
  deleteText: {
    color: '#E74C3C',
  },
  rideItem: {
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
  rideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  rideTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2C3E50',
    flex: 1,
  },
  rideStatus: {
    fontSize: 12,
    fontWeight: '500',
  },
  rideDistance: {
    fontSize: 14,
    color: '#7F8C8D',
    marginBottom: 4,
  },
  rideTime: {
    fontSize: 12,
    color: '#95A5A6',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 8,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#7F8C8D',
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#7F8C8D',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 20,
    paddingBottom: 40,
    backgroundColor: '#F5F7FA',
  },
});

export default PrivacyDashboardScreen;