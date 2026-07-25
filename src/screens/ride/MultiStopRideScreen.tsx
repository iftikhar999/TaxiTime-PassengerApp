import React from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Card} from '../../components/ui/Card';
import {Avatar} from '../../components/ui/Avatar';
import {Badge} from '../../components/ui/Badge';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const STOPS = [
  {label: 'Pickup', status: 'done', address: '45 Pitt St, Sydney'},
  {label: 'Stop 1', status: 'current', address: 'Town Hall, George St'},
  {label: 'Stop 2', status: 'upcoming', address: 'Central Station, Eddy Ave'},
  {label: 'Destination', status: 'upcoming', address: 'Sydney Airport, Mascot NSW'},
];

export const MultiStopRideScreen = ({navigation, route}: any) => {
  return (
    <Screen>
      {/* Stop progress indicator */}
      <View style={styles.progressBar}>
        <View style={styles.progressDots}>
          {STOPS.map((stop, index) => (
            <React.Fragment key={stop.label}>
              <View style={styles.progressStep}>
                <View
                  style={[
                    styles.dot,
                    stop.status === 'done' && styles.dotDone,
                    stop.status === 'current' && styles.dotCurrent,
                    stop.status === 'upcoming' && styles.dotUpcoming,
                  ]}>
                  {stop.status === 'done' && (
                    <Icon name="check" size={12} color="#FFF" />
                  )}
                  {stop.status === 'current' && (
                    <View style={styles.dotInnerPulse} />
                  )}
                </View>
                <Text
                  style={[
                    styles.dotLabel,
                    stop.status === 'current' && styles.dotLabelActive,
                  ]}>
                  {stop.label}
                </Text>
              </View>
              {index < STOPS.length - 1 && (
                <View
                  style={[
                    styles.progressLine,
                    (stop.status === 'done') && styles.progressLineDone,
                  ]}
                />
              )}
            </React.Fragment>
          ))}
        </View>
      </View>

      {/* Arriving text */}
      <View style={styles.arrivingBanner}>
        <Icon name="near-me" size={20} color={Colors.dark.primary} />
        <Text style={styles.arrivingText}>Arriving at Stop 1 in 2 min</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Map placeholder */}
        <View style={styles.mapPlaceholder}>
          <View style={styles.routeLine}>
            <View style={[styles.routeDot, {backgroundColor: Colors.dark.success}]} />
            <View style={styles.routeDash} />
            <View style={[styles.routeDot, {backgroundColor: Colors.dark.warning}]} />
            <View style={[styles.routeDash, {opacity: 0.4}]} />
            <View style={[styles.routeDot, {backgroundColor: Colors.dark.warning, opacity: 0.4}]} />
            <View style={[styles.routeDash, {opacity: 0.4}]} />
            <View style={[styles.routeDot, {backgroundColor: Colors.dark.error, opacity: 0.4}]} />
          </View>
          <View style={styles.carIndicator}>
            <Icon name="local-taxi" size={20} color={Colors.dark.primary} />
          </View>
        </View>

        {/* Stop details */}
        <Card style={styles.stopsCard}>
          {STOPS.map((stop, index) => (
            <View key={stop.label}>
              <View style={styles.stopRow}>
                <View
                  style={[
                    styles.stopIcon,
                    stop.status === 'done' && {backgroundColor: Colors.dark.success},
                    stop.status === 'current' && {backgroundColor: Colors.dark.primary},
                    stop.status === 'upcoming' && {backgroundColor: Colors.dark.surfaceElevated},
                  ]}>
                  {stop.status === 'done' ? (
                    <Icon name="check" size={14} color="#FFF" />
                  ) : (
                    <Text style={styles.stopNumber}>{index + 1}</Text>
                  )}
                </View>
                <View style={styles.stopInfo}>
                  <Text style={styles.stopLabel}>{stop.label}</Text>
                  <Text style={styles.stopAddress}>{stop.address}</Text>
                </View>
                {stop.status === 'current' && (
                  <Badge label="NEXT" variant="info" />
                )}
                {stop.status === 'done' && (
                  <Badge label="DONE" variant="success" />
                )}
              </View>
              {index < STOPS.length - 1 && (
                <View style={styles.stopConnector} />
              )}
            </View>
          ))}
        </Card>

        {/* Driver info */}
        <Card style={styles.driverCard}>
          <View style={styles.driverRow}>
            <Avatar name="Sarah Chen" size={48} />
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>Sarah Chen</Text>
              <View style={styles.driverMeta}>
                <Icon name="star" size={16} color={Colors.dark.warning} />
                <Text style={styles.driverRating}>4.7</Text>
                <Text style={styles.driverSep}>|</Text>
                <Text style={styles.driverVehicle}>Toyota Camry</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.callBtn}>
              <Icon name="phone" size={20} color={Colors.dark.primary} />
            </TouchableOpacity>
          </View>
        </Card>

        {/* Live fare */}
        <Card style={styles.fareCard}>
          <View style={styles.fareLiveRow}>
            <View style={styles.farePulse} />
            <Text style={styles.fareLiveLabel}>LIVE FARE</Text>
          </View>
          <Text style={styles.fareAmount}>$18.60</Text>
          <Divider spacing={Spacing.md} />
          <View style={styles.fareBreakdown}>
            <View style={styles.fareItem}>
              <Icon name="straighten" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareItemLabel}>Distance</Text>
              <Text style={styles.fareItemValue}>7.8 km</Text>
            </View>
            <View style={styles.fareItemDivider} />
            <View style={styles.fareItem}>
              <Icon name="schedule" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareItemLabel}>Time</Text>
              <Text style={styles.fareItemValue}>18 min</Text>
            </View>
            <View style={styles.fareItemDivider} />
            <View style={styles.fareItem}>
              <Icon name="flag" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareItemLabel}>Stops</Text>
              <Text style={styles.fareItemValue}>1 of 2</Text>
            </View>
          </View>
        </Card>
      </ScrollView>

      {/* Bottom actions */}
      <View style={styles.bottomActions}>
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn}>
            <Icon name="phone" size={22} color={Colors.dark.primary} />
            <Text style={styles.actionBtnText}>Call Sarah</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn}>
            <Icon name="share" size={22} color={Colors.dark.primary} />
            <Text style={styles.actionBtnText}>Share trip</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.safetyBtn]}
            onPress={() => navigation.navigate('SafetyScreen', route.params)}>
            <Icon name="shield" size={22} color={Colors.dark.error} />
            <Text style={[styles.actionBtnText, {color: Colors.dark.error}]}>Safety</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  progressBar: {
    backgroundColor: Colors.dark.surface,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.border,
  },
  progressDots: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  progressStep: {
    alignItems: 'center',
    width: 60,
  },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotDone: {backgroundColor: Colors.dark.success},
  dotCurrent: {
    backgroundColor: Colors.dark.primary,
    borderWidth: 3,
    borderColor: 'rgba(59,130,246,0.3)',
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  dotUpcoming: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: Colors.dark.textMuted,
  },
  dotInnerPulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFF',
  },
  dotLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  dotLabelActive: {color: Colors.dark.primary},
  progressLine: {
    height: 2,
    flex: 1,
    backgroundColor: Colors.dark.textMuted,
    marginTop: 12,
    opacity: 0.3,
  },
  progressLineDone: {
    backgroundColor: Colors.dark.success,
    opacity: 1,
  },
  arrivingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(59,130,246,0.1)',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  arrivingText: {
    ...Typography.titleSmall,
    color: Colors.dark.primary,
    marginLeft: Spacing.sm,
  },
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  mapPlaceholder: {
    height: 150,
    backgroundColor: '#0D1321',
    borderRadius: BorderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    padding: Spacing.xl,
  },
  routeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'center',
  },
  routeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  routeDash: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.dark.textMuted,
    marginHorizontal: Spacing.xs,
  },
  carIndicator: {
    position: 'absolute',
    left: '35%',
    top: '30%',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(59,130,246,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopsCard: {marginBottom: Spacing.lg},
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stopIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopNumber: {
    ...Typography.labelSmall,
    color: '#FFF',
  },
  stopInfo: {flex: 1, marginLeft: Spacing.md},
  stopLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.5,
  },
  stopAddress: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    marginTop: 2,
  },
  stopConnector: {
    width: 2,
    height: 20,
    backgroundColor: Colors.dark.border,
    marginLeft: 13,
    marginVertical: Spacing.xs,
  },
  driverCard: {marginBottom: Spacing.lg},
  driverRow: {flexDirection: 'row', alignItems: 'center'},
  driverInfo: {flex: 1, marginLeft: Spacing.md},
  driverName: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
  },
  driverMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  driverRating: {
    ...Typography.labelMedium,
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
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(59,130,246,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fareCard: {marginBottom: Spacing.lg},
  fareLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  farePulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dark.primary,
    marginRight: Spacing.sm,
  },
  fareLiveLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.primary,
    letterSpacing: 1,
  },
  fareAmount: {
    ...Typography.displaySmall,
    color: Colors.dark.primary,
    fontWeight: '700',
  },
  fareBreakdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  fareItem: {
    flex: 1,
    alignItems: 'center',
  },
  fareItemLabel: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: Spacing.xs,
  },
  fareItemValue: {
    ...Typography.labelMedium,
    color: Colors.dark.text,
    marginTop: 2,
  },
  fareItemDivider: {
    width: 1,
    backgroundColor: Colors.dark.border,
  },
  bottomActions: {
    backgroundColor: Colors.dark.surface,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    marginHorizontal: Spacing.xs,
    backgroundColor: Colors.dark.background,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    minHeight: 56,
  },
  safetyBtn: {
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
  },
  actionBtnText: {
    ...Typography.labelSmall,
    color: Colors.dark.primary,
    marginTop: Spacing.xs,
  },
});
