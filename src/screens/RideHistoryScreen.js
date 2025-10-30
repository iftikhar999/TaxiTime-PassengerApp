import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import PropTypes from 'prop-types';
import { colors, typography, spacing, borderRadius } from '../theme';
import Card from '../components/Card';

const mockRides = [
  {
    id: '1',
    date: '2024-07-20',
    time: '14:30',
    pickup: '123 Main Street, Anytown',
    dropoff: 'City Airport, Terminal 1',
    fare: 45.5,
    status: 'completed',
  },
  {
    id: '2',
    date: '2024-07-19',
    time: '09:15',
    pickup: 'Downtown Mall',
    dropoff: 'Central Office Park',
    fare: 18.75,
    status: 'completed',
  },
  {
    id: '3',
    date: '2024-07-18',
    time: '18:45',
    pickup: 'My Home',
    dropoff: 'The Grand Restaurant',
    fare: 22.3,
    status: 'cancelled',
  },
];

const RideHistoryScreen = ({ navigation }) => {
  const [rides, setRides] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadRides = useCallback(async () => {
    setRefreshing(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRides(mockRides);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRides();
    }, [loadRides])
  );

  const renderRideItem = ({ item }) => (
    <Card style={styles.rideCard}>
      <TouchableOpacity onPress={() => navigation.navigate('RideDetails', { rideId: item.id })}>
        <View style={styles.rideHeader}>
          <Text style={styles.rideDate}>
            {new Date(item.date).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor:
                  item.status === 'completed'
                    ? colors.success
                    : colors.error,
              },
            ]}
          >
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        </View>
        <View style={styles.locationContainer}>
          <Icon name="my-location" size={20} color={colors.primary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.pickup}
          </Text>
        </View>
        <View style={styles.locationContainer}>
          <Icon name="location-on" size={20} color={colors.accent} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.dropoff}
          </Text>
        </View>
        <View style={styles.rideFooter}>
          <Text style={styles.fare}>${item.fare.toFixed(2)}</Text>
          <View style={styles.detailsButton}>
            <Text style={styles.detailsButtonText}>View Details</Text>
          </View>
        </View>
      </TouchableOpacity>
    </Card>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Ride History</Text>
      </View>
      <FlatList
        data={rides}
        renderItem={renderRideItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadRides} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Icon name="history" size={60} color={colors.textSecondary} />
            <Text style={styles.emptyText}>No rides yet</Text>
            <Text style={styles.emptySubtext}>
              Your past rides will appear here.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

RideHistoryScreen.propTypes = {
  navigation: PropTypes.shape({
    navigate: PropTypes.func.isRequired,
  }).isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.text,
    textAlign: 'center',
  },
  listContainer: {
    padding: spacing.md,
  },
  rideCard: {
    marginBottom: spacing.md,
  },
  rideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  rideDate: {
    ...typography.label,
    color: colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  statusText: {
    ...typography.bodySmall,
    color: colors.textInverse,
    fontWeight: 'bold',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  locationText: {
    ...typography.body,
    color: colors.text,
    marginLeft: spacing.sm,
    flex: 1,
  },
  rideFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  fare: {
    ...typography.h3,
    color: colors.primary,
  },
  detailsButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
  },
  detailsButtonText: {
    ...typography.button,
    color: colors.textInverse,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 100,
  },
  emptyText: {
    ...typography.h3,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptySubtext: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
});

export default RideHistoryScreen;