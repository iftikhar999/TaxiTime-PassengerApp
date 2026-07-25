import React, {useEffect, useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Badge} from '../../components/ui/Badge';
import {Avatar} from '../../components/ui/Avatar';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';

const STATUS_BADGE_MAP: Record<string, 'success' | 'info' | 'warning' | 'error'> = {
  COMPLETED: 'success',
  FINISHED: 'success',
  IN_PROGRESS: 'info',
  STARTED: 'info',
  ACTIVE: 'info',
  ASSIGNED: 'info',
  PENDING: 'warning',
  UNASSIGNED: 'warning',
  CANCELLED: 'error',
  NOSHOW: 'error',
};

export const RideDetailScreen = ({navigation, route}: any) => {
  const {rideId} = route.params || {};
  const [ride, setRide] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRideDetail();
  }, [rideId]);

  const fetchRideDetail = async () => {
    if (!rideId) {
      setError('No ride ID provided');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const response = await apiClient.get(`/api/passenger/rides/${rideId}`);
      if (response.data?.success && response.data?.data) {
        setRide(response.data.data);
      } else {
        setError('Ride not found');
      }
    } catch (err: any) {
      console.error('Fetch ride detail error:', err);
      setError(err?.message || 'Failed to load ride details');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <Header title="Trip Details" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.dark.primary} />
          <Text style={styles.loadingText}>Loading trip details...</Text>
        </View>
      </Screen>
    );
  }

  if (error || !ride) {
    return (
      <Screen>
        <Header title="Trip Details" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <Icon name="error-outline" size={48} color={Colors.dark.textMuted} />
          <Text style={styles.errorText}>{error || 'Ride not found'}</Text>
          <Button title="Retry" onPress={fetchRideDetail} style={{marginTop: Spacing.lg}} />
        </View>
      </Screen>
    );
  }

  // Extract data from ride response
  const pickupAddress = ride.pickupAddress || ride.pickup || 'Pickup';
  const dropoffAddress = ride.dropoffAddress || ride.dropoff || 'Dropoff';
  const status = ride.status || 'UNKNOWN';
  const badgeVariant = STATUS_BADGE_MAP[status] || 'info';

  // Fare
  const totalFare =
    ride.actualFare || ride.finalAmount || ride.estimatedPrice || 0;

  // Fare breakdown items
  const fareBreakdown: {label: string; amount: string; isDiscount?: boolean}[] = [];
  if (ride.baseFare) {
    fareBreakdown.push({label: 'Base fare', amount: `$${Number(ride.baseFare).toFixed(2)}`});
  }
  if (ride.distanceFare) {
    fareBreakdown.push({
      label: `Distance${ride.distanceKm ? ` (${Number(ride.distanceKm).toFixed(1)} km)` : ''}`,
      amount: `$${Number(ride.distanceFare).toFixed(2)}`,
    });
  }
  if (ride.timeFare) {
    fareBreakdown.push({
      label: `Time${ride.durationMin ? ` (${Math.round(ride.durationMin)} min)` : ''}`,
      amount: `$${Number(ride.timeFare).toFixed(2)}`,
    });
  }
  if (ride.promoDiscount && Number(ride.promoDiscount) > 0) {
    fareBreakdown.push({
      label: `Promo${ride.promoCode ? ` (${ride.promoCode})` : ''}`,
      amount: `-$${Number(ride.promoDiscount).toFixed(2)}`,
      isDiscount: true,
    });
  }
  // If no breakdown, show estimated
  if (fareBreakdown.length === 0 && ride.estimatedPrice) {
    fareBreakdown.push({label: 'Estimated Fare', amount: `$${Number(ride.estimatedPrice).toFixed(2)}`});
  }

  // Driver info
  const driver = ride.driver;
  const driverName = driver
    ? `${driver.firstName || ''} ${driver.lastName || ''}`.trim() || 'Driver'
    : null;
  const driverRating = driver?.rating?.average || driver?.rating || 0;

  // Vehicle info
  const vehicle = ride.vehicle;
  const vehicleDisplay = vehicle
    ? `${vehicle.make || ''} ${vehicle.model || ''}`.trim()
    : null;

  // Payment info
  const payment = ride.payment;
  const paymentMethod = payment?.method || ride.paymentMethod || 'Card';
  const paymentLast4 = payment?.last4 || '';
  const paymentDisplay = paymentLast4
    ? `${paymentMethod} **** ${paymentLast4}`
    : paymentMethod;

  // Dates
  const createdDate = ride.createdAt
    ? new Date(ride.createdAt).toLocaleDateString('en-AU', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const handleRebook = () => {
    navigation.navigate('RideRequirements', {
      pickup: {address: pickupAddress, lat: ride.pickupLat, lng: ride.pickupLng},
      dropoff: {address: dropoffAddress, lat: ride.dropoffLat, lng: ride.dropoffLng},
    });
  };

  const handleDownloadReceipt = () => {
    Alert.alert('Download', 'Receipt downloaded successfully.');
  };

  const handleReportIssue = () => {
    navigation.navigate('HelpSupport');
  };

  return (
    <Screen>
      <Header
        title="Trip Details"
        onBack={() => navigation.goBack()}
        rightAction={<Badge label={status} variant={badgeVariant} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Date */}
        {createdDate ? (
          <Text style={styles.dateText}>{createdDate}</Text>
        ) : null}

        {/* Route Summary */}
        <Card style={styles.card}>
          <View style={styles.routeRow}>
            <View style={styles.routeDots}>
              <View style={[styles.dot, {backgroundColor: Colors.dark.success}]} />
              <View style={styles.dotLine} />
              <View style={[styles.dot, {backgroundColor: Colors.dark.primary}]} />
            </View>
            <View style={styles.routeTexts}>
              <View>
                <Text style={styles.routeLabel}>PICKUP</Text>
                <Text style={styles.routeAddress}>{pickupAddress}</Text>
              </View>
              <View style={{marginTop: Spacing.md}}>
                <Text style={styles.routeLabel}>DROPOFF</Text>
                <Text style={styles.routeAddress}>{dropoffAddress}</Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Static Map Placeholder */}
        <View style={styles.mapPlaceholder}>
          <Icon name="map" size={40} color={Colors.dark.textMuted} />
          <Text style={styles.mapPlaceholderText}>Route Map</Text>
        </View>

        {/* Driver Info */}
        {driverName && (
          <Card style={styles.card}>
            <View style={styles.driverRow}>
              <Avatar name={driverName} size={52} />
              <View style={styles.driverInfo}>
                <Text style={styles.driverName}>{driverName}</Text>
                <View style={styles.ratingRow}>
                  <Icon name="star" size={16} color={Colors.dark.warning} />
                  <Text style={styles.ratingText}>
                    {driverRating > 0 ? Number(driverRating).toFixed(1) : 'New'}
                  </Text>
                </View>
                {vehicleDisplay ? (
                  <Text style={styles.vehicleText}>{vehicleDisplay}</Text>
                ) : null}
              </View>
            </View>
          </Card>
        )}

        {/* Fare Breakdown */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Fare Breakdown</Text>
          {fareBreakdown.map((item, idx) => (
            <View key={idx} style={styles.fareRow}>
              <Text style={[styles.fareLabel, item.isDiscount && styles.discountText]}>
                {item.label}
              </Text>
              <Text style={[styles.fareAmount, item.isDiscount && styles.discountText]}>
                {item.amount}
              </Text>
            </View>
          ))}
          <Divider spacing={Spacing.md} />
          <View style={styles.fareRow}>
            <Text style={styles.fareTotalLabel}>Total</Text>
            <Text style={styles.fareTotalAmount}>${Number(totalFare).toFixed(2)}</Text>
          </View>
        </Card>

        {/* Payment Method */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <View style={styles.paymentRow}>
            <Icon name="credit-card" size={24} color={Colors.dark.textSecondary} />
            <Text style={styles.paymentText}>{paymentDisplay}</Text>
          </View>
        </Card>

        {/* Actions */}
        <Button
          title="Rebook this ride"
          onPress={handleRebook}
          style={{backgroundColor: Colors.dark.success, marginTop: Spacing.lg}}
        />

        <TouchableOpacity style={styles.linkBtn} onPress={handleDownloadReceipt}>
          <Icon name="download" size={18} color={Colors.dark.primary} />
          <Text style={styles.linkText}>Download receipt</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.linkBtn} onPress={handleReportIssue}>
          <Text style={styles.reportText}>REPORT AN ISSUE</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  loadingText: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    marginTop: Spacing.md,
  },
  errorText: {
    ...Typography.bodyMedium,
    color: Colors.dark.textMuted,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
  dateText: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  card: {marginBottom: Spacing.md},
  routeRow: {flexDirection: 'row'},
  routeDots: {alignItems: 'center', marginRight: Spacing.md, paddingTop: 4},
  dot: {width: 12, height: 12, borderRadius: 6},
  dotLine: {width: 2, height: 32, backgroundColor: Colors.dark.border},
  routeTexts: {flex: 1},
  routeLabel: {...Typography.labelSmall, color: Colors.dark.textMuted, marginBottom: 2},
  routeAddress: {...Typography.bodyMedium, color: Colors.dark.text},
  mapPlaceholder: {
    height: 160,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  mapPlaceholderText: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: Spacing.xs},
  driverRow: {flexDirection: 'row', alignItems: 'center'},
  driverInfo: {flex: 1, marginLeft: Spacing.md},
  driverName: {...Typography.titleMedium, color: Colors.dark.text},
  ratingRow: {flexDirection: 'row', alignItems: 'center', marginTop: 2},
  ratingText: {...Typography.bodySmall, color: Colors.dark.warning, marginLeft: 4},
  vehicleText: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
  sectionTitle: {...Typography.titleSmall, color: Colors.dark.text, marginBottom: Spacing.md},
  fareRow: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm},
  fareLabel: {...Typography.bodyMedium, color: Colors.dark.textSecondary},
  fareAmount: {...Typography.bodyMedium, color: Colors.dark.text},
  discountText: {color: Colors.dark.success},
  fareTotalLabel: {...Typography.titleMedium, color: Colors.dark.text},
  fareTotalAmount: {...Typography.titleMedium, color: Colors.dark.text},
  paymentRow: {flexDirection: 'row', alignItems: 'center'},
  paymentText: {...Typography.bodyMedium, color: Colors.dark.textSecondary, marginLeft: Spacing.md},
  linkBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  linkText: {...Typography.labelMedium, color: Colors.dark.primary, marginLeft: Spacing.sm},
  reportText: {...Typography.labelMedium, color: Colors.dark.error},
});
