import React, {useEffect, useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
// @ts-ignore — .js module, no ambient declarations
import {createRide} from '../../services/rideService';
import apiClient from '../../services/apiClient';
import {setPickerCallback} from '../../services/pickerBridge';
import {PaymentConfirmSheet} from '../../components/PaymentConfirmSheet';
import {useCurrentCountry} from '../../services/currentCountry';

// ─────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────

type StopRole = 'PICKUP' | 'DROPOFF';

type CourierStop = {
  id: string;
  role: StopRole;
  address: string;
  latitude?: number;
  longitude?: number;
  contactName: string;
  contactPhone: string;
  parcelDesc: string;        // free-text "what's inside"
  weightKg: string;          // numeric string for keyboard binding
  proofRequired: boolean;
  notes: string;
};

const newStop = (role: StopRole): CourierStop => ({
  id: `stop-${Math.random().toString(36).slice(2, 9)}`,
  role,
  address: '',
  contactName: '',
  contactPhone: '',
  parcelDesc: '',
  weightKg: '',
  proofRequired: false,
  notes: '',
});

const VEHICLE_TYPES: {key: string; label: string; hint: string; icon: string}[] = [
  {key: 'HATCHBACK', label: 'Hatchback', hint: 'Documents · Small parcels', icon: 'directions-car'},
  {key: 'SEDAN',     label: 'Sedan',     hint: 'Up to 3 boxes',              icon: 'local-taxi'},
  {key: 'SUV',       label: 'SUV',       hint: 'Up to 6 boxes',              icon: 'airport-shuttle'},
  {key: 'VAN',       label: 'Van',       hint: 'Bulk · Furniture',           icon: 'local-shipping'},
];

// ─────────────────────────────────────────────────────────────────────
// Screen
// ─────────────────────────────────────────────────────────────────────

export const CourierBookingScreen = ({navigation, route}: any) => {
  const [vehicleType, setVehicleType] = useState('SEDAN');
  const [stops, setStops] = useState<CourierStop[]>([newStop('PICKUP'), newStop('DROPOFF')]);
  const [returnToSender, setReturnToSender] = useState(false);
  const [fragile, setFragile] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'WALLET'>('CARD');
  const [submitting, setSubmitting] = useState(false);
  // Payment-confirm bottom sheet — fired by tapping "Book Courier" so
  // the customer authorises the charge in a deliberate step instead of
  // a silent submit.
  const [payOpen, setPayOpen] = useState(false);
  // Allowed payment methods for COURIER orders, decided by super-admin.
  // Optimistic defaults so we render something even if the policy fetch
  // is mid-flight or fails (cash off, card + wallet on).
  const [allowedPay, setAllowedPay] = useState<{cash:boolean;card:boolean;wallet:boolean}>({cash:false, card:true, wallet:true});
  // Live wallet balance — drives the "X available" hint + the disabled
  // state on the wallet pill when the courier fare exceeds the balance.
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [walletCurrency, setWalletCurrency] = useState<string>('USD');
  useEffect(() => {
    let cancelled = false;
    apiClient.get('/api/payments/wallet/balance')
      .then(res => {
        if (cancelled) return;
        const d = res.data?.data || {};
        setWalletBalance(typeof d.balance === 'number' ? d.balance : 0);
        if (d.currency) setWalletCurrency(d.currency);
      })
      .catch(() => { if (!cancelled) setWalletBalance(0); });
    return () => { cancelled = true; };
  }, []);

  // Fetch the platform-wide policy on mount and snap the chosen method
  // to the first allowed one if the current pick was just disabled.
  useEffect(() => {
    let cancelled = false;
    apiClient.get('/api/public/platform-payment-methods')
      .then(res => {
        if (cancelled) return;
        const c = res.data?.data?.COURIER;
        if (!c) return;
        const next = {
          cash:   c.cash   === true,
          card:   c.card   !== false,
          wallet: c.wallet !== false,
        };
        setAllowedPay(next);
        if (paymentMethod === 'CARD' && !next.card && next.wallet) setPaymentMethod('WALLET');
        else if (paymentMethod === 'WALLET' && !next.wallet && next.card) setPaymentMethod('CARD');
      })
      .catch(() => { /* keep defaults */ });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Inline fare estimate from /api/public/dispatch/estimate
  const [fareEstimate, setFareEstimate] = useState<{fare: number; minutes: number; distance?: number} | null>(null);
  const [estimating, setEstimating] = useState(false);

  // Address picker — uses the same map+search LocationPickerScreen the
  // taxi flow uses. We push it onto the stack and receive the picked
  // address through the picker bridge (functions don't survive in nav
  // params), then update the corresponding stop in place.

  // Pre-fill pickup contact from logged-in passenger
  useEffect(() => {
    try {
      const {useAuthStore} = require('../../store/authStore');
      const u = useAuthStore.getState()?.user;
      if (!u) return;
      setStops(prev => prev.map((s, i) => i === 0 ? {
        ...s,
        contactName: s.contactName || [u.firstName, u.lastName].filter(Boolean).join(' '),
        contactPhone: s.contactPhone || u.phone || '',
      } : s));
    } catch {}
  }, []);

  // Auto-snap away from wallet if the latest fare exceeds the wallet
  // balance — keeps the chooser honest as the user adds stops.
  useEffect(() => {
    const fare = fareEstimate?.fare || 0;
    if (paymentMethod === 'WALLET' && walletBalance != null && fare > 0 && walletBalance < fare && allowedPay.card) {
      setPaymentMethod('CARD');
    }
  }, [fareEstimate?.fare, walletBalance, paymentMethod, allowedPay.card]);

  // Re-estimate fare whenever pickup + final dropoff coords are present
  const pickup = stops[0];
  const dropoff = stops[stops.length - 1];
  useEffect(() => {
    if (!pickup?.latitude || !dropoff?.latitude) { setFareEstimate(null); return; }
    let cancelled = false;
    setEstimating(true);
    apiClient
      .post('/api/public/dispatch/estimate', {
        pickupLatitude: pickup.latitude,
        pickupLongitude: pickup.longitude,
        dropoffLatitude: dropoff.latitude,
        dropoffLongitude: dropoff.longitude,
        vehicleType,
        jobType: 'COURIER',
      })
      .then(res => {
        if (cancelled) return;
        const d = res.data?.data || res.data || {};
        setFareEstimate({
          fare: Number(d.finalPrice || 0),
          minutes: Number(d.estimatedTime || 0),
          distance: Number(d.distanceKm || 0),
        });
      })
      .catch(() => { if (!cancelled) setFareEstimate(null); })
      .finally(() => { if (!cancelled) setEstimating(false); });
    return () => { cancelled = true; };
  }, [pickup?.latitude, pickup?.longitude, dropoff?.latitude, dropoff?.longitude, vehicleType]);

  // ─── helpers ────────────────────────────────────────────────────────
  const updateStop = (id: string, patch: Partial<CourierStop>) => {
    setStops(prev => prev.map(s => s.id === id ? {...s, ...patch} : s));
  };
  const addStop = () => {
    if (stops.length >= 6) return;
    setStops(prev => {
      const next = [...prev];
      // Insert before the final dropoff
      next.splice(next.length - 1, 0, newStop('DROPOFF'));
      return next;
    });
  };
  const removeStop = (id: string) => {
    setStops(prev => prev.length <= 2 ? prev : prev.filter(s => s.id !== id));
  };
  /**
   * Open the same map-based picker the taxi flow uses. Picking a result
   * fires the bridge callback (registered just before navigation) which
   * patches the stop's address + coords in place. The mode flag drives
   * the pin colour (green for pickup, red for drop-off) so the visual
   * matches the user's mental model.
   */
  const openAddressPicker = (id: string) => {
    const stop = stops.find(s => s.id === id);
    const isPickup = stops[0]?.id === id;
    setPickerCallback((picked) => {
      updateStop(id, {
        address: picked.address,
        latitude: picked.latitude,
        longitude: picked.longitude,
      });
    });
    navigation.navigate('LocationPicker', {
      mode: isPickup ? 'pickup' : 'dropoff',
      useBridgeCallback: true,
      serviceType: 'COURIER',
      initial: stop && stop.latitude != null
        ? {address: stop.address, latitude: stop.latitude, longitude: stop.longitude}
        : undefined,
      // Bias the search using the pickup if we already have it — handy
      // when adding subsequent drop-offs in the same neighbourhood.
      currentLocation: pickup?.latitude != null
        ? {latitude: pickup.latitude, longitude: pickup.longitude}
        : undefined,
    });
  };

  const totalWeight = useMemo(
    () => stops.reduce((sum, s) => sum + (parseFloat(s.weightKg) || 0), 0),
    [stops],
  );

  // ─── submit ─────────────────────────────────────────────────────────
  // Tapping "Book Courier" runs validation, then opens the payment-
  // confirm sheet — the actual booking happens inside `confirmAndBook`.
  const handleBook = () => {
    const missingCoords = stops.find(s => !s.address || s.latitude == null);
    if (missingCoords) {
      Alert.alert('Address required', 'Please pick every stop from the search suggestions so coordinates are set');
      return;
    }
    const missingRecipient = stops.slice(1).find(s => !s.contactName.trim() || !s.contactPhone.trim());
    if (missingRecipient) {
      Alert.alert('Recipient details required', 'Each drop-off needs a recipient name and phone number');
      return;
    }
    setPayOpen(true);
  };

  // Runs when the user taps "Pay" in the bottom sheet. Throwing or
  // returning false leaves the sheet open with the error displayed.
  const confirmAndBook = async (): Promise<boolean | void> => {
    setSubmitting(true);
    try {
      const result = await createRide({
        pickup:      {latitude: pickup.latitude!,  longitude: pickup.longitude!,  address: pickup.address},
        destination: {latitude: dropoff.latitude!, longitude: dropoff.longitude!, address: dropoff.address},
        vehicleType,
        requirements: {passengers: 1, fragile, totalWeightKg: totalWeight || undefined},
        jobType: 'COURIER',
        // Persist as job_stops on the backend
        stops: stops.map((s, i) => ({
          type: i === 0 ? 'PICKUP' : 'DROPOFF',
          address: s.address,
          latitude: s.latitude,
          longitude: s.longitude,
          contactName: s.contactName || null,
          contactPhone: s.contactPhone || null,
          notes: [s.parcelDesc, s.notes].filter(Boolean).join(' · ') || null,
          instructions: null,
          proofRequired: !!s.proofRequired,
          weightGrams: s.weightKg ? Math.round(parseFloat(s.weightKg) * 1000) : null,
        })),
        // Top-level courier metadata for owner/dispatch UI
        courierDetails: {
          fragile,
          totalWeightKg: totalWeight,
          stopCount: stops.length,
          parcelDescriptions: stops.map(s => s.parcelDesc).filter(Boolean),
        },
        instructions: returnToSender ? 'RETURN TO SENDER if undeliverable' : '',
        paymentMethod,
      });
      if (result.success) {
        const job = result.data || result.job || result;
        setPayOpen(false);
        navigation.replace('SearchingDriver', {
          jobId: job.jobId || job.id,
          job: {...job, fare: fareEstimate?.fare || 0, vehicleType: 'Courier'},
        });
        return true;
      } else {
        // Throw so the sheet shows the message inline instead of using
        // a stacked Alert dialog over the modal. Map the kill-switch /
        // policy error codes to a user-readable string so the customer
        // sees a clear reason when super-admin or owner disables the
        // service mid-checkout.
        const code = result.code || result.error?.code;
        const codeMessages: Record<string, string> = {
          SERVICE_DISABLED:                'Courier service was just disabled platform-wide. Please try again later.',
          COMPANY_SERVICE_DISABLED:        'This company is not offering courier service right now.',
          PAYMENT_METHOD_BLOCKED_PLATFORM: 'That payment method was just disabled. Pick another method.',
          PAYMENT_METHOD_DISABLED:         'That payment method is not accepted by this company. Pick another.',
        };
        throw new Error(codeMessages[code] || result.message || 'Could not book courier');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ─── render ─────────────────────────────────────────────────────────
  return (
    <Screen>
      <Header title="Courier Booking" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <CountryBadge />
        {/* Vehicle picker */}
        <Text style={styles.sectionTitle}>Vehicle</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingRight: Spacing.md}}>
          {VEHICLE_TYPES.map(v => {
            const active = vehicleType === v.key;
            return (
              <TouchableOpacity
                key={v.key}
                style={[styles.vehicleCard, active && styles.vehicleCardActive]}
                onPress={() => setVehicleType(v.key)}
                activeOpacity={0.85}>
                <Icon name={v.icon} size={26} color={active ? '#FFF' : Colors.dark.text} />
                <Text style={[styles.vehicleLabel, active && {color: '#FFF'}]}>{v.label}</Text>
                <Text style={[styles.vehicleHint, active && {color: 'rgba(255,255,255,0.85)'}]}>{v.hint}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Stops */}
        <Text style={styles.sectionTitle}>Stops</Text>
        {stops.map((stop, idx) => {
          const isPickup = idx === 0;
          const isFinal = idx === stops.length - 1;
          const isMiddle = !isPickup && !isFinal;
          const stopColor = isPickup ? Colors.dark.success : isFinal ? Colors.dark.error : Colors.dark.warning;
          return (
            <React.Fragment key={stop.id}>
              <Card style={styles.stopCard}>
                <View style={styles.stopHeader}>
                  <View style={[styles.stopBullet, {backgroundColor: stopColor}]} />
                  <Text style={styles.stopLabel}>
                    {isPickup ? 'Pickup' : isFinal ? 'Final drop-off' : `Stop ${idx}`}
                  </Text>
                  {isMiddle && (
                    <TouchableOpacity onPress={() => removeStop(stop.id)} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                      <Icon name="close" size={18} color={Colors.dark.textMuted} />
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity onPress={() => openAddressPicker(stop.id)} style={styles.addressBtn}>
                  <Icon name="search" size={16} color={Colors.dark.textSecondary} />
                  <Text
                    style={[styles.addressText, !stop.address && {color: Colors.dark.textMuted}]}
                    numberOfLines={2}>
                    {stop.address || 'Search for address'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.fieldRow}>
                  <TextInput
                    style={[styles.input, {flex: 1, marginRight: Spacing.sm}]}
                    placeholder={isPickup ? 'Sender name' : 'Recipient name'}
                    placeholderTextColor={Colors.dark.textMuted}
                    value={stop.contactName}
                    onChangeText={t => updateStop(stop.id, {contactName: t})}
                  />
                  <TextInput
                    style={[styles.input, {flex: 1}]}
                    placeholder="Phone"
                    placeholderTextColor={Colors.dark.textMuted}
                    keyboardType="phone-pad"
                    value={stop.contactPhone}
                    onChangeText={t => updateStop(stop.id, {contactPhone: t})}
                  />
                </View>

                {!isPickup && (
                  <>
                    <TextInput
                      style={[styles.input, {marginTop: Spacing.sm}]}
                      placeholder="What's inside? e.g. Documents, Box of mugs"
                      placeholderTextColor={Colors.dark.textMuted}
                      value={stop.parcelDesc}
                      onChangeText={t => updateStop(stop.id, {parcelDesc: t})}
                    />
                    <View style={styles.fieldRow}>
                      <TextInput
                        style={[styles.input, {width: 110, marginRight: Spacing.sm}]}
                        placeholder="Weight kg"
                        placeholderTextColor={Colors.dark.textMuted}
                        keyboardType="decimal-pad"
                        value={stop.weightKg}
                        onChangeText={t => updateStop(stop.id, {weightKg: t.replace(/[^0-9.]/g, '')})}
                      />
                      <TouchableOpacity
                        onPress={() => updateStop(stop.id, {proofRequired: !stop.proofRequired})}
                        style={[styles.proofBtn, stop.proofRequired && styles.proofBtnActive]}>
                        <Icon
                          name={stop.proofRequired ? 'check-circle' : 'verified-user'}
                          size={16}
                          color={stop.proofRequired ? '#FFF' : Colors.dark.textSecondary}
                        />
                        <Text style={[styles.proofText, stop.proofRequired && {color: '#FFF'}]}>Photo proof</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </Card>

              {!isFinal && (
                <View style={styles.connectorLine}>
                  <View style={styles.dashedLine} />
                </View>
              )}
            </React.Fragment>
          );
        })}

        {stops.length < 6 && (
          <TouchableOpacity style={styles.addStopBtn} onPress={addStop}>
            <Icon name="add-circle-outline" size={20} color={Colors.dark.primary} />
            <Text style={styles.addStopText}>Add another stop</Text>
          </TouchableOpacity>
        )}

        {/* Special handling */}
        <Card style={styles.toggleCard}>
          <View style={styles.toggleRow}>
            <View style={{flex: 1}}>
              <Text style={styles.toggleLabel}>Fragile cargo</Text>
              <Text style={styles.toggleDesc}>Driver will handle with extra care</Text>
            </View>
            <Switch
              value={fragile}
              onValueChange={setFragile}
              trackColor={{false: Colors.dark.surfaceElevated, true: Colors.dark.primary}}
              thumbColor="#FFFFFF"
            />
          </View>
          <Divider spacing={Spacing.sm} />
          <View style={styles.toggleRow}>
            <View style={{flex: 1}}>
              <Text style={styles.toggleLabel}>Return to sender</Text>
              <Text style={styles.toggleDesc}>Bring parcel back if undeliverable</Text>
            </View>
            <Switch
               value={returnToSender}
               onValueChange={setReturnToSender}
              trackColor={{false: Colors.dark.surfaceElevated, true: Colors.dark.primary}}
              thumbColor="#FFFFFF"
            />
          </View>
        </Card>

        {/* Fare estimate */}
        <Card style={styles.fareCard}>
          <View style={styles.fareRow}>
            <View style={{flex: 1}}>
              <Text style={styles.fareLabel}>Estimated Fare</Text>
              <Text style={styles.fareAmount}>
                {estimating ? '…' : fareEstimate ? `$${fareEstimate.fare.toFixed(2)}` : 'Pick stops'}
              </Text>
            </View>
            <View style={styles.fareDivider} />
            <View style={{flex: 1}}>
              <Text style={styles.fareLabel}>Duration</Text>
              <Text style={styles.fareAmount}>
                {estimating ? '…' : fareEstimate ? `${fareEstimate.minutes} min` : '—'}
              </Text>
            </View>
            <View style={styles.fareDivider} />
            <View style={{flex: 1}}>
              <Text style={styles.fareLabel}>Stops</Text>
              <Text style={styles.fareAmount}>{stops.length}</Text>
            </View>
          </View>
          {totalWeight > 0 && (
            <Text style={styles.fareFooter}>Total weight {totalWeight.toFixed(1)} kg</Text>
          )}
        </Card>

        {/* Payment chooser — limited to whichever methods super-admin
            allowed for COURIER orders. Cash is hidden by default. The
            wallet row also shows the live balance and disables itself
            when the balance is below the courier fare. Auto-snaps back
            to CARD if the user picks wallet then exceeds it. */}
        <Text style={styles.sectionTitle}>Payment method</Text>
        <Card style={styles.payInfoCard}>
          {(['CARD', 'WALLET', 'CASH'] as const).map(m => {
            const allowedByPolicy =
              m === 'CARD'   ? allowedPay.card
              : m === 'WALLET' ? allowedPay.wallet
              : allowedPay.cash;
            if (!allowedByPolicy) return null;
            const active = paymentMethod === m;
            const fareNow = fareEstimate?.fare || 0;
            const insufficient = m === 'WALLET' && walletBalance != null && fareNow > 0 && walletBalance + 1e-6 < fareNow;
            const icon = m === 'CARD' ? 'credit-card' : m === 'WALLET' ? 'account-balance-wallet' : 'attach-money';
            const label = m === 'CARD' ? 'Card on file' : m === 'WALLET' ? 'In-app wallet' : 'Cash';
            const sub = m === 'WALLET' && walletBalance != null
              ? insufficient
                ? `${walletCurrency} ${walletBalance.toFixed(2)} — top up ${walletCurrency} ${(fareNow - walletBalance).toFixed(2)} first`
                : `${walletCurrency} ${walletBalance.toFixed(2)} available`
              : m === 'CARD'
                ? 'Charged when the booking is confirmed.'
              : m === 'WALLET'
                ? 'Pay from your wallet balance.'
              : 'Hand cash to the driver on delivery.';
            return (
              <TouchableOpacity
                key={m}
                disabled={insufficient}
                onPress={() => setPaymentMethod(m)}
                activeOpacity={0.85}
                style={[
                  styles.payChoiceRow,
                  active && !insufficient && styles.payChoiceRowActive,
                  insufficient && {opacity: 0.55},
                ]}>
                <View style={[styles.payInfoIcon, active && !insufficient && {backgroundColor: 'rgba(16,185,129,0.18)'}]}>
                  <Icon name={icon} size={20} color={active && !insufficient ? '#10B981' : Colors.dark.primary} />
                </View>
                <View style={{flex: 1}}>
                  <Text style={styles.payInfoTitle}>{label}</Text>
                  <Text style={[styles.payInfoSub, insufficient && {color: '#EF4444'}]}>{sub}</Text>
                </View>
                <View style={[styles.radioOuter, active && !insufficient && styles.radioOuterActive]}>
                  {active && !insufficient && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </Card>

        <Button
          title={submitting ? 'Booking…' : 'Book Courier'}
          onPress={handleBook}
          disabled={submitting}
          style={{marginTop: Spacing.lg}}
        />
      </ScrollView>

      <PaymentConfirmSheet
        visible={payOpen}
        onCancel={() => setPayOpen(false)}
        onConfirm={confirmAndBook}
        total={fareEstimate?.fare || 0}
        currency="$"
        title="Confirm courier booking"
        subtitle={`${stops.length} stop${stops.length === 1 ? '' : 's'} · ${vehicleType.toLowerCase()}`}
        paymentMethod={paymentMethod}
        walletBalance={paymentMethod === 'WALLET' ? walletBalance : null}
        lineItems={[
          {label: 'Stops',    value: String(stops.length)},
          {label: 'Vehicle',  value: VEHICLE_TYPES.find(v => v.key === vehicleType)?.label || vehicleType},
          ...(fareEstimate?.minutes ? [{label: 'Estimated time', value: `${fareEstimate.minutes} min`}] : []),
          ...(totalWeight > 0      ? [{label: 'Total weight',   value: `${totalWeight.toFixed(1)} kg`}] : []),
        ]}
      />
    </Screen>
  );
};

// "Ordering in <country>" auto-detected pill, mirrors the food checkout.
const CountryBadge: React.FC = () => {
  const {country} = useCurrentCountry();
  if (!country?.countryCode) return null;
  return (
    <View style={{
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: 'rgba(59,130,246,0.10)',
      borderWidth: 1,
      borderColor: 'rgba(59,130,246,0.25)',
      marginBottom: Spacing.sm,
    }}>
      <Icon name="public" size={12} color={Colors.dark.primary} />
      <Text style={{fontSize: 11, fontWeight: '600', color: Colors.dark.primary}}>
        Booking in {country.countryName || country.countryCode} · {country.currency}
      </Text>
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  sectionTitle: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
  },

  vehicleCard: {
    width: 132,
    padding: Spacing.md,
    marginRight: Spacing.sm,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  vehicleCardActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  vehicleLabel: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    marginTop: 8,
  },
  vehicleHint: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: 2,
  },

  stopCard: {marginBottom: 0, padding: Spacing.lg},
  stopHeader: {flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md},
  stopBullet: {width: 12, height: 12, borderRadius: 6, marginRight: Spacing.sm},
  stopLabel: {...Typography.titleSmall, color: Colors.dark.text, flex: 1},

  addressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  addressText: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    marginLeft: Spacing.sm,
    flex: 1,
  },

  fieldRow: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  proofBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm + 2,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  proofBtnActive: {backgroundColor: Colors.dark.primary, borderColor: Colors.dark.primary},
  proofText: {...Typography.labelMedium, color: Colors.dark.textSecondary, marginLeft: 6},

  connectorLine: {alignItems: 'center', height: 18, justifyContent: 'center'},
  dashedLine: {width: 2, height: 18, backgroundColor: Colors.dark.border},

  addStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.dark.border,
  },
  addStopText: {...Typography.labelMedium, color: Colors.dark.primary, marginLeft: Spacing.sm},

  toggleCard: {marginVertical: Spacing.md, padding: Spacing.lg},
  toggleRow: {flexDirection: 'row', alignItems: 'center'},
  toggleLabel: {...Typography.bodyMedium, color: Colors.dark.text},
  toggleDesc: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  fareCard: {
    backgroundColor: Colors.dark.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginVertical: Spacing.md,
  },
  fareRow: {flexDirection: 'row', alignItems: 'center'},
  fareDivider: {width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: Spacing.md},
  fareLabel: {...Typography.bodySmall, color: 'rgba(255,255,255,0.7)'},
  fareAmount: {...Typography.titleMedium, color: '#FFFFFF', marginTop: 2},
  fareFooter: {...Typography.bodySmall, color: 'rgba(255,255,255,0.85)', marginTop: 8},

  paymentRow: {flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md},
  payPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  payPillActive: {backgroundColor: Colors.dark.primary, borderColor: Colors.dark.primary},
  payPillText: {...Typography.labelMedium, color: Colors.dark.textSecondary, marginLeft: Spacing.sm},

  // Static info row — no tap affordance. Sits inside the existing Card
  // wrapper so it reads as a labelled fact, not a clickable choice.
  payInfoCard: {marginBottom: Spacing.md, padding: Spacing.md},
  payInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  payInfoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(59,130,246,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payInfoTitle: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    fontWeight: '600',
  },
  payInfoSub: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: 2,
  },
  payChoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginBottom: 8,
  },
  payChoiceRowActive: {
    borderColor: 'rgba(16,185,129,0.55)',
    backgroundColor: 'rgba(16,185,129,0.07)',
  },
  radioOuter: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  radioOuterActive: {borderColor: '#10B981'},
  radioInner: {width: 10, height: 10, borderRadius: 5, backgroundColor: '#10B981'},
});

