/**
 * ScheduledRidesScreen — list of the passenger's upcoming scheduled rides.
 *
 * Data source: GET /api/passenger/rides/history?scheduledOnly=true (falls back
 * to filtering the full history by `scheduledAt`/`scheduledTime` so the UI
 * still works if the query flag isn't honoured yet).
 *
 * Cancel: POST /api/passenger/rides/:id/cancel — shared with live rides.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Badge} from '../../components/ui/Badge';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import apiClient from '../../services/apiClient';
import {API_ENDPOINTS} from '../../config/api';

type ScheduledRide = {
  id: string;
  jobId?: string;
  publicJobId?: string;
  pickupAddress: string;
  dropoffAddress: string;
  scheduledAt?: string;
  scheduledTime?: string;
  vehicleType?: string;
  estimatedFare?: number;
  estimatedPrice?: number;
  status?: string;
};

const formatDate = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatTime = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'});
};

const formatCurrency = (n?: number): string => {
  if (n == null || !Number.isFinite(n)) return '—';
  return `$${n.toFixed(2)}`;
};

export const ScheduledRidesScreen = ({navigation}: any) => {
  const [rides, setRides] = useState<ScheduledRide[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      // Preferred: backend filter. Fallback: fetch history and filter locally.
      let data: any[] = [];
      try {
        // `silent:true` so the apiClient interceptor doesn't fire a
        // console.error for the expected 404 (this endpoint isn't
        // implemented on every backend version — we deliberately probe
        // for it and fall through to /history if it's missing).
        const resp = await apiClient.get('/api/passenger/rides', {
          params: {scheduledOnly: 'true'},
          silent: true,
        } as any);
        data = Array.isArray(resp.data?.data) ? resp.data.data : [];
      } catch (_err) {
        // fall back to history
        const resp = await apiClient.get(API_ENDPOINTS.RIDES.HISTORY, {params: {limit: 50}});
        data = Array.isArray(resp.data?.data) ? resp.data.data : [];
      }

      // Only future scheduled rides, sorted by pickup time ascending
      const now = Date.now();
      const scheduled = data
        .filter((r: any) => {
          const when = r.scheduledAt || r.scheduledTime;
          if (!when) return false;
          const ts = new Date(when).getTime();
          if (!Number.isFinite(ts) || ts < now) return false;
          const status = (r.status || '').toUpperCase();
          return !['COMPLETED', 'CANCELLED', 'CANCELED', 'NO_SHOW'].includes(status);
        })
        .sort((a: any, b: any) => {
          const av = new Date(a.scheduledAt || a.scheduledTime).getTime();
          const bv = new Date(b.scheduledAt || b.scheduledTime).getTime();
          return av - bv;
        });
      setRides(scheduled as ScheduledRide[]);
    } catch (err) {
      console.warn('[ScheduledRides] load failed', err);
      Toast.show({type: 'error', text1: 'Could not load scheduled rides'});
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  const cancel = useCallback(
    (ride: ScheduledRide) => {
      Alert.alert('Cancel scheduled ride?', `${ride.pickupAddress} → ${ride.dropoffAddress}`, [
        {text: 'Keep', style: 'cancel'},
        {
          text: 'Cancel ride',
          style: 'destructive',
          onPress: async () => {
            try {
              setCancellingId(ride.id);
              await apiClient.post(API_ENDPOINTS.RIDES.CANCEL(ride.id), {reason: 'passenger-cancel'});
              Toast.show({type: 'success', text1: 'Ride cancelled'});
              await load();
            } catch (err: any) {
              Toast.show({
                type: 'error',
                text1: 'Cancel failed',
                text2: err?.response?.data?.message || err?.message || 'Try again',
              });
            } finally {
              setCancellingId(null);
            }
          },
        },
      ]);
    },
    [load],
  );

  return (
    <Screen>
      <Header title="Scheduled Rides" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FFFFFF" />}>
        {loading ? (
          <ActivityIndicator color={Colors.dark.primary} style={{marginTop: Spacing.xxl}} />
        ) : rides.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Icon name="schedule" size={40} color={Colors.dark.textMuted} />
            <Text style={styles.emptyTitle}>No scheduled rides</Text>
            <Text style={styles.emptyDesc}>
              Book ahead from the home screen using "Schedule for later" and your ride will appear here.
            </Text>
          </Card>
        ) : (
          rides.map(ride => {
            const when = ride.scheduledAt || ride.scheduledTime;
            return (
              <Card key={ride.id} style={styles.card}>
                <View style={styles.dateRow}>
                  <Icon name="schedule" size={18} color={Colors.dark.primary} />
                  <Text style={styles.dateText}>
                    {formatDate(when)} at {formatTime(when)}
                  </Text>
                  <Badge label="SCHEDULED" variant="info" />
                </View>

                <Divider spacing={Spacing.md} />

                <View style={styles.routeRow}>
                  <View style={styles.routeDots}>
                    <View style={[styles.dot, {backgroundColor: Colors.dark.success}]} />
                    <View style={styles.dotLine} />
                    <View style={[styles.dot, {backgroundColor: Colors.dark.primary}]} />
                  </View>
                  <View style={styles.routeTexts}>
                    <Text style={styles.routeAddress} numberOfLines={2}>
                      {ride.pickupAddress}
                    </Text>
                    <Text style={[styles.routeAddress, {marginTop: Spacing.md}]} numberOfLines={2}>
                      {ride.dropoffAddress}
                    </Text>
                  </View>
                </View>

                <Divider spacing={Spacing.md} />

                <View style={styles.detailsRow}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Vehicle</Text>
                    <Text style={styles.detailValue}>{ride.vehicleType || 'SEDAN'}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Est. Fare</Text>
                    <Text style={styles.detailValue}>
                      {formatCurrency(ride.estimatedFare ?? ride.estimatedPrice)}
                    </Text>
                  </View>
                </View>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => cancel(ride)}
                    disabled={cancellingId === ride.id}>
                    {cancellingId === ride.id ? (
                      <ActivityIndicator size="small" color={Colors.dark.error} />
                    ) : (
                      <>
                        <Icon name="close" size={16} color={Colors.dark.error} />
                        <Text style={styles.cancelBtnText}>Cancel ride</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </Card>
            );
          })
        )}

        <Button
          title="Book a scheduled ride"
          // Land the user on Home and immediately open the date/time
          // sheet — going back to Home alone made the user think nothing
          // happened, and tapping the chip a second time defeated the
          // point of having a CTA here.
          onPress={() =>
            navigation.navigate('MainTabs', {
              screen: 'Home',
              params: {openSchedule: true},
            })
          }
          style={{marginTop: Spacing.lg}}
        />
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  card: {marginBottom: Spacing.lg},
  emptyCard: {alignItems: 'center', paddingVertical: Spacing.huge, gap: Spacing.sm},
  emptyTitle: {...Typography.titleMedium, color: Colors.dark.text, marginTop: Spacing.sm},
  emptyDesc: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
    marginTop: 4,
  },
  dateRow: {flexDirection: 'row', alignItems: 'center'},
  dateText: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    flex: 1,
    marginLeft: Spacing.sm,
  },
  routeRow: {flexDirection: 'row'},
  routeDots: {alignItems: 'center', marginRight: Spacing.md, paddingTop: 4},
  dot: {width: 10, height: 10, borderRadius: 5},
  dotLine: {width: 2, height: 24, backgroundColor: Colors.dark.border},
  routeTexts: {flex: 1},
  routeAddress: {...Typography.bodyMedium, color: Colors.dark.text},
  detailsRow: {flexDirection: 'row'},
  detailItem: {flex: 1},
  detailLabel: {...Typography.labelSmall, color: Colors.dark.textMuted},
  detailValue: {...Typography.titleSmall, color: Colors.dark.text, marginTop: 2},
  actionRow: {
    flexDirection: 'row',
    marginTop: Spacing.lg,
    gap: Spacing.md,
  },
  cancelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.error,
  },
  cancelBtnText: {
    ...Typography.labelMedium,
    color: Colors.dark.error,
    marginLeft: Spacing.xs,
  },
});

export default ScheduledRidesScreen;
