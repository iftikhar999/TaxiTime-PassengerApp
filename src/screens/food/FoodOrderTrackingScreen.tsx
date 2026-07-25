import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Animated,
  Easing,
  ActivityIndicator,
  Linking,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import apiClient from '../../services/apiClient';

/**
 * Food order tracking — replaces the taxi "Searching for driver" view
 * for food orders. The customer is *not* waiting for a driver up-front;
 * payment is captured when the order is placed, and we run the merchant
 * accept + driver dispatch pipeline behind the scenes. This screen is
 * the customer's calm window into that pipeline.
 *
 * Composite state model (collapsed for the customer):
 *   ORDER_RECEIVED      — payment captured, awaiting restaurant
 *   RESTAURANT_CONFIRMED — restaurant accepted (ACCEPTED)
 *   PREPARING           — kitchen working (PREPARING)
 *   READY_FOR_PICKUP    — food packaged, driver dispatch fires (READY)
 *   DRIVER_PICKING_UP   — driver on the way to restaurant
 *                         (READY + jobStatus DRIVER_ASSIGNED/EN_ROUTE)
 *   ON_THE_WAY          — driver picked up, heading to customer (PICKED)
 *   ALMOST_THERE        — driver < 600m from drop-off
 *   ARRIVED             — driver at the door (jobStatus DRIVER_ARRIVED)
 *   DELIVERED           — done
 *
 * Rejection paths (REJECTED, CANCELLED_BY_MERCHANT) flip to a friendly
 * red card with a "Browse other restaurants" CTA. No charge on a reject.
 */
type CompositeStatus =
  | 'ORDER_RECEIVED'
  | 'RESTAURANT_CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'DRIVER_PICKING_UP'
  | 'ON_THE_WAY'
  | 'ALMOST_THERE'
  | 'ARRIVED'
  | 'DELIVERED'
  | 'REJECTED';

type StepDef = {
  key: CompositeStatus;
  label: string;
  hero: string;       // Big confident headline at the top of the screen
  sub: string;        // One-liner supporting copy
  icon: string;
};

const STEPS: StepDef[] = [
  {key: 'ORDER_RECEIVED',       label: 'Order received',       icon: 'check-circle',      hero: 'We’ve got your order!',         sub: 'Sit back — we’ve sent it to the restaurant.'},
  {key: 'RESTAURANT_CONFIRMED', label: 'Restaurant confirmed', icon: 'restaurant-menu',   hero: 'Restaurant confirmed!',          sub: 'They’re about to start cooking.'},
  {key: 'PREPARING',            label: 'Preparing your food',  icon: 'soup-kitchen',      hero: 'Your food is being prepared',    sub: 'Smells good already.'},
  {key: 'READY_FOR_PICKUP',     label: 'Ready, finding rider', icon: 'inventory',         hero: 'Order ready, finding a rider',   sub: 'Dispatching the closest driver now.'},
  {key: 'DRIVER_PICKING_UP',    label: 'Rider heading to restaurant', icon: 'two-wheeler',hero: 'Rider on the way to pick up',    sub: 'Then they’ll head straight to you.'},
  {key: 'ON_THE_WAY',           label: 'On the way to you',    icon: 'directions',        hero: 'Your food is on the way!',       sub: 'Hot and fresh, coming your way.'},
  {key: 'ALMOST_THERE',         label: 'Almost there',         icon: 'near-me',           hero: 'Almost there!',                  sub: 'Your driver is in the neighbourhood.'},
  {key: 'ARRIVED',              label: 'Driver arrived',       icon: 'place',             hero: 'Driver has arrived 🛎️',         sub: 'Head to the door / meet outside.'},
  {key: 'DELIVERED',            label: 'Delivered',            icon: 'celebration',       hero: 'Enjoy your meal!',               sub: 'Tap to rate the experience.'},
];

const isRejected = (s: string | null) =>
  s === 'REJECTED' || s === 'CANCELLED_BY_MERCHANT';

// Great-circle distance in metres — used purely to decide "almost there"
// vs "on the way" without a backend round-trip.
const haversineM = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Map the merchant + job status pair onto a CompositeStatus. Driver
// proximity (when available) bumps PICKED → ALMOST_THERE → ARRIVED.
function deriveStatus(order: any): CompositeStatus | 'REJECTED' {
  const m = order?.merchantStatus;
  if (isRejected(m)) return 'REJECTED';
  const job = Array.isArray(order?.jobs) ? order.jobs[0] : null;
  const j = job?.status;
  const driverAssigned = !!job?.assignedDriverId;

  // Distance to dropoff in metres if we have the driver's last ping.
  const dl = order?.driverLocation;
  const dx = (dl && job?.dropoffLatitude != null)
    ? haversineM(dl.latitude, dl.longitude, job.dropoffLatitude, job.dropoffLongitude)
    : null;

  if (m === 'DELIVERED' || j === 'COMPLETED')               return 'DELIVERED';
  if (j === 'DRIVER_ARRIVED' || (dx != null && dx < 60))    return 'ARRIVED';
  if (m === 'PICKED' || j === 'PICKED_UP' || j === 'IN_PROGRESS') {
    if (dx != null && dx < 600) return 'ALMOST_THERE';
    return 'ON_THE_WAY';
  }
  if (m === 'READY' && driverAssigned)                       return 'DRIVER_PICKING_UP';
  if (m === 'READY')                                         return 'READY_FOR_PICKUP';
  if (m === 'PREPARING')                                     return 'PREPARING';
  if (m === 'ACCEPTED')                                      return 'RESTAURANT_CONFIRMED';
  return 'ORDER_RECEIVED';
}

const stepIndex = (s: CompositeStatus | 'REJECTED'): number => {
  if (s === 'REJECTED') return -1;
  return Math.max(0, STEPS.findIndex(x => x.key === s));
};

export const FoodOrderTrackingScreen = ({navigation, route}: any) => {
  const {deliveryOrderId} = route.params || {};
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Pulse on the active step dot — visually tells the user the
  // milestone is currently in flight, not historical.
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {toValue: 1.35, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true}),
        Animated.timing(pulse, {toValue: 1.0,  duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true}),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);

  // Poll every 5s. Stops on terminal states + auth errors.
  useEffect(() => {
    if (!deliveryOrderId) return;
    let cancelled = false;
    let id: any = null;
    const stop = () => { if (id) { clearInterval(id); id = null; } };
    const poll = async () => {
      try {
        const res = await apiClient.get(`/api/passenger/food-orders/${deliveryOrderId}`);
        if (cancelled) return;
        const d = res.data?.data || null;
        setOrder(d);
        const s = d?.merchantStatus as string | null;
        if (s === 'DELIVERED' || isRejected(s)) stop();
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 401 || status === 403 || status === 404) stop();
      } finally {
        if (loading) setLoading(false);
      }
    };
    poll();
    id = setInterval(poll, 5000);
    return () => { cancelled = true; stop(); };
  }, [deliveryOrderId]);

  const composite = useMemo<CompositeStatus | 'REJECTED'>(() => deriveStatus(order || {}), [order]);
  const idx = stepIndex(composite);
  const currentStep = composite === 'REJECTED' ? null : STEPS[Math.max(0, idx)];

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator color="#F97316" />
          <Text style={styles.loadingText}>Loading your order…</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (!order) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Could not load this order.</Text>
          <TouchableOpacity style={styles.backToList} onPress={() => navigation.replace('FoodMerchants')}>
            <Text style={styles.backToListText}>Browse restaurants</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const merchant = order.merchants || {};
  const job = order.jobs?.[0];
  const driver = job?.users_jobs_assignedDriverIdTousers || null;
  const items = Array.isArray(order.itemsStructured) ? order.itemsStructured : [];
  const itemCount = items.reduce((s: number, it: any) => s + Number(it.qty || 1), 0);
  const arrivalPref = order.deliveryDetails?.arrivalPreference;
  const driverNote  = order.deliveryDetails?.driverNote;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top bar — close button only; we don't want the customer to
          back-navigate into a stale checkout. */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.replace('Home')}
          style={styles.iconBtn}
          hitSlop={{top:8,bottom:8,left:8,right:8}}>
          <Icon name="close" size={20} color={Colors.dark.text} />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={styles.topTitle}>Order tracking</Text>
          <Text style={styles.topSubtitle}>#{order.orderId || (order.id || '').slice(0,8)}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{paddingBottom: 32}}>
        {composite === 'REJECTED' ? (
          <View style={[styles.card, styles.rejectCard]}>
            <Icon name="error-outline" size={28} color="#EF4444" />
            <Text style={styles.rejectTitle}>{merchant.name || 'Restaurant'} couldn’t take your order</Text>
            <Text style={styles.rejectBody}>
              {order.failReason || 'No charge has been made. Pick another nearby restaurant to try again.'}
            </Text>
            <TouchableOpacity style={styles.rejectBtn} onPress={() => navigation.replace('FoodMerchants')}>
              <Text style={styles.rejectBtnText}>Browse other restaurants</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Hero — confident, calm headline. The "stay relaxed" copy
                here is what makes the experience feel different from
                a taxi search; we want the customer to feel taken care of. */}
            <View style={styles.hero}>
              <Animated.View style={[styles.heroIcon, {transform: [{scale: pulse}]}]}>
                <Icon name={(currentStep?.icon || 'check-circle') as any} size={32} color="#FFF" />
              </Animated.View>
              <Text style={styles.heroLabel}>{currentStep?.hero}</Text>
              <Text style={styles.heroSub}>{currentStep?.sub}</Text>

              {/* Reassurance chip — visible before the driver is on the
                  way. Tells the user we'll proactively ping them when
                  things move so they don't need to stare at the screen. */}
              {idx < 5 && (
                <View style={styles.reassureChip}>
                  <Icon name="notifications-active" size={12} color="#10B981" />
                  <Text style={styles.reassureText}>We’ll notify you on every step — no need to wait here</Text>
                </View>
              )}
              {merchant.avgPrepTimeMinutes != null && idx < 4 && (
                <View style={styles.etaPill}>
                  <Icon name="schedule" size={12} color="#F97316" />
                  <Text style={styles.etaText}>~{merchant.avgPrepTimeMinutes} min prep</Text>
                </View>
              )}
            </View>

            {/* Vertical timeline of all 9 milestones. Reached steps get
                a check-mark; the current one pulses; future ones stay
                dim so the journey is obvious at a glance. */}
            <View style={styles.timeline}>
              {STEPS.map((step, i) => {
                const reached = i <= idx;
                const current = i === idx;
                return (
                  <View key={step.key} style={styles.timelineRow}>
                    <View style={styles.timelineLeft}>
                      <View style={[
                        styles.timelineDot,
                        reached && styles.timelineDotActive,
                        current && styles.timelineDotCurrent,
                      ]}>
                        {reached && !current && <Icon name="check" size={11} color="#FFF" />}
                      </View>
                      {i < STEPS.length - 1 && (
                        <View style={[styles.timelineLine, reached && i < idx && styles.timelineLineActive]} />
                      )}
                    </View>
                    <View style={styles.timelineBody}>
                      <Text style={[styles.timelineLabel, reached && styles.timelineLabelActive]}>{step.label}</Text>
                      {current && <Text style={styles.timelineSub}>{step.sub}</Text>}
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* Driver card — appears once a driver is assigned. */}
        {driver && (
          <View style={styles.card}>
            <View style={styles.driverHeader}>
              <View style={styles.driverAvatar}>
                {driver.avatar
                  ? <Image source={{uri: driver.avatar}} style={styles.driverAvatarImg} />
                  : <Icon name="person" size={22} color="#FFF" />
                }
              </View>
              <View style={{flex:1}}>
                <Text style={styles.driverName}>{[driver.firstName, driver.lastName].filter(Boolean).join(' ')}</Text>
                <Text style={styles.driverHint}>Your delivery rider</Text>
              </View>
              {driver.phone && (
                <>
                  <TouchableOpacity onPress={() => Linking.openURL(`sms:${driver.phone}`)} style={[styles.callBtn, {marginRight: 6, backgroundColor: 'rgba(59,130,246,0.12)', borderColor: 'rgba(59,130,246,0.4)'}]}>
                    <Icon name="message" size={18} color="#3B82F6" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => Linking.openURL(`tel:${driver.phone}`)} style={styles.callBtn}>
                    <Icon name="call" size={18} color="#10B981" />
                    <Text style={styles.callBtnText}>Call</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}

        {/* Restaurant info */}
        <View style={styles.card}>
          <View style={styles.merchantRow}>
            {merchant.logo
              ? <Image source={{uri: merchant.logo}} style={styles.merchantLogo} />
              : <View style={[styles.merchantLogo, {backgroundColor: '#F97316', justifyContent:'center', alignItems:'center'}]}>
                  <Icon name="restaurant" size={22} color="#FFF" />
                </View>
            }
            <View style={{flex: 1}}>
              <Text style={styles.merchantName}>{merchant.name || 'Restaurant'}</Text>
              <Text style={styles.merchantHint}>
                {itemCount} item{itemCount === 1 ? '' : 's'} · ${Number(order.totalAmount || 0).toFixed(2)}
              </Text>
            </View>
            {merchant.phone && (
              <TouchableOpacity onPress={() => Linking.openURL(`tel:${merchant.phone}`)} style={styles.iconBtnSmall} hitSlop={{top:8,bottom:8,left:8,right:8}}>
                <Icon name="call" size={18} color={Colors.dark.text} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order summary</Text>
          {items.map((it: any, i: number) => (
            <View key={i} style={styles.itemRow}>
              <Text style={styles.itemQty}>×{it.qty}</Text>
              <Text style={styles.itemName} numberOfLines={1}>{it.name}</Text>
              <Text style={styles.itemPrice}>${Number(it.lineTotal ?? (it.price * it.qty)).toFixed(2)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <Row label="Subtotal" value={`$${(Number(order.totalAmount || 0) - Number(order.deliveryFee || 0)).toFixed(2)}`} />
          <Row label="Delivery fee" value={`$${Number(order.deliveryFee || 0).toFixed(2)}`} />
          <Row label="Total" value={`$${Number(order.totalAmount || 0).toFixed(2)}`} bold />
          <Text style={styles.payNote}>
            <Icon name="lock" size={12} color={Colors.dark.textMuted} />
            {' '}Payment captured at order placement · No cash exchange with the driver
          </Text>
        </View>

        {/* Delivery preferences — confirms what the customer chose at
            checkout so they remember and the driver knows. */}
        {arrivalPref && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivery preferences</Text>
            <View style={styles.prefRow}>
              <Icon name={prefIcon(arrivalPref)} size={20} color="#10B981" />
              <Text style={styles.prefLabel}>{prefLabel(arrivalPref)}</Text>
            </View>
            {driverNote && (
              <View style={styles.driverNoteBox}>
                <Icon name="sticky-note-2" size={14} color={Colors.dark.textMuted} />
                <Text style={styles.driverNoteText}>{driverNote}</Text>
              </View>
            )}
          </View>
        )}

        {/* Delivery address */}
        {order.dropoffLocation?.address && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivering to</Text>
            <View style={styles.addressRow}>
              <Icon name="place" size={18} color="#EF4444" />
              <Text style={styles.addressText} numberOfLines={2}>{order.dropoffLocation.address}</Text>
            </View>
          </View>
        )}

        {/* Help footer — give the customer one tap to support if
            anything goes sideways. */}
        <TouchableOpacity
          onPress={() => Linking.openURL('mailto:support@taxi.com?subject=Order help')}
          style={styles.helpRow}
          activeOpacity={0.85}>
          <Icon name="help-outline" size={18} color={Colors.dark.textSecondary} />
          <Text style={styles.helpText}>Need help with this order?</Text>
          <Icon name="chevron-right" size={18} color={Colors.dark.textMuted} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

function prefIcon(p: string) {
  switch (p) {
    case 'LEAVE_AT_DOOR':   return 'door-front';
    case 'CALL_ON_ARRIVAL': return 'phone-in-talk';
    case 'MEET_OUTSIDE':    return 'directions-walk';
    default:                return 'pan-tool-alt';
  }
}
function prefLabel(p: string) {
  switch (p) {
    case 'LEAVE_AT_DOOR':   return 'Leave at the door (contactless)';
    case 'CALL_ON_ARRIVAL': return 'Call me on arrival';
    case 'MEET_OUTSIDE':    return 'Meet outside';
    default:                return 'Hand it to me';
  }
}

const Row = ({label, value, bold}: {label: string; value: string; bold?: boolean}) => (
  <View style={styles.summaryRow}>
    <Text style={[styles.summaryLabel, bold && {color: Colors.dark.text, fontWeight: '700'}]}>{label}</Text>
    <Text style={[styles.summaryValue, bold && {fontWeight: '800', fontSize: 16}]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.dark.background},
  loadingWrap: {flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, padding: Spacing.xl},
  loadingText: {...Typography.bodyMedium, color: Colors.dark.textMuted},
  backToList: {marginTop: 16, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#F97316', borderRadius: BorderRadius.md},
  backToListText: {color: '#FFF', fontWeight: '700'},

  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, gap: Spacing.md,
  },
  iconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.dark.surface, justifyContent: 'center', alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.08)',
  },
  iconBtnSmall: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.dark.surface, justifyContent: 'center', alignItems: 'center',
  },
  topTitle: {...Typography.titleMedium, color: Colors.dark.text, fontWeight: '700'},
  topSubtitle: {...Typography.bodySmall, color: Colors.dark.textMuted, fontFamily: 'monospace'},

  hero: {
    alignItems: 'center',
    paddingTop: Spacing.lg, paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  heroIcon: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: '#F97316',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#F97316', shadowOpacity: 0.4, shadowOffset: {width: 0, height: 8}, shadowRadius: 16,
    elevation: 6,
    marginBottom: Spacing.md,
  },
  heroLabel: {...Typography.titleLarge, color: Colors.dark.text, fontWeight: '800', textAlign: 'center'},
  heroSub: {...Typography.bodyMedium, color: Colors.dark.textMuted, marginTop: 4, textAlign: 'center'},
  reassureChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 12,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(16,185,129,0.10)',
    borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)',
  },
  reassureText: {color: '#10B981', fontSize: 12, fontWeight: '600'},
  etaPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    marginTop: 8,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(249,115,22,0.12)',
    borderWidth: 1, borderColor: 'rgba(249,115,22,0.3)',
  },
  etaText: {color: '#F97316', fontSize: 12, fontWeight: '700'},

  timeline: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  timelineRow: {flexDirection: 'row', alignItems: 'flex-start', minHeight: 44},
  timelineLeft: {alignItems: 'center', width: 24},
  timelineDot: {
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center', alignItems: 'center',
  },
  timelineDotActive: {backgroundColor: '#F97316', borderColor: '#F97316'},
  timelineDotCurrent: {transform: [{scale: 1.25}]},
  timelineLine: {
    width: 2, flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginVertical: 4,
  },
  timelineLineActive: {backgroundColor: '#F97316'},
  timelineBody: {flex: 1, marginLeft: 12, paddingBottom: 16},
  timelineLabel: {...Typography.bodyMedium, color: Colors.dark.textMuted},
  timelineLabelActive: {color: Colors.dark.text, fontWeight: '600'},
  timelineSub: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  card: {
    margin: Spacing.lg, marginTop: 0,
    backgroundColor: Colors.dark.surface, borderRadius: BorderRadius.lg,
    padding: Spacing.lg, gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.06)',
  },
  cardTitle: {...Typography.titleSmall, color: Colors.dark.text, fontWeight: '700', marginBottom: 6},

  rejectCard: {alignItems: 'center', borderColor: 'rgba(239,68,68,0.4)', backgroundColor: 'rgba(239,68,68,0.06)'},
  rejectTitle: {...Typography.titleMedium, color: Colors.dark.text, fontWeight: '700', textAlign: 'center', marginTop: 8},
  rejectBody: {...Typography.bodyMedium, color: Colors.dark.textMuted, textAlign: 'center', marginTop: 4},
  rejectBtn: {marginTop: Spacing.lg, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: '#F97316', borderRadius: BorderRadius.md},
  rejectBtnText: {color: '#FFF', fontWeight: '700'},

  driverHeader: {flexDirection: 'row', alignItems: 'center', gap: 12},
  driverAvatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#3B82F6',
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  driverAvatarImg: {width: 48, height: 48, borderRadius: 24},
  driverName: {...Typography.bodyLarge, color: Colors.dark.text, fontWeight: '700'},
  driverHint: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  callBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderWidth: 1, borderColor: 'rgba(16,185,129,0.4)',
  },
  callBtnText: {color: '#10B981', fontWeight: '700', fontSize: 13},

  merchantRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  merchantLogo: {width: 44, height: 44, borderRadius: 22, overflow: 'hidden'},
  merchantName: {...Typography.titleSmall, color: Colors.dark.text, fontWeight: '700'},
  merchantHint: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  itemRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 4},
  itemQty: {color: Colors.dark.textMuted, width: 32, fontSize: 13},
  itemName: {flex: 1, color: Colors.dark.text, ...Typography.bodyMedium},
  itemPrice: {color: Colors.dark.text, fontWeight: '600', ...Typography.bodyMedium},
  divider: {height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 8},
  summaryRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4},
  summaryLabel: {...Typography.bodyMedium, color: Colors.dark.textMuted},
  summaryValue: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},
  payNote: {
    ...Typography.bodySmall, color: Colors.dark.textMuted,
    marginTop: 6, textAlign: 'center',
  },

  prefRow: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4},
  prefLabel: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},
  driverNoteBox: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    paddingVertical: 8, paddingHorizontal: 10,
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
    marginTop: 6,
  },
  driverNoteText: {flex: 1, ...Typography.bodySmall, color: Colors.dark.textSecondary, lineHeight: 18},

  addressRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},
  addressText: {flex: 1, ...Typography.bodyMedium, color: Colors.dark.text, lineHeight: 22},

  helpRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: Spacing.lg,
    paddingVertical: 14, paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.06)',
  },
  helpText: {flex: 1, ...Typography.bodyMedium, color: Colors.dark.textSecondary, fontWeight: '600'},
});
