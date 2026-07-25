import React, {useEffect, useState, useRef} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Alert, Linking} from 'react-native';
import Toast from 'react-native-toast-message';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Avatar} from '../../components/ui/Avatar';
import {Badge} from '../../components/ui/Badge';
import {IconButton} from '../../components/ui/IconButton';
import {LiveTrackingMap} from '../../components/map/LiveTrackingMap';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import socketService from '../../services/socketService';
import apiClient from '../../services/apiClient';

export const DriverAssignedScreen = ({navigation, route}: any) => {
  const {job, driver, vehicle} = route.params || {};
  const [cancelling, setCancelling] = useState(false);
  const [driverLocation, setDriverLocation] = useState<{latitude: number; longitude: number} | null>(null);
  const hasNavigatedRef = useRef(false);

  // Extract driver info from params, supporting multiple data shapes
  const driverFirstName = driver?.firstName || driver?.name?.split(' ')[0] || 'Driver';
  const driverLastName = driver?.lastName || driver?.name?.split(' ').slice(1).join(' ') || '';
  const driverName = driver?.name || `${driverFirstName} ${driverLastName}`.trim();
  const driverRating = driver?.rating || 0;
  const driverPhone = driver?.phone || '';

  // Extract vehicle info - could come from vehicle param or driver object
  const vehicleMake = vehicle?.make || '';
  const vehicleModel = vehicle?.model || '';
  const vehicleColor = vehicle?.color || '';
  const vehiclePlate = vehicle?.plateNumber || vehicle?.plate || driver?.plate || '';
  const vehicleDescription = vehicle
    ? `${vehicleColor} ${vehicleMake} ${vehicleModel}`.trim()
    : driver?.vehicle || 'Vehicle details pending';

  // Extract job info
  const jobId = job?.jobId || job?.id || '';
  const pickupAddress = job?.pickupAddress || job?.pickup || '';
  const dropoffAddress = job?.dropoffAddress || job?.dropoff || '';
  const fare = job?.fare || job?.estimatedPrice || 0;

  // Pickup coords for the live map. Coerce to numbers since the socket event
  // (and some navigation paths) occasionally stringify lat/lng. Missing coords
  // → component renders driver-only / fallback region.
  const pickupLat = Number(job?.pickupLatitude ?? job?.pickup?.latitude);
  const pickupLng = Number(job?.pickupLongitude ?? job?.pickup?.longitude);
  const pickupCoords =
    Number.isFinite(pickupLat) && Number.isFinite(pickupLng)
      ? {latitude: pickupLat, longitude: pickupLng}
      : null;

  // Navigate to the right downstream screen based on the job's current status.
  // Extracted so both socket events AND the poll fallback below can call it
  // without duplicating the mapping logic.
  const advanceForStatus = (status: string, extra?: any) => {
    if (hasNavigatedRef.current) return false;
    const s = (status || '').toUpperCase();

    if (s === 'ARRIVED') {
      hasNavigatedRef.current = true;
      navigation.navigate('DriverArrived', {
        job: {...job, ...(extra || {}), status: 'ARRIVED'},
        driver: extra?.driver || driver,
        vehicle: extra?.vehicle || vehicle,
      });
      return true;
    }

    // Driver tapped "Start Trip" — ride is active. Previously this screen only
    // listened for ARRIVED, so the passenger stayed on the "on the way" view
    // while the meter was already running on the driver side.
    if (s === 'IN_PROGRESS' || s === 'STARTED' || s === 'ACTIVE' || s === 'ON_TRIP') {
      hasNavigatedRef.current = true;
      navigation.navigate('RideInProgress', {
        job: {...job, ...(extra || {}), status: s},
        driver: extra?.driver || driver,
      });
      return true;
    }

    // Driver / dispatcher cancelled after accept.
    if (s === 'CANCELLED' || s === 'CANCELED') {
      hasNavigatedRef.current = true;
      Toast.show({type: 'info', text1: 'Ride cancelled'});
      navigation.goBack();
      return true;
    }

    // Ride completed without a distinct IN_PROGRESS tick (rare — e.g. force-
    // complete from dispatch). Still move the passenger forward.
    if (s === 'COMPLETED' || s === 'FINISHED') {
      hasNavigatedRef.current = true;
      navigation.navigate('RideCompleted', {
        job: {...job, ...(extra || {}), status: s},
        payment: extra?.payment || null,
      });
      return true;
    }

    return false;
  };

  // Listen for socket events
  useEffect(() => {
    const socket = (socketService as any).socket;

    // Handler for driver location updates
    const handleLocationUpdate = (data: any) => {
      if (data.latitude && data.longitude) {
        setDriverLocation({
          latitude: data.latitude,
          longitude: data.longitude,
        });
      }
    };

    // Handler for job data updates (status changes)
    const handleJobDataUpdated = (data: any) => {
      advanceForStatus(data?.status, data);
    };

    // Same event fires under several names depending on which emit path ran.
    const handleGenericJobEvent = (data: any) => {
      advanceForStatus(data?.status, data);
    };

    // Register via socketService.on (for notifyListeners path)
    const unsubLocation = socketService.on('driver:location:update', handleLocationUpdate);
    const unsubDataUpdated = socketService.on('job:data:updated', handleJobDataUpdated);
    const unsubProgress = socketService.on('job:progress:updated', handleGenericJobEvent);
    const unsubArrived = socketService.on('driver:arrived', (data: any) =>
      advanceForStatus('ARRIVED', data),
    );

    // Also register directly on raw socket for reliability
    if (socket) {
      socket.on('driver:location:update', handleLocationUpdate);
      socket.on('job:data:updated', handleJobDataUpdated);
      socket.on('job:progress:updated', handleGenericJobEvent);
    }

    // ─── Poll fallback ───────────────────────────────────────────────
    // Same rationale as SearchingDriverScreen: a lost socket event must
    // not leave the passenger stranded. Every 5s, GET the ride and advance
    // if the server reports a downstream status.
    let cancelled = false;
    const pollStatus = async () => {
      if (cancelled || hasNavigatedRef.current || !jobId) return;
      try {
        // silent:true → see apiClient.js; prevents RN LogBox from flashing
        // every time a poll hits a transient 404/5xx on prod. Custom flag
        // cast through `any` so TS doesn't complain about AxiosRequestConfig.
        const resp = await apiClient.get(`/api/passenger/rides/${jobId}`, {silent: true} as any);
        const ride = resp.data?.data || resp.data?.ride || resp.data;
        const status = (ride?.status || ride?.job?.status || '').toUpperCase();
        advanceForStatus(status, ride);
      } catch (_err) {
        /* transient network error — next tick will retry */
      }
    };
    const pollInterval = setInterval(pollStatus, 5000);
    pollStatus();

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      unsubLocation();
      unsubDataUpdated();
      unsubProgress();
      unsubArrived();
      if (socket) {
        socket.off('driver:location:update', handleLocationUpdate);
        socket.off('job:data:updated', handleJobDataUpdated);
        socket.off('job:progress:updated', handleGenericJobEvent);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, job, driver, vehicle, jobId]);

  const handleCall = () => {
    if (driverPhone) {
      Linking.openURL(`tel:${driverPhone}`);
    } else {
      Toast.show({type: 'info', text1: 'Phone unavailable', text2: 'Driver phone number is not available.'});
    }
  };

  const handleMessage = () => {
    navigation.navigate('DriverChat', {
      jobId: jobId,
      driver: {
        id: driver?.id,
        name: driverName,
        firstName: driverFirstName,
        lastName: driverLastName,
      },
    });
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Ride',
      'Are you sure you want to cancel this ride?',
      [
        {text: 'No', style: 'cancel'},
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              setCancelling(true);
              if (jobId) {
                await apiClient.post(`/api/passenger/rides/${jobId}/cancel`);
              }
              navigation.goBack();
            } catch (error: any) {
              console.error('Cancel error:', error);
              const message =
                error?.response?.data?.message ||
                error?.message ||
                'Failed to cancel ride';
              Toast.show({type: 'error', text1: 'Cancel failed', text2: message});
              setCancelling(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Header
        title="A&B TAXI"
        onBack={() => navigation.goBack()}
        rightAction={<Badge label="3 min" variant="info" />}
      />

      {/* Status text */}
      <View style={styles.statusBar}>
        <Icon name="directions-car" size={18} color={Colors.dark.primary} />
        <Text style={styles.statusText}>Your driver is on the way</Text>
      </View>

      {/* Live tracking map — driver marker animates as socket pushes fixes,
          pickup marker stays fixed. Bottom sheet sits below the map in the
          column flex flow (not overlaid), so no extra mapPadding needed. */}
      <LiveTrackingMap
        pickup={pickupCoords}
        driver={driverLocation}
        style={{flex: 1}}
      />

      {/* Driver card */}
      <View style={styles.bottomSheet}>
        <Card style={styles.driverCard}>
          {/* Driver info */}
          <View style={styles.driverRow}>
            <Avatar name={driverName} size={52} />
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{driverName}</Text>
              <View style={styles.ratingRow}>
                <Icon name="star" size={14} color={Colors.dark.warning} />
                <Text style={styles.ratingText}>{driverRating > 0 ? driverRating.toFixed(1) : 'New'}</Text>
              </View>
            </View>
            <View style={styles.fareContainer}>
              <Text style={styles.fareLabel}>Est. Fare</Text>
              <Text style={styles.fareValue}>
                {fare > 0 ? `$${Number(fare).toFixed(2)}` : '$--'}
              </Text>
            </View>
          </View>

          {/* Vehicle info */}
          <View style={styles.vehicleRow}>
            <Icon name="directions-car" size={18} color={Colors.dark.textSecondary} />
            <Text style={styles.vehicleText}>{vehicleDescription}</Text>
            {vehiclePlate ? (
              <View style={styles.plateTag}>
                <Text style={styles.plateText}>{vehiclePlate}</Text>
              </View>
            ) : null}
          </View>

          {/* Addresses */}
          <View style={styles.addressSection}>
            <View style={styles.addressRow}>
              <View style={[styles.addressDot, {backgroundColor: Colors.dark.success}]} />
              <Text style={styles.addressText} numberOfLines={1}>
                {pickupAddress}
              </Text>
            </View>
            <View style={styles.addressRow}>
              <View style={[styles.addressDot, {backgroundColor: Colors.dark.error}]} />
              <Text style={styles.addressText} numberOfLines={1}>
                {dropoffAddress}
              </Text>
            </View>
          </View>

          {/* Action buttons */}
          <View style={styles.actionsRow}>
            <View style={styles.actionItem}>
              <IconButton
                name="phone"
                onPress={handleCall}
                size={22}
                color={Colors.dark.success}
                bgColor={Colors.dark.surfaceElevated}
              />
              <Text style={styles.actionLabel}>Call</Text>
            </View>
            <View style={styles.actionItem}>
              <IconButton
                name="chat"
                onPress={handleMessage}
                size={22}
                color={Colors.dark.primary}
                bgColor={Colors.dark.surfaceElevated}
              />
              <Text style={styles.actionLabel}>Message</Text>
            </View>
            <View style={styles.actionItem}>
              <IconButton
                name="cancel"
                onPress={handleCancel}
                size={22}
                color={Colors.dark.error}
                bgColor={Colors.dark.surfaceElevated}
              />
              <Text style={styles.actionLabel}>Cancel</Text>
            </View>
          </View>
        </Card>

        {/* Cancel trip link */}
        <TouchableOpacity
          style={styles.cancelLink}
          onPress={handleCancel}
          disabled={cancelling}>
          <Text style={styles.cancelLinkText}>
            {cancelling ? 'CANCELLING...' : 'CANCEL TRIP'}
          </Text>
        </TouchableOpacity>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.surface,
  },
  statusText: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    marginLeft: Spacing.sm,
  },
  bottomSheet: {
    backgroundColor: Colors.dark.background,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  driverCard: {
    marginBottom: Spacing.sm,
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  driverInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  driverName: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  ratingText: {
    ...Typography.bodySmall,
    color: Colors.dark.warning,
    marginLeft: 4,
  },
  fareContainer: {
    alignItems: 'flex-end',
  },
  fareLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
  },
  fareValue: {
    ...Typography.titleMedium,
    color: Colors.dark.primary,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  vehicleText: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    marginLeft: Spacing.sm,
    flex: 1,
  },
  plateTag: {
    backgroundColor: Colors.dark.background,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  plateText: {
    ...Typography.labelMedium,
    color: Colors.dark.text,
    letterSpacing: 1,
  },
  addressSection: {
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: Spacing.md,
  },
  addressText: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
  },
  actionItem: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  actionLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
  },
  cancelLink: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  cancelLinkText: {
    ...Typography.labelMedium,
    color: Colors.dark.error,
    letterSpacing: 1,
  },
});
