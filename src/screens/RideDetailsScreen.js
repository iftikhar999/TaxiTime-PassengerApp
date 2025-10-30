import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';

const RideDetailsScreen = ({ route, navigation }) => {
  const { rideId } = route.params;

  // Mock data - Replace with API call
  const rideDetails = {
    id: rideId,
    date: '2024-07-20',
    time: '14:30',
    pickup: '123 Main Street, Anytown, CA 12345',
    dropoff: 'City Airport, Terminal 1, CA 12346',
    distance: '12.5 mi',
    duration: '28 min',
    driver: {
      name: 'John D.',
      rating: 4.9,
      vehicle: 'Toyota Prius',
      licensePlate: 'ABC 123',
    },
    fare: {
      baseFare: 5.0,
      distance: 28.5,
      time: 8.0,
      surge: 0,
      discount: -2.0,
      tax: 6.0,
      total: 45.5,
    },
    paymentMethod: 'Visa •••• 4242',
    status: 'completed',
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Ride Receipt\nFrom: ${rideDetails.pickup}\nTo: ${rideDetails.dropoff}\nTotal: $${rideDetails.fare.total.toFixed(2)}`,
      });
    } catch (error) {
      console.error(error.message);
    }
  };

  const handleGetHelp = () => {
    navigation.navigate('Support', { rideId: rideDetails.id });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ride Receipt</Text>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
        >
          <Icon name="share" size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Banner */}
        <Animatable.View
          animation="fadeIn"
          style={[
            styles.statusBanner,
            {
              backgroundColor:
                rideDetails.status === 'completed'
                  ? colors.successLight
                  : colors.dangerLight,
            },
          ]}
        >
          <Icon
            name={rideDetails.status === 'completed' ? 'check-circle' : 'cancel'}
            size={32}
            color={rideDetails.status === 'completed' ? colors.success : colors.danger}
          />
          <Text style={styles.statusBannerText}>
            {rideDetails.status === 'completed' ? 'Ride Completed' : 'Ride Cancelled'}
          </Text>
        </Animatable.View>

        {/* Date & Time */}
        <View style={styles.section}>
          <Text style={styles.dateTimeText}>
            {new Date(rideDetails.date).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
            {' at '}
            {rideDetails.time}
          </Text>
        </View>

        {/* Trip Route */}
        <Animatable.View
          animation="fadeInUp"
          delay={100}
          style={styles.routeCard}
        >
          <View style={styles.routeRow}>
            <Icon name="radio-button-checked" size={20} color={colors.success} />
            <View style={styles.routeDetails}>
              <Text style={styles.routeLabel}>Pickup</Text>
              <Text style={styles.routeAddress}>{rideDetails.pickup}</Text>
            </View>
          </View>
          
          <View style={styles.routeDivider}>
            <View style={styles.dottedLine} />
          </View>

          <View style={styles.routeRow}>
            <Icon name="location-on" size={20} color={colors.danger} />
            <View style={styles.routeDetails}>
              <Text style={styles.routeLabel}>Dropoff</Text>
              <Text style={styles.routeAddress}>{rideDetails.dropoff}</Text>
            </View>
          </View>

          <View style={styles.tripStats}>
            <View style={styles.statItem}>
              <Icon name="route" size={18} color={colors.textSecondary} />
              <Text style={styles.statText}>{rideDetails.distance}</Text>
            </View>
            <View style={styles.statItem}>
              <Icon name="schedule" size={18} color={colors.textSecondary} />
              <Text style={styles.statText}>{rideDetails.duration}</Text>
            </View>
          </View>
        </Animatable.View>

        {/* Driver Info */}
        <Animatable.View
          animation="fadeInUp"
          delay={200}
          style={styles.driverCard}
        >
          <Text style={styles.sectionTitle}>Driver Details</Text>
          <View style={styles.driverRow}>
            <View style={styles.driverAvatar}>
              <Icon name="person" size={32} color={colors.primary} />
            </View>
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{rideDetails.driver.name}</Text>
              <View style={styles.ratingRow}>
                <Icon name="star" size={16} color={colors.warning} />
                <Text style={styles.driverRating}>{rideDetails.driver.rating}</Text>
              </View>
              <Text style={styles.vehicleText}>
                {rideDetails.driver.vehicle} • {rideDetails.driver.licensePlate}
              </Text>
            </View>
          </View>
        </Animatable.View>

        {/* Fare Breakdown */}
        <Animatable.View
          animation="fadeInUp"
          delay={300}
          style={styles.fareCard}
        >
          <Text style={styles.sectionTitle}>Fare Breakdown</Text>
          
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Base Fare</Text>
            <Text style={styles.fareValue}>${rideDetails.fare.baseFare.toFixed(2)}</Text>
          </View>
          
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Distance ({rideDetails.distance})</Text>
            <Text style={styles.fareValue}>${rideDetails.fare.distance.toFixed(2)}</Text>
          </View>
          
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Time ({rideDetails.duration})</Text>
            <Text style={styles.fareValue}>${rideDetails.fare.time.toFixed(2)}</Text>
          </View>

          {rideDetails.fare.surge > 0 && (
            <View style={styles.fareRow}>
              <Text style={styles.fareLabel}>Surge Pricing</Text>
              <Text style={[styles.fareValue, { color: colors.danger }]}>
                +${rideDetails.fare.surge.toFixed(2)}
              </Text>
            </View>
          )}

          {rideDetails.fare.discount < 0 && (
            <View style={styles.fareRow}>
              <Text style={[styles.fareLabel, { color: colors.success }]}>
                Discount
              </Text>
              <Text style={[styles.fareValue, { color: colors.success }]}>
                ${rideDetails.fare.discount.toFixed(2)}
              </Text>
            </View>
          )}
          
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Tax & Fees</Text>
            <Text style={styles.fareValue}>${rideDetails.fare.tax.toFixed(2)}</Text>
          </View>

          <View style={styles.fareDivider} />
          
          <View style={styles.fareRow}>
            <Text style={styles.fareTotalLabel}>Total</Text>
            <Text style={styles.fareTotalValue}>
              ${rideDetails.fare.total.toFixed(2)}
            </Text>
          </View>

          <View style={styles.paymentMethodRow}>
            <Icon name="credit-card" size={18} color={colors.textSecondary} />
            <Text style={styles.paymentMethodText}>{rideDetails.paymentMethod}</Text>
          </View>
        </Animatable.View>

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={[styles.actionButton, styles.helpButton]}
            onPress={handleGetHelp}
          >
            <Icon name="help-outline" size={20} color={colors.surface} />
            <Text style={styles.actionButtonText}>Get Help</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    ...typography.h3,
  },
  shareButton: {
    padding: spacing.xs,
  },
  scrollView: {
    flex: 1,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    borderRadius: borderRadius.md,
  },
  statusBannerText: {
    ...typography.h3,
    marginLeft: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  dateTimeText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  routeCard: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    ...shadows.md,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  routeDetails: {
    flex: 1,
    marginLeft: spacing.md,
  },
  routeLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  routeAddress: {
    ...typography.body,
    fontWeight: '500',
  },
  routeDivider: {
    marginLeft: spacing.sm + 10,
    paddingVertical: spacing.md,
  },
  dottedLine: {
    borderLeftWidth: 2,
    borderLeftColor: colors.border,
    borderStyle: 'dashed',
    height: 30,
    marginLeft: 8,
  },
  tripStats: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.xl,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    ...typography.body,
    marginLeft: spacing.xs,
    fontWeight: '600',
  },
  driverCard: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    ...shadows.md,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  driverAvatar: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundAlt,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  driverInfo: {
    flex: 1,
  },
  driverName: {
    ...typography.h4,
    marginBottom: spacing.xs,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  driverRating: {
    ...typography.body,
    marginLeft: spacing.xs,
    fontWeight: '600',
  },
  vehicleText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  fareCard: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    ...shadows.md,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  fareLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  fareValue: {
    ...typography.body,
    fontWeight: '600',
  },
  fareDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  fareTotalLabel: {
    ...typography.h3,
  },
  fareTotalValue: {
    ...typography.h3,
    color: colors.primary,
  },
  paymentMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  paymentMethodText: {
    ...typography.body,
    marginLeft: spacing.sm,
    color: colors.textSecondary,
  },
  actionsContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  helpButton: {
    backgroundColor: colors.primary,
  },
  actionButtonText: {
    ...typography.button,
    color: colors.surface,
    marginLeft: spacing.sm,
  },
});

export default RideDetailsScreen;
