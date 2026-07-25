import React from 'react';
import {View, Text, StyleSheet, ScrollView} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Card} from '../../components/ui/Card';
import {Avatar} from '../../components/ui/Avatar';
import {Badge} from '../../components/ui/Badge';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

export const ApproachingDestScreen = ({navigation, route}: any) => {
  return (
    <Screen>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Arriving header */}
        <View style={styles.arrivingHeader}>
          <View style={styles.arrivingIconWrap}>
            <Icon name="place" size={32} color={Colors.dark.primary} />
          </View>
          <Text style={styles.arrivingTitle}>Arriving in ~1 min</Text>
          <Text style={styles.arrivingSubtitle}>Please prepare to exit the vehicle</Text>
        </View>

        {/* Map placeholder zoomed in */}
        <View style={styles.mapPlaceholder}>
          <View style={styles.mapPin}>
            <Icon name="place" size={32} color={Colors.dark.error} />
          </View>
          <View style={styles.mapCarIcon}>
            <Icon name="local-taxi" size={20} color={Colors.dark.primary} />
          </View>
          <View style={styles.mapDashLine} />
          <Text style={styles.mapLabel}>Almost there...</Text>
        </View>

        {/* Fare summary */}
        <Card style={styles.fareCard}>
          <Text style={styles.fareSectionTitle}>FARE SUMMARY</Text>
          <Divider spacing={Spacing.md} />
          <View style={styles.fareRow}>
            <View style={styles.fareRowLeft}>
              <Icon name="straighten" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareLabel}>Distance</Text>
            </View>
            <Text style={styles.fareValue}>8.3 km</Text>
          </View>
          <View style={styles.fareRow}>
            <View style={styles.fareRowLeft}>
              <Icon name="schedule" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareLabel}>Duration</Text>
            </View>
            <Text style={styles.fareValue}>22 min</Text>
          </View>
          <Divider spacing={Spacing.md} />
          <View style={styles.fareRow}>
            <Text style={styles.fareTotalLabel}>Current fare</Text>
            <Text style={styles.fareTotalValue}>$22.10</Text>
          </View>
        </Card>

        {/* Payment method */}
        <Card style={styles.paymentCard}>
          <View style={styles.paymentRow}>
            <View style={styles.paymentIconWrap}>
              <Icon name="credit-card" size={22} color={Colors.dark.primary} />
            </View>
            <View style={styles.paymentInfo}>
              <Text style={styles.paymentMethod}>Paying with Visa **** 4242</Text>
              <Text style={styles.paymentNote}>
                Payment will be charged automatically
              </Text>
            </View>
            <Icon name="check-circle" size={22} color={Colors.dark.success} />
          </View>
        </Card>

        {/* Driver info compact */}
        <Card style={styles.driverCard}>
          <View style={styles.driverRow}>
            <Avatar name="Michael Rodriguez" size={44} />
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>Michael Rodriguez</Text>
              <View style={styles.driverMeta}>
                <Icon name="star" size={14} color={Colors.dark.warning} />
                <Text style={styles.driverRating}>4.9</Text>
                <Text style={styles.driverSep}>|</Text>
                <Text style={styles.driverVehicle}>Tesla Model Y</Text>
                <Text style={styles.driverSep}>|</Text>
                <Badge label="NSW 7281" variant="info" />
              </View>
            </View>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  arrivingHeader: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
    paddingTop: Spacing.lg,
  },
  arrivingIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(59,130,246,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  arrivingTitle: {
    ...Typography.displaySmall,
    color: Colors.dark.text,
    textAlign: 'center',
  },
  arrivingSubtitle: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  mapPlaceholder: {
    height: 160,
    backgroundColor: '#0D1321',
    borderRadius: BorderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    overflow: 'hidden',
  },
  mapPin: {
    position: 'absolute',
    right: '35%',
    top: '25%',
  },
  mapCarIcon: {
    position: 'absolute',
    left: '30%',
    top: '40%',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(59,130,246,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapDashLine: {
    position: 'absolute',
    left: '42%',
    top: '52%',
    width: 50,
    height: 2,
    backgroundColor: Colors.dark.primary,
    opacity: 0.5,
  },
  mapLabel: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    position: 'absolute',
    bottom: Spacing.md,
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
  fareRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fareLabel: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    marginLeft: Spacing.sm,
  },
  fareValue: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
  },
  fareTotalLabel: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
  },
  fareTotalValue: {
    ...Typography.headlineLarge,
    color: Colors.dark.primary,
  },
  paymentCard: {marginBottom: Spacing.lg},
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(59,130,246,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paymentInfo: {flex: 1, marginLeft: Spacing.md},
  paymentMethod: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
  },
  paymentNote: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: 2,
  },
  driverCard: {marginBottom: Spacing.lg},
  driverRow: {flexDirection: 'row', alignItems: 'center'},
  driverInfo: {flex: 1, marginLeft: Spacing.md},
  driverName: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
  },
  driverMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
    flexWrap: 'wrap',
  },
  driverRating: {
    ...Typography.labelSmall,
    color: Colors.dark.warning,
    marginLeft: 3,
  },
  driverSep: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginHorizontal: Spacing.sm,
  },
  driverVehicle: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
  },
});
