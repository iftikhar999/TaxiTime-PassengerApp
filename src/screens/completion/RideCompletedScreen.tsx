import React from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

export const RideCompletedScreen = ({navigation, route}: any) => {
  const {job, payment} = route.params || {};

  // Determine the total fare to display
  const totalFare =
    job?.actualFare || job?.finalAmount || payment?.amount || job?.estimatedPrice || 0;

  // Build fare breakdown from job data
  const fareItems: {label: string; value: string; isDiscount?: boolean}[] = [];
  if (job?.baseFare) {
    fareItems.push({label: 'Base Fare', value: `$${Number(job.baseFare).toFixed(2)}`});
  }
  if (job?.distanceFare) {
    fareItems.push({
      label: `Distance${job.distanceKm ? ` (${Number(job.distanceKm).toFixed(1)} km)` : ''}`,
      value: `$${Number(job.distanceFare).toFixed(2)}`,
    });
  }
  if (job?.timeFare) {
    fareItems.push({
      label: `Time${job.durationMin ? ` (${Math.round(job.durationMin)} min)` : ''}`,
      value: `$${Number(job.timeFare).toFixed(2)}`,
    });
  }
  if (job?.surgeFare && Number(job.surgeFare) > 0) {
    fareItems.push({label: 'Surge', value: `$${Number(job.surgeFare).toFixed(2)}`});
  }
  if (job?.promoDiscount && Number(job.promoDiscount) > 0) {
    fareItems.push({
      label: 'Promo Applied',
      value: `-$${Number(job.promoDiscount).toFixed(2)}`,
      isDiscount: true,
    });
  }

  // If no breakdown available, just show the total
  if (fareItems.length === 0 && job?.estimatedPrice) {
    fareItems.push({label: 'Estimated Fare', value: `$${Number(job.estimatedPrice).toFixed(2)}`});
  }

  // Pickup and dropoff
  const pickupAddress = job?.pickupAddress || job?.pickup || 'Pickup';
  const dropoffAddress = job?.dropoffAddress || job?.dropoff || 'Dropoff';

  // Payment method display
  const paymentMethod = payment?.method || job?.paymentMethod || 'Card';
  const paymentLast4 = payment?.last4 || '';
  const paymentDisplay = paymentLast4
    ? `Charged to ${paymentMethod} **** ${paymentLast4}`
    : `Paid via ${paymentMethod}`;

  // Driver info for navigation
  const driver = job?.driver || job?.assignedDriver || route.params?.driver || {};

  const handleEmailReceipt = () => {
    Alert.alert('Receipt Sent', 'Receipt sent to your email.');
  };

  const handleDownloadReceipt = () => {
    Alert.alert('Download', 'Receipt downloaded successfully.');
  };

  const handleRateDriver = () => {
    navigation.navigate('RateDriver', {job, driver});
  };

  return (
    <Screen>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Success header */}
        <View style={styles.successHeader}>
          <View style={styles.checkCircle}>
            <Icon name="check" size={40} color="#FFF" />
          </View>
          <Text style={styles.title}>Ride Completed</Text>
          <Text style={styles.subtitle}>Thanks for riding with A&B TAXI</Text>
        </View>

        {/* Route summary */}
        <Card style={styles.fareCard}>
          <View style={styles.routeRow}>
            <View style={styles.routeDots}>
              <View style={[styles.dot, {backgroundColor: Colors.dark.success}]} />
              <View style={styles.dotLine} />
              <View style={[styles.dot, {backgroundColor: Colors.dark.primary}]} />
            </View>
            <View style={styles.routeTexts}>
              <Text style={styles.routeAddress} numberOfLines={1}>{pickupAddress}</Text>
              <Text style={[styles.routeAddress, {marginTop: Spacing.md}]} numberOfLines={1}>
                {dropoffAddress}
              </Text>
            </View>
          </View>
        </Card>

        {/* Fare breakdown card */}
        <Card style={styles.fareCard}>
          <Text style={styles.fareSectionTitle}>FARE BREAKDOWN</Text>
          <Divider spacing={Spacing.md} />

          {fareItems.map((item) => (
            <View key={item.label} style={styles.fareRow}>
              {item.isDiscount ? (
                <View style={styles.promoRow}>
                  <Icon name="local-offer" size={16} color={Colors.dark.success} />
                  <Text style={[styles.fareLabel, {color: Colors.dark.success, marginLeft: Spacing.xs}]}>
                    {item.label}
                  </Text>
                </View>
              ) : (
                <Text style={styles.fareLabel}>{item.label}</Text>
              )}
              <Text
                style={[
                  styles.fareValue,
                  item.isDiscount && {color: Colors.dark.success},
                ]}>
                {item.value}
              </Text>
            </View>
          ))}

          <Divider spacing={Spacing.md} />

          {/* Total */}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>TOTAL CHARGED</Text>
            <Text style={styles.totalValue}>
              ${Number(totalFare).toFixed(2)}
            </Text>
          </View>
        </Card>

        {/* Payment method */}
        <Card style={styles.paymentCard}>
          <View style={styles.paymentRow}>
            <Icon name="credit-card" size={22} color={Colors.dark.primary} />
            <Text style={styles.paymentText}>{paymentDisplay}</Text>
            <Icon name="check-circle" size={18} color={Colors.dark.success} />
          </View>
        </Card>

        {/* Email receipt link */}
        <TouchableOpacity style={styles.linkRow} onPress={handleEmailReceipt}>
          <Icon name="email" size={18} color={Colors.dark.primary} />
          <Text style={styles.linkText}>Email receipt</Text>
        </TouchableOpacity>

        {/* Rate driver CTA */}
        <Button
          title="Rate your driver"
          onPress={handleRateDriver}
          style={styles.rateBtn}
        />

        {/* Download receipt link */}
        <TouchableOpacity style={styles.linkRow} onPress={handleDownloadReceipt}>
          <Icon name="download" size={18} color={Colors.dark.primary} />
          <Text style={styles.linkText}>Download receipt</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  successHeader: {
    alignItems: 'center',
    paddingTop: Spacing.xxxl,
    paddingBottom: Spacing.xxl,
  },
  checkCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.dark.success,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    ...Typography.headlineLarge,
    color: Colors.dark.text,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
  },
  fareCard: {marginBottom: Spacing.lg},
  fareSectionTitle: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 1,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  fareLabel: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
  },
  fareValue: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
  },
  promoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    ...Typography.labelMedium,
    color: Colors.dark.textMuted,
    letterSpacing: 0.5,
  },
  totalValue: {
    ...Typography.headlineLarge,
    color: Colors.dark.primary,
  },
  paymentCard: {marginBottom: Spacing.lg},
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentText: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    flex: 1,
    marginLeft: Spacing.md,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    marginBottom: Spacing.sm,
  },
  linkText: {
    ...Typography.labelLarge,
    color: Colors.dark.primary,
    marginLeft: Spacing.sm,
  },
  rateBtn: {
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  routeRow: {flexDirection: 'row'},
  routeDots: {alignItems: 'center', marginRight: Spacing.md, paddingTop: 4},
  dot: {width: 10, height: 10, borderRadius: 5},
  dotLine: {width: 2, height: 24, backgroundColor: Colors.dark.border},
  routeTexts: {flex: 1},
  routeAddress: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
  },
});
