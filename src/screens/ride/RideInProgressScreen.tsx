import React, {useState, useEffect, useRef} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Card} from '../../components/ui/Card';
import {Avatar} from '../../components/ui/Avatar';
import {Badge} from '../../components/ui/Badge';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import socketService from '../../services/socketService';

export const RideInProgressScreen = ({navigation, route}: any) => {
  const {job, driver, vehicle} = route.params || {};
  const hasNavigatedRef = useRef(false);

  // Live fare state
  const [liveFare, setLiveFare] = useState(job?.estimatedPrice || 0);
  const [distance, setDistance] = useState(job?.distanceKm || 0);
  const [duration, setDuration] = useState(job?.durationMin || 0);
  const [waitingTime, setWaitingTime] = useState(0);

  // Driver location
  const [driverLocation, setDriverLocation] = useState<{latitude: number; longitude: number} | null>(null);

  // Extract driver info
  const driverFirstName = driver?.firstName || driver?.name?.split(' ')[0] || 'Driver';
  const driverLastName = driver?.lastName || driver?.name?.split(' ').slice(1).join(' ') || '';
  const driverName = driver?.name || `${driverFirstName} ${driverLastName}`.trim();
  const driverRating = driver?.rating?.average || driver?.rating || 0;
  const driverPhone = driver?.phone || '';

  // Vehicle info
  const vehicleDisplay = vehicle
    ? `${vehicle.make || ''} ${vehicle.model || ''}`.trim()
    : driver?.vehicle || '';
  const vehiclePlate = vehicle?.plateNumber || vehicle?.plate || '';

  // Job info
  const jobId = job?.jobId || job?.id || '';
  const pickupAddress = job?.pickupAddress || job?.pickup || '';
  const dropoffAddress = job?.dropoffAddress || job?.dropoff || '';

  // Listen for socket events
  useEffect(() => {
    // Meter telemetry updates (live fare).
    // Backend emits shape: { telemetry: { currentFare, distanceMeters, elapsedSeconds, waitingSeconds, speedKmh }, location, ... }
    // We unwrap + convert units (m→km, s→min) for display. Also accept flat shapes
    // for defensive parsing of any other emitters.
    const handleMeterTelemetry = (raw: any) => {
      const t = raw?.telemetry || raw || {};
      const fare = t.currentFare ?? t.fare ?? t.totalFare;
      if (fare !== undefined) setLiveFare(Number(fare));
      const distM = t.distanceMeters;
      if (distM !== undefined) setDistance(Number(distM) / 1000);
      else if (t.distanceKm !== undefined) setDistance(Number(t.distanceKm));
      else if (t.distance !== undefined) setDistance(Number(t.distance));
      const durS = t.elapsedSeconds;
      if (durS !== undefined) setDuration(Number(durS) / 60);
      else if (t.durationMin !== undefined) setDuration(Number(t.durationMin));
      else if (t.duration !== undefined) setDuration(Number(t.duration));
      const waitS = t.waitingSeconds;
      if (waitS !== undefined) setWaitingTime(Number(waitS) / 60);
      else if (t.waitingMin !== undefined) setWaitingTime(Number(t.waitingMin));
      else if (t.waitingTime !== undefined) setWaitingTime(Number(t.waitingTime));
    };

    // Job status updates
    const handleJobDataUpdated = (data: any) => {
      if (hasNavigatedRef.current) return;

      const newStatus = data?.status;
      if (newStatus === 'COMPLETED' || newStatus === 'FINISHED') {
        hasNavigatedRef.current = true;
        navigation.navigate('RideCompleted', {
          job: {...job, ...data, status: newStatus},
          driver,
          payment: data?.payment || null,
        });
      }
    };

    // Driver location updates
    const handleDriverLocation = (data: any) => {
      if (data?.latitude && data?.longitude) {
        setDriverLocation({
          latitude: data.latitude,
          longitude: data.longitude,
        });
      }
    };

    // Register via the socketService wrapper ONLY. The service re-emits every
    // raw socket event through notifyListeners() (see socketService.js
    // setupRideEventHandlers), so registering on the raw socket too would
    // cause each meter tick to fire twice and double the displayed fare.
    const unsubMeter = socketService.on('meter:telemetry:update', handleMeterTelemetry);
    const unsubDataUpdated = socketService.on('job:data:updated', handleJobDataUpdated);
    const unsubLocation = socketService.on('driver:location:update', handleDriverLocation);

    return () => {
      unsubMeter();
      unsubDataUpdated();
      unsubLocation();
    };
  }, [navigation, job, driver]);

  const handleCall = () => {
    if (driverPhone) {
      Linking.openURL(`tel:${driverPhone}`);
    } else {
      Alert.alert('Phone Unavailable', 'Driver phone number is not available.');
    }
  };

  const handleMessage = () => {
    navigation.navigate('DriverChat', {
      jobId,
      driver: {
        id: driver?.id,
        name: driverName,
        firstName: driverFirstName,
        lastName: driverLastName,
      },
    });
  };

  const handleSafety = () => {
    navigation.navigate('SafetyScreen', {job, driver});
  };

  return (
    <Screen>
      {/* Top status bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <Icon name="directions-car" size={20} color={Colors.dark.primary} />
          <Text style={styles.topBarText}>On the way to destination</Text>
          {duration > 0 && (
            <View style={styles.timeBadge}>
              <Text style={styles.timeText}>{Math.round(duration)} MIN LEFT</Text>
            </View>
          )}
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Map placeholder */}
        <View style={styles.mapPlaceholder}>
          <View style={styles.routeLine}>
            <View style={styles.pickupDot} />
            <View style={styles.routeDash} />
            <View style={styles.carIcon}>
              <Icon name="local-taxi" size={20} color={Colors.dark.primary} />
            </View>
            <View style={styles.routeDash} />
            <View style={styles.dropoffDot} />
          </View>
          <View style={styles.mapLabels}>
            <Text style={styles.mapLabelLeft} numberOfLines={1}>{pickupAddress.split(',')[0]}</Text>
            <Text style={styles.mapLabelRight} numberOfLines={1}>{dropoffAddress.split(',')[0]}</Text>
          </View>
        </View>

        {/* Route info */}
        <View style={styles.routeInfo}>
          <View style={styles.routePoint}>
            <View style={[styles.routeIcon, {backgroundColor: Colors.dark.success}]}>
              <Icon name="trip-origin" size={14} color="#FFF" />
            </View>
            <View style={styles.routeTextWrap}>
              <Text style={styles.routeLabel}>PICKUP</Text>
              <Text style={styles.routeAddress}>{pickupAddress}</Text>
            </View>
          </View>
          <View style={styles.routeConnector} />
          <View style={styles.routePoint}>
            <View style={[styles.routeIcon, {backgroundColor: Colors.dark.error}]}>
              <Icon name="place" size={14} color="#FFF" />
            </View>
            <View style={styles.routeTextWrap}>
              <Text style={styles.routeLabel}>DESTINATION</Text>
              <Text style={styles.routeAddress}>{dropoffAddress}</Text>
            </View>
          </View>
        </View>

        {/* Driver info card */}
        <Card style={styles.driverCard}>
          <View style={styles.driverRow}>
            <Avatar name={driverName} size={52} />
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{driverName}</Text>
              <View style={styles.driverMeta}>
                <Icon name="star" size={16} color={Colors.dark.warning} />
                <Text style={styles.driverRating}>
                  {driverRating > 0 ? Number(driverRating).toFixed(1) : 'New'}
                </Text>
                {vehicleDisplay ? (
                  <>
                    <Text style={styles.driverDivider}>|</Text>
                    <Text style={styles.driverVehicle}>{vehicleDisplay}</Text>
                  </>
                ) : null}
              </View>
              {vehiclePlate ? <Badge label={vehiclePlate} variant="info" /> : null}
            </View>
          </View>
        </Card>

        {/* Live fare */}
        <Card style={styles.fareCard}>
          <View style={styles.fareLiveRow}>
            <View style={styles.farePulse} />
            <Text style={styles.fareLiveLabel}>LIVE FARE</Text>
          </View>
          <Text style={styles.fareAmount}>
            ${Number(liveFare).toFixed(2)}
          </Text>
          <Divider spacing={Spacing.md} />
          <View style={styles.fareBreakdown}>
            <View style={styles.fareItem}>
              <Icon name="straighten" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareItemLabel}>Distance</Text>
              <Text style={styles.fareItemValue}>
                {Number(distance).toFixed(1)} km
              </Text>
            </View>
            <View style={styles.fareItemDivider} />
            <View style={styles.fareItem}>
              <Icon name="schedule" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareItemLabel}>Time</Text>
              <Text style={styles.fareItemValue}>
                {Math.round(duration)} min
              </Text>
            </View>
            <View style={styles.fareItemDivider} />
            <View style={styles.fareItem}>
              <Icon name="hourglass-empty" size={18} color={Colors.dark.textMuted} />
              <Text style={styles.fareItemLabel}>Waiting</Text>
              <Text style={styles.fareItemValue}>
                {Math.round(waitingTime)} min
              </Text>
            </View>
          </View>
        </Card>
      </ScrollView>

      {/* Bottom actions */}
      <View style={styles.bottomActions}>
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleCall}>
            <Icon name="phone" size={22} color={Colors.dark.primary} />
            <Text style={styles.actionBtnText}>Call {driverFirstName}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={handleMessage}>
            <Icon name="chat" size={22} color={Colors.dark.primary} />
            <Text style={styles.actionBtnText}>Message</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.safetyBtn]}
            onPress={handleSafety}>
            <Icon name="shield" size={22} color={Colors.dark.error} />
            <Text style={[styles.actionBtnText, {color: Colors.dark.error}]}>Safety</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  topBar: {
    backgroundColor: Colors.dark.surface,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.border,
  },
  topBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarText: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    marginLeft: Spacing.sm,
  },
  timeBadge: {
    backgroundColor: 'rgba(59,130,246,0.15)',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginLeft: Spacing.sm,
  },
  timeText: {
    ...Typography.labelSmall,
    color: Colors.dark.primary,
    fontWeight: '700',
  },
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  mapPlaceholder: {
    height: 180,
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
  pickupDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.dark.success,
  },
  dropoffDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.dark.error,
  },
  routeDash: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.dark.textMuted,
    marginHorizontal: Spacing.sm,
  },
  carIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(59,130,246,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: Spacing.sm,
  },
  mapLabelLeft: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    flex: 1,
  },
  mapLabelRight: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    flex: 1,
    textAlign: 'right',
  },
  routeInfo: {
    marginBottom: Spacing.lg,
    paddingLeft: Spacing.xs,
  },
  routePoint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  routeTextWrap: {marginLeft: Spacing.md, flex: 1},
  routeLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.5,
  },
  routeAddress: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    marginTop: 2,
  },
  routeConnector: {
    width: 2,
    height: 24,
    backgroundColor: Colors.dark.border,
    marginLeft: 13,
    marginVertical: Spacing.xs,
  },
  driverCard: {marginBottom: Spacing.lg},
  driverRow: {flexDirection: 'row', alignItems: 'center'},
  driverInfo: {marginLeft: Spacing.md, flex: 1},
  driverName: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
  },
  driverMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.xs,
  },
  driverRating: {
    ...Typography.labelMedium,
    color: Colors.dark.warning,
    marginLeft: 3,
  },
  driverDivider: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginHorizontal: Spacing.sm,
  },
  driverVehicle: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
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
