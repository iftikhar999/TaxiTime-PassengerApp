import React, {useEffect, useRef, useState, useCallback} from 'react';
import {View, Text, StyleSheet, Animated, Easing, Alert} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import socketService from '../../services/socketService';
import apiClient from '../../services/apiClient';
import {useAuthStore} from '../../store/authStore';

const DRIVER_SEARCH_TIMEOUT = 60000; // 60 seconds

// Merchant-side state machine (delivery_orders.merchantStatus). Exported
// at module scope so PrepSteps below can reference it without a TDZ
// issue (TS doesn't hoist type aliases). The reject paths use either
// REJECTED or the more specific CANCELLED_BY_MERCHANT depending on the
// reason; the UI treats them identically.
type FoodMerchantStatus =
  | 'CREATED' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'PICKED' | 'DELIVERED'
  | 'REJECTED' | 'CANCELLED_BY_MERCHANT';
const isRejectedStatus = (s: FoodMerchantStatus | null) =>
  s === 'REJECTED' || s === 'CANCELLED_BY_MERCHANT';

export const SearchingDriverScreen = ({navigation, route}: any) => {
  const {jobId, job} = route.params || {};
  const user = useAuthStore(state => state.user);
  const [timedOut, setTimedOut] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasNavigated = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Pulsing animation
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(0.6)).current;

  // Food order tracking — polled from /api/passenger/food-orders/by-job/:jobId.
  // Set only when the job was created from the food checkout flow; otherwise
  // null and the prep-status strip stays hidden so taxi rides look unchanged.
  type FoodSnap = {
    merchant: { name: string; logo?: string | null; avgPrepTimeMinutes?: number | null };
    merchantStatus: 'CREATED' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'PICKED' | 'DELIVERED' | 'REJECTED' | null;
    itemCount: number;
  } | null;
  const [foodSnap, setFoodSnap] = useState<FoodSnap>(null);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const stop = () => { if (intervalId) { clearInterval(intervalId); intervalId = null; } };
    const poll = async () => {
      try {
        const res = await apiClient.get(`/api/passenger/food-orders/by-job/${jobId}`);
        if (cancelled) return;
        const order = res.data?.data?.deliveryOrder;
        if (!order) return; // taxi/courier — leave foodSnap null
        const items = Array.isArray(order.itemsStructured) ? order.itemsStructured : [];
        setFoodSnap({
          merchant: {
            name: order.merchants?.name || 'Restaurant',
            logo: order.merchants?.logo || null,
            avgPrepTimeMinutes: order.merchants?.avgPrepTimeMinutes ?? null,
          },
          merchantStatus: order.merchantStatus || 'CREATED',
          itemCount: items.reduce((s: number, it: any) => s + Number(it.qty || 1), 0) || items.length,
        });
        // Stop polling once the order has reached a terminal state — no
        // point hammering the endpoint after delivery / rejection.
        if (
          order.merchantStatus === 'DELIVERED' ||
          order.merchantStatus === 'REJECTED' ||
          order.merchantStatus === 'CANCELLED_BY_MERCHANT'
        ) {
          stop();
        }
      } catch (err: any) {
        // Stop polling on auth failure so we don't loop forever after
        // session expiry. Anything else (network blip, 5xx) we silently
        // retry on the next tick.
        const status = err?.response?.status;
        if (status === 401 || status === 403 || status === 404) {
          stop();
        }
      }
    };
    poll();
    intervalId = setInterval(poll, 5000);
    return () => { cancelled = true; stop(); };
  }, [jobId]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.6,
            duration: 1500,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1500,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacityAnim, {
            toValue: 0.1,
            duration: 1500,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(opacityAnim, {
            toValue: 0.6,
            duration: 1500,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );
    pulse.start();

    return () => pulse.stop();
  }, [pulseAnim, opacityAnim]);

  // Connect to socket and listen for events
  useEffect(() => {
    let cancelled = false;
    const setupSocket = async () => {
      try {
        // Ensure the socket is connected BEFORE registering listeners. If
        // connect() never resolves we must not silently drop job:accepted
        // events — surface a "reconnecting…" state instead.
        if (!socketService.isConnected()) {
          setReconnecting(true);
          try {
            await socketService.connect();
          } catch (connectError) {
            console.error('Socket connect failed in SearchingDriver:', connectError);
            if (!cancelled) {
              setReconnecting(true);
            }
            // Bail out — without a socket we cannot receive job:accepted.
            // The user will see the Reconnecting UI and can cancel.
            return;
          }
        }
        if (cancelled) return;
        setReconnecting(false);

        const socket = (socketService as any).socket;
        if (!socket?.connected) {
          setReconnecting(true);
          return;
        }

        // Authenticate with user info
        if (user?.id) {
          try {
            await socketService.emit('authenticate', {
              userId: user.id,
            });
          } catch (e) {
            console.log('Socket authenticate emit:', e);
          }
        }

        // Join the job tracking room
        if (jobId) {
          try {
            await socketService.emit('trackJob', {jobId});
          } catch (e) {
            console.log('Socket trackJob emit:', e);
          }
        }

        // Handler for job accepted
        const handleJobAccepted = (data: any) => {
          if (hasNavigated.current) return;
          hasNavigated.current = true;

          if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
          }

          navigation.navigate('DriverAssigned', {
            job: {
              id: data.jobId || jobId,
              jobId: data.jobId || jobId,
              pickup: job?.pickup || data.pickupAddress,
              dropoff: job?.dropoff || data.dropoffAddress,
              pickupAddress: data.pickupAddress || job?.pickup,
              dropoffAddress: data.dropoffAddress || job?.dropoff,
              // Forward coords so DriverAssigned can render the live tracking
              // map. Falls back to the booking's original job payload when the
              // socket event doesn't echo them back.
              pickupLatitude: data.pickupLatitude ?? job?.pickupLatitude,
              pickupLongitude: data.pickupLongitude ?? job?.pickupLongitude,
              dropoffLatitude: data.dropoffLatitude ?? job?.dropoffLatitude,
              dropoffLongitude: data.dropoffLongitude ?? job?.dropoffLongitude,
              fare: job?.fare || data.estimatedPrice || 0,
              vehicleType: job?.vehicleType || data.vehicleType,
              status: 'ASSIGNED',
            },
            driver: data.driver || {
              id: data.driverId,
              name: data.driverName || 'Driver',
              firstName: data.driverFirstName,
              lastName: data.driverLastName,
              rating: data.driverRating || 0,
              phone: data.driverPhone || '',
            },
            vehicle: data.vehicle || null,
          });
        };

        // Handler for job cancelled
        const handleJobCancelled = (_data: any) => {
          if (hasNavigated.current) return;

          if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
          }

          Alert.alert(
            'Ride Cancelled',
            'No drivers are available at the moment. Please try again later.',
            [{text: 'OK', onPress: () => navigation.goBack()}],
          );
        };

        // Handler for job data updated (driver assigned via dispatch)
        const handleJobDataUpdated = (data: any) => {
          if (hasNavigated.current) return;

          // If the status indicates a driver was assigned, navigate
          if (data.status === 'ASSIGNED' || data.status === 'ON_THE_WAY' || data.status === 'ACCEPTED') {
            hasNavigated.current = true;

            if (timeoutRef.current) {
              clearTimeout(timeoutRef.current);
            }

            navigation.navigate('DriverAssigned', {
              job: {
                id: data.jobId || data.id || jobId,
                jobId: data.jobId || jobId,
                pickup: job?.pickup || data.pickupAddress,
                dropoff: job?.dropoff || data.dropoffAddress,
                pickupAddress: data.pickupAddress || job?.pickup,
                dropoffAddress: data.dropoffAddress || job?.dropoff,
                pickupLatitude: data.pickupLatitude ?? job?.pickupLatitude,
                pickupLongitude: data.pickupLongitude ?? job?.pickupLongitude,
                dropoffLatitude: data.dropoffLatitude ?? job?.dropoffLatitude,
                dropoffLongitude: data.dropoffLongitude ?? job?.dropoffLongitude,
                fare: job?.fare || data.estimatedPrice || 0,
                vehicleType: job?.vehicleType || data.vehicleType,
                status: data.status,
              },
              driver: data.driver || {
                id: data.assignedDriverId,
                name: 'Driver',
                rating: 0,
                phone: '',
              },
              vehicle: data.vehicle || null,
            });
          }
        };

        // Register via the socketService wrapper only — it re-emits raw
        // socket events through notifyListeners(), so adding listeners on
        // the raw socket too would double-fire handlers.
        const unsubAccepted = socketService.on('job:accepted', handleJobAccepted);
        const unsubCancelled = socketService.on('job:cancelled', handleJobCancelled);
        const unsubDataUpdated = socketService.on('job:data:updated', handleJobDataUpdated);

        // Update reconnecting UI if the underlying socket flaps. On reconnect
        // re-emit trackJob so dispatch re-associates us with the job room.
        const handleDisconnect = () => {
          if (!cancelled && !hasNavigated.current) setReconnecting(true);
        };
        const handleReconnect = () => {
          if (cancelled || hasNavigated.current) return;
          setReconnecting(false);
          if (jobId) {
            socketService.emit('trackJob', {jobId}).catch(() => {});
          }
        };
        socket.on?.('disconnect', handleDisconnect);
        socket.on?.('connect', handleReconnect);

        // Store cleanup references
        cleanupRef.current = () => {
          unsubAccepted();
          unsubCancelled();
          unsubDataUpdated();
          socket.off?.('disconnect', handleDisconnect);
          socket.off?.('connect', handleReconnect);
        };
      } catch (error) {
        console.error('Socket setup error in SearchingDriver:', error);
      }
    };

    setupSocket();

    // ─── Poll fallback ─────────────────────────────────────────────────
    // Socket should deliver `job:accepted` within a second of the driver
    // tapping Accept. But if the socket disconnected, the room wasn't joined
    // in time, or an emit was dropped, the passenger gets stuck here while
    // the driver is already on their way. Poll the ride status every 4s as
    // a safety net. Cheap + robust; idempotent with the socket path.
    const pollStatus = async () => {
      if (cancelled || hasNavigated.current || !jobId) return;
      try {
        // silent:true → apiClient interceptor skips console.error so RN's
        // LogBox doesn't flash a yellow banner every 4s on transient 404/5xx.
        // Cast to any because `silent` is a custom flag (see apiClient.js) not
        // in axios' public config type.
        const resp = await apiClient.get(`/api/passenger/rides/${jobId}`, {silent: true} as any);
        const ride = resp.data?.data || resp.data?.ride || resp.data;
        const status = (ride?.status || ride?.job?.status || '').toUpperCase();
        if (hasNavigated.current) return;

        if (['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(status)) {
          hasNavigated.current = true;
          if (timeoutRef.current) clearTimeout(timeoutRef.current);

          navigation.navigate('DriverAssigned', {
            job: {
              id: ride?.id || jobId,
              jobId: ride?.jobId || jobId,
              pickup: job?.pickup || ride?.pickupAddress,
              dropoff: job?.dropoff || ride?.dropoffAddress,
              pickupAddress: ride?.pickupAddress || job?.pickup,
              dropoffAddress: ride?.dropoffAddress || job?.dropoff,
              pickupLatitude: ride?.pickupLatitude ?? job?.pickupLatitude,
              pickupLongitude: ride?.pickupLongitude ?? job?.pickupLongitude,
              dropoffLatitude: ride?.dropoffLatitude ?? job?.dropoffLatitude,
              dropoffLongitude: ride?.dropoffLongitude ?? job?.dropoffLongitude,
              fare: job?.fare || ride?.estimatedPrice || 0,
              vehicleType: ride?.vehicleType || job?.vehicleType,
              status,
            },
            driver: ride?.driver || ride?.assignedDriver || {
              id: ride?.assignedDriverId,
              name: 'Driver',
              rating: 0,
              phone: '',
            },
            vehicle: ride?.vehicle || null,
          });
        } else if (status === 'CANCELLED' || status === 'CANCELED') {
          hasNavigated.current = true;
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          Alert.alert(
            'Ride Cancelled',
            'This ride was cancelled.',
            [{text: 'OK', onPress: () => navigation.goBack()}],
          );
        }
      } catch (_err) {
        // Network blip — we'll poll again in 4s; not worth surfacing.
      }
    };
    const pollIntervalRef = setInterval(pollStatus, 4000);
    // Also do an immediate check in case status advanced while we were
    // transitioning screens.
    pollStatus();

    // Timeout: if no driver found after 60 seconds
    timeoutRef.current = setTimeout(() => {
      if (!hasNavigated.current) {
        setTimedOut(true);
      }
    }, DRIVER_SEARCH_TIMEOUT);

    return () => {
      cancelled = true;
      clearInterval(pollIntervalRef);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (cleanupRef.current) {
        cleanupRef.current();
      }
    };
  }, [navigation, jobId, job, user]);

  const handleCancel = useCallback(async () => {
    try {
      setCancelling(true);
      if (jobId) {
        await apiClient.post(`/api/passenger/rides/${jobId}/cancel`);
      }
      navigation.goBack();
    } catch (error: any) {
      console.error('Cancel error:', error);
      // Navigate back even if cancel API fails
      navigation.goBack();
    }
  }, [jobId, navigation]);

  const handleRetry = useCallback(() => {
    setTimedOut(false);
    hasNavigated.current = false;

    // Re-emit trackJob
    if (jobId && socketService.isConnected()) {
      socketService.emit('trackJob', {jobId}).catch(() => {});
    }

    // Reset timeout
    timeoutRef.current = setTimeout(() => {
      if (!hasNavigated.current) {
        setTimedOut(true);
      }
    }, DRIVER_SEARCH_TIMEOUT);
  }, [jobId]);

  const fareDisplay = job?.fare ? `$${Number(job.fare).toFixed(2)}` : '$--';
  const vehicleDisplay = job?.vehicleType || 'Economy';
  const pickupDisplay = job?.pickup || job?.pickupAddress || '';

  return (
    <Screen>
      {/* Dark map-like background */}
      <View style={styles.mapBackground}>
        {/* Grid pattern to simulate map */}
        <View style={styles.gridOverlay}>
          {Array.from({length: 8}).map((_, i) => (
            <View key={`h${i}`} style={[styles.gridLineH, {top: `${(i + 1) * 12}%`}]} />
          ))}
          {Array.from({length: 6}).map((_, i) => (
            <View key={`v${i}`} style={[styles.gridLineV, {left: `${(i + 1) * 16}%`}]} />
          ))}
        </View>

        {/* Pulsing circle */}
        <View style={styles.pulseContainer}>
          <Animated.View
            style={[
              styles.pulseRing,
              {
                transform: [{scale: pulseAnim}],
                opacity: opacityAnim,
              },
            ]}
          />
          <View style={styles.pulseCenter}>
            <Icon name="local-taxi" size={28} color="#FFFFFF" />
          </View>
        </View>

        {/* Text */}
        <View style={styles.textContainer}>
          {timedOut ? (
            <>
              <Text style={styles.searchingText}>No drivers available</Text>
              <Text style={styles.waitText}>
                Try again or cancel the ride
              </Text>
            </>
          ) : reconnecting ? (
            <>
              <Text style={styles.searchingText}>Reconnecting…</Text>
              <Text style={styles.waitText}>
                We're restoring your live connection so we don't miss a driver match.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.searchingText}>Finding your driver...</Text>
              <Text style={styles.waitText}>
                Please wait — we're matching you with the nearest driver
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Bottom section */}
      <View style={styles.bottomSection}>
        {/* Food order status strip — only renders for FOOD orders.
            Walks the customer through the merchant-side state machine
            so they can see "Preparing" / "Ready" before a driver is
            even assigned. Updates every 5s. */}
        {foodSnap && isRejectedStatus(foodSnap.merchantStatus) ? (
          <Card style={[styles.foodCard, styles.foodCardRejected]}>
            <View style={styles.foodHeader}>
              <Icon name="error-outline" size={20} color="#EF4444" />
              <View style={{flex: 1}}>
                <Text style={[styles.foodMerchant, {color: '#FCA5A5'}]}>
                  {foodSnap.merchant.name} couldn't take your order
                </Text>
                <Text style={styles.foodSub}>
                  No charge has been made. Try another restaurant nearby.
                </Text>
              </View>
            </View>
            <Button
              title="Browse other restaurants"
              variant="primary"
              onPress={() => navigation.replace('FoodMerchants')}
              style={{marginTop: Spacing.sm}}
            />
          </Card>
        ) : foodSnap ? (
          <Card style={styles.foodCard}>
            <View style={styles.foodHeader}>
              <Icon name="restaurant" size={18} color="#F97316" />
              <View style={{flex: 1}}>
                <Text style={styles.foodMerchant}>{foodSnap.merchant.name}</Text>
                <Text style={styles.foodSub}>
                  {foodSnap.itemCount} item{foodSnap.itemCount === 1 ? '' : 's'}
                  {foodSnap.merchant.avgPrepTimeMinutes != null
                    ? ` · ~${foodSnap.merchant.avgPrepTimeMinutes} min prep`
                    : ''}
                </Text>
              </View>
            </View>
            <PrepSteps status={foodSnap.merchantStatus} />
          </Card>
        ) : null}

        {/* Info card */}
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>FARE</Text>
              <Text style={styles.infoValue}>{fareDisplay}</Text>
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>TYPE</Text>
              <Text style={styles.infoValue}>{vehicleDisplay}</Text>
            </View>
          </View>
          <View style={styles.pickupRow}>
            <Icon name="place" size={16} color={Colors.dark.success} />
            <Text style={styles.pickupText} numberOfLines={1}>
              {pickupDisplay}
            </Text>
          </View>
        </Card>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          {timedOut ? (
            <>
              <Button
                title="Retry"
                variant="outline"
                onPress={handleRetry}
                style={styles.actionBtn}
              />
              <Button
                title="Cancel"
                variant="danger"
                onPress={handleCancel}
                style={styles.actionBtn}
              />
            </>
          ) : (
            <>
              <Button
                title="View Details"
                variant="outline"
                onPress={() => {
                  // Show the ride details screen for this pending job.
                  // RideDetail takes an `id` route param (jobId or DB id).
                  const id = job?.jobId || job?.id || jobId;
                  if (id) {
                    navigation.navigate('RideDetail', { id });
                  }
                }}
                style={styles.actionBtn}
              />
              <Button
                title={cancelling ? 'Cancelling...' : 'Cancel'}
                variant="danger"
                onPress={handleCancel}
                style={styles.actionBtn}
              />
            </>
          )}
        </View>
      </View>
    </Screen>
  );
};

/**
 * Five-step prep timeline for food orders. The merchant moves through
 * CREATED → ACCEPTED → PREPARING → READY → PICKED → DELIVERED. We
 * collapse ACCEPTED into "Confirmed" with PREPARING and split
 * PICKED/DELIVERED so the passenger sees a clean five-dot story.
 */
const PrepSteps = ({status}: {status: FoodMerchantStatus | null}) => {
  const steps = [
    {key: 'CREATED',   label: 'Sent'},
    {key: 'PREPARING', label: 'Preparing'},
    {key: 'READY',     label: 'Ready'},
    {key: 'PICKED',    label: 'On the way'},
    {key: 'DELIVERED', label: 'Delivered'},
  ] as const;
  const order = ['CREATED', 'ACCEPTED', 'PREPARING', 'READY', 'PICKED', 'DELIVERED'];
  const currentIndex = (() => {
    if (!status) return 0;
    if (status === 'ACCEPTED') return 1; // map onto PREPARING
    return Math.max(0, steps.findIndex(s => s.key === status));
  })();
  return (
    <View style={styles.prepRow}>
      {steps.map((s, i) => {
        const reached = i <= currentIndex;
        return (
          <View key={s.key} style={styles.prepStep}>
            <View
              style={[
                styles.prepDot,
                reached ? styles.prepDotActive : null,
                i === currentIndex ? styles.prepDotCurrent : null,
              ]}
            />
            <Text
              style={[
                styles.prepLabel,
                reached ? styles.prepLabelActive : null,
              ]}
              numberOfLines={1}>
              {s.label}
            </Text>
            {i < steps.length - 1 && (
              <View
                style={[
                  styles.prepLine,
                  reached && i < currentIndex ? styles.prepLineActive : null,
                ]}
              />
            )}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  mapBackground: {
    flex: 1,
    backgroundColor: '#0A1020',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(51, 65, 85, 0.3)',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(51, 65, 85, 0.3)',
  },
  pulseContainer: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.dark.primary,
  },
  pulseCenter: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    alignItems: 'center',
    marginTop: Spacing.xxxl,
  },
  searchingText: {
    ...Typography.headlineMedium,
    color: Colors.dark.text,
    marginBottom: Spacing.sm,
  },
  waitText: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
  },
  bottomSection: {
    padding: Spacing.lg,
    backgroundColor: Colors.dark.background,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
  },
  infoCard: {
    marginBottom: Spacing.lg,
  },
  foodCard: {
    marginBottom: Spacing.md,
    backgroundColor: 'rgba(249,115,22,0.08)',
    borderColor: 'rgba(249,115,22,0.3)',
    borderWidth: 1,
  },
  foodCardRejected: {
    backgroundColor: 'rgba(239,68,68,0.10)',
    borderColor: 'rgba(239,68,68,0.4)',
  },
  foodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.md,
  },
  foodMerchant: {...Typography.titleSmall, color: Colors.dark.text, fontWeight: '700'},
  foodSub: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  prepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 4,
  },
  prepStep: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  prepDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  prepDotActive: {
    backgroundColor: '#F97316',
    borderColor: '#F97316',
  },
  prepDotCurrent: {
    backgroundColor: '#FDBA74',
    borderColor: '#F97316',
    transform: [{scale: 1.3}],
  },
  prepLabel: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    fontSize: 10,
    marginTop: 6,
    textAlign: 'center',
  },
  prepLabelActive: {color: '#F97316', fontWeight: '700'},
  prepLine: {
    position: 'absolute',
    top: 6,
    left: '60%',
    right: '-40%',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  prepLineActive: {backgroundColor: '#F97316'},
  infoRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  infoItem: {
    flex: 1,
    alignItems: 'center',
  },
  infoLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  infoValue: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
  },
  infoDivider: {
    width: 1,
    backgroundColor: Colors.dark.border,
  },
  pickupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  pickupText: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    marginLeft: Spacing.sm,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  actionBtn: {
    flex: 1,
  },
});
