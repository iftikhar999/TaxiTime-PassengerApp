import React, {useState, useEffect, useRef} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Alert, Linking} from 'react-native';
import Toast from 'react-native-toast-message';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Avatar} from '../../components/ui/Avatar';
import {Badge} from '../../components/ui/Badge';
import {IconButton} from '../../components/ui/IconButton';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import socketService from '../../services/socketService';

export const DriverArrivedScreen = ({navigation, route}: any) => {
  const {job, driver, vehicle} = route.params || {};
  const hasNavigatedRef = useRef(false);

  // Waiting timer countdown from 5:00
  const [waitSeconds, setWaitSeconds] = useState(300);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Extract driver info
  const driverFirstName = driver?.firstName || driver?.name?.split(' ')[0] || 'Driver';
  const driverLastName = driver?.lastName || driver?.name?.split(' ').slice(1).join(' ') || '';
  const driverName = driver?.name || `${driverFirstName} ${driverLastName}`.trim();
  const driverRating = driver?.rating?.average || driver?.rating || 0;
  const driverPhone = driver?.phone || '';

  // Extract vehicle info
  const vehicleMake = vehicle?.make || '';
  const vehicleModel = vehicle?.model || '';
  const vehicleColor = vehicle?.color || '';
  const vehiclePlate = vehicle?.plateNumber || vehicle?.plate || '';
  const vehicleDescription = vehicle
    ? `${vehicleColor} ${vehicleMake} ${vehicleModel}`.trim().toUpperCase()
    : 'Vehicle details pending';

  // Extract job info
  const jobId = job?.jobId || job?.id || '';
  const pickupAddress = job?.pickupAddress || job?.pickup || '';
  const fare = job?.fare || job?.estimatedPrice || 0;

  // Countdown timer
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setWaitSeconds(prev => {
        if (prev <= 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Listen for socket events — navigate when ride starts
  useEffect(() => {
    const socket = (socketService as any).socket;

    const handleJobDataUpdated = (data: any) => {
      if (hasNavigatedRef.current) return;

      const newStatus = data?.status;
      if (newStatus === 'STARTED' || newStatus === 'IN_PROGRESS' || newStatus === 'ACTIVE') {
        hasNavigatedRef.current = true;
        navigation.navigate('RideInProgress', {
          job: {...job, status: newStatus},
          driver,
          vehicle,
        });
      }
    };

    // Register via socketService.on (notifyListeners path)
    const unsubDataUpdated = socketService.on('job:data:updated', handleJobDataUpdated);

    // Also register directly on raw socket for reliability
    if (socket) {
      socket.on('job:data:updated', handleJobDataUpdated);
    }

    return () => {
      unsubDataUpdated();
      if (socket) {
        socket.off('job:data:updated', handleJobDataUpdated);
      }
    };
  }, [navigation, job, driver, vehicle]);

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleCall = () => {
    if (driverPhone) {
      Linking.openURL(`tel:${driverPhone}`);
    } else {
      Toast.show({type: 'info', text1: 'Phone unavailable', text2: 'Driver phone number is not available.'});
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

  const handleCancel = () => {
    navigation.goBack();
  };

  return (
    <Screen>
      <Header
        title="Your driver has arrived!"
        onBack={() => navigation.goBack()}
        rightAction={<Badge label="LIVE NOW" variant="error" />}
      />

      {/* Meeting instructions */}
      <View style={styles.meetingBar}>
        <Icon name="place" size={18} color={Colors.dark.success} />
        <Text style={styles.meetingText} numberOfLines={2}>
          Meet at {pickupAddress}
        </Text>
      </View>

      {/* Map placeholder */}
      <View style={styles.mapPlaceholder}>
        <View style={styles.mapGrid}>
          {Array.from({length: 6}).map((_, i) => (
            <View key={`h${i}`} style={[styles.gridLineH, {top: `${(i + 1) * 16}%`}]} />
          ))}
          {Array.from({length: 5}).map((_, i) => (
            <View key={`v${i}`} style={[styles.gridLineV, {left: `${(i + 1) * 20}%`}]} />
          ))}
        </View>
        {/* Driver pin */}
        <View style={styles.arrivedPin}>
          <Icon name="local-taxi" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.arrivedLabel}>
          <Text style={styles.arrivedLabelText}>ARRIVED</Text>
        </View>
      </View>

      {/* Driver info card */}
      <View style={styles.bottomSheet}>
        <Card style={styles.driverCard}>
          {/* Driver identity */}
          <View style={styles.driverRow}>
            <Avatar name={driverName} size={56} />
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{driverName}</Text>
              <View style={styles.ratingRow}>
                <Icon name="star" size={14} color={Colors.dark.warning} />
                <Text style={styles.ratingText}>
                  {driverRating > 0 ? Number(driverRating).toFixed(2) : 'New'}
                </Text>
              </View>
            </View>
          </View>

          {/* Vehicle info */}
          <View style={styles.vehicleRow}>
            <View style={styles.vehicleMain}>
              <Icon name="directions-car" size={18} color={Colors.dark.textSecondary} />
              <Text style={styles.vehicleText}>{vehicleDescription}</Text>
            </View>
            {vehiclePlate ? (
              <View style={styles.plateTag}>
                <Text style={styles.plateText}>{vehiclePlate}</Text>
              </View>
            ) : null}
          </View>

          {/* Waiting timer */}
          <View style={styles.timerRow}>
            <Icon name="timer" size={18} color={Colors.dark.warning} />
            <Text style={styles.timerLabel}>WAITING</Text>
            <Text style={styles.timerValue}>{formatTime(waitSeconds)}</Text>
          </View>

          <Divider spacing={Spacing.md} />

          {/* Action buttons */}
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionItem} activeOpacity={0.7} onPress={handleCall}>
              <View style={[styles.actionCircle, {backgroundColor: 'rgba(34, 197, 94, 0.15)'}]}>
                <Icon name="phone" size={22} color={Colors.dark.success} />
              </View>
              <Text style={styles.actionLabel}>CALL</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionItem}
              activeOpacity={0.7}
              onPress={handleMessage}>
              <View style={[styles.actionCircle, {backgroundColor: 'rgba(59, 130, 246, 0.15)'}]}>
                <Icon name="chat" size={22} color={Colors.dark.primary} />
              </View>
              <Text style={styles.actionLabel}>MESSAGE</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionItem}
              activeOpacity={0.7}
              onPress={handleCancel}>
              <View style={[styles.actionCircle, {backgroundColor: 'rgba(239, 68, 68, 0.15)'}]}>
                <Icon name="cancel" size={22} color={Colors.dark.error} />
              </View>
              <Text style={styles.actionLabel}>CANCEL</Text>
            </TouchableOpacity>
          </View>

          <Divider spacing={Spacing.md} />

          {/* Estimated fare */}
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Estimated fare</Text>
            <Text style={styles.fareValue}>
              {fare > 0 ? `~$${Number(fare).toFixed(2)}` : '$--'}
            </Text>
          </View>
        </Card>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  meetingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.dark.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.border,
  },
  meetingText: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    marginLeft: Spacing.sm,
    flex: 1,
  },
  mapPlaceholder: {
    flex: 1,
    backgroundColor: '#0A1020',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 160,
  },
  mapGrid: {
    ...StyleSheet.absoluteFillObject,
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(51, 65, 85, 0.25)',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(51, 65, 85, 0.25)',
  },
  arrivedPin: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.dark.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrivedLabel: {
    backgroundColor: Colors.dark.success,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    marginTop: Spacing.sm,
  },
  arrivedLabelText: {
    ...Typography.labelSmall,
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  bottomSheet: {
    backgroundColor: Colors.dark.background,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
    padding: Spacing.lg,
  },
  driverCard: {
    marginBottom: 0,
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
    ...Typography.labelMedium,
    color: Colors.dark.warning,
    marginLeft: 4,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  vehicleMain: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  vehicleText: {
    ...Typography.labelSmall,
    color: Colors.dark.text,
    marginLeft: Spacing.sm,
    letterSpacing: 0.5,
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
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(234, 179, 8, 0.1)',
    borderRadius: BorderRadius.sm,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.xs,
  },
  timerLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.warning,
    marginLeft: Spacing.sm,
    letterSpacing: 1,
  },
  timerValue: {
    ...Typography.titleMedium,
    color: Colors.dark.warning,
    marginLeft: Spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  actionItem: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  actionCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
    letterSpacing: 0.5,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fareLabel: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
  },
  fareValue: {
    ...Typography.titleMedium,
    color: Colors.dark.primary,
  },
});
