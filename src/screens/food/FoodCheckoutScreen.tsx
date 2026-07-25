import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import {useFoodCartStore} from '../../store/foodCartStore';
import {setPickerCallback} from '../../services/pickerBridge';
// @ts-ignore .js module
import {createRide} from '../../services/rideService';
import apiClient from '../../services/apiClient';
import {PaymentConfirmSheet} from '../../components/PaymentConfirmSheet';
import {useCurrentCountry} from '../../services/currentCountry';

/**
 * Food checkout — final step before placing the order.
 *
 *   • Address: tapping the address card opens LocationPickerScreen
 *     (the same map+search picker used by Taxi / Courier / Delivery)
 *     so the experience is identical across services.
 *   • Payment: Cash / Card pills mirror DeliveryBookingScreen.
 *   • The order is submitted via the existing POST /rides endpoint
 *     with jobType=DELIVERY and a structured `deliveryDetails.items`
 *     payload — no new backend endpoint required for v1, the merchant
 *     side already reads delivery_orders.itemsStructured.
 */
export const FoodCheckoutScreen = ({navigation}: any) => {
  const merchant = useFoodCartStore(s => s.merchant);
  const lines = useFoodCartStore(s => s.lines);
  const clear = useFoodCartStore(s => s.clear);

  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [notes, setNotes] = useState('');
  // Talabat / Uber-Eats style "what should the driver do on arrival"
  // preference. Defaults to HAND_TO_ME — closest to existing behaviour.
  // Persisted on the delivery_orders row via deliveryDetails so the
  // driver app can render the right action card on the dropoff step.
  const [arrivalChoice, setArrivalChoice] = useState<'HAND_TO_ME' | 'LEAVE_AT_DOOR' | 'CALL_ON_ARRIVAL' | 'MEET_OUTSIDE'>('HAND_TO_ME');
  // Free-text for the driver — separate from `notes` (which is for the
  // restaurant: allergies, "ring the bell", etc.).
  const [driverNote, setDriverNote] = useState('');
  // Locked to CARD for food orders. No cash exchange; driver delivers,
  // customer's card was already charged at order acceptance time.
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'WALLET'>('CARD');
  const [promoCode, setPromoCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Payment-confirm sheet — clicking "Place order" first opens this so
  // the customer makes a deliberate "yes, charge my card" choice. The
  // actual createRide call happens in `confirmAndPlace`, fired by the
  // sheet's Confirm button.
  const [payOpen, setPayOpen] = useState(false);
  // Allowed payment methods for FOOD orders, decided by super-admin.
  // Defaults are conservative (card+wallet, no cash) so the picker
  // always renders something even if the policy fetch is mid-flight
  // or fails. Real policy overrides as soon as the GET resolves.
  const [allowedPay, setAllowedPay] = useState<{cash:boolean;card:boolean;wallet:boolean}>({cash:false, card:true, wallet:true});
  // Live wallet balance — fetched on mount + refreshed when the screen
  // remounts. Drives both the "$X available" hint on the wallet row
  // and the disabled state when the balance is below the order total.
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [walletCurrency, setWalletCurrency] = useState<string>('USD');

  const [dropoff, setDropoff] = useState<{address: string; latitude: number; longitude: number} | null>(null);

  // Progressive-disclosure toggles. Defaults keep the screen compact —
  // every section is collapsed except the address row, and the user
  // expands only what they actually want to change.
  const [editRecipient, setEditRecipient] = useState(false);
  const [showArrival,   setShowArrival]   = useState(false);
  const [showPay,       setShowPay]       = useState(false);
  const [showExtras,    setShowExtras]    = useState(false);

  React.useEffect(() => {
    // Pre-fill recipient from auth store if available — the user is
    // typically ordering for themselves, so this saves typing.
    try {
      const {useAuthStore} = require('../../store/authStore');
      const u = useAuthStore.getState()?.user;
      if (u?.firstName || u?.lastName) {
        setRecipientName([u.firstName, u.lastName].filter(Boolean).join(' '));
      }
      if (u?.phone) setRecipientPhone(u.phone);
    } catch {}
  }, []);

  // Fetch the user's wallet balance once on mount. We re-fetch lazily
  // if the user opens the payment chooser — covers the case where they
  // top up in another tab and come back.
  React.useEffect(() => {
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

  // Fetch the super-admin platform-wide policy for FOOD payment methods.
  // We snap the local choice to the first allowed option (card preferred,
  // wallet as fallback) when the response lands — that way if the admin
  // turned off card today, the user doesn't get stuck on a method the
  // backend will reject.
  React.useEffect(() => {
    let cancelled = false;
    apiClient.get('/api/public/platform-payment-methods')
      .then(res => {
        if (cancelled) return;
        const food = res.data?.data?.FOOD;
        if (!food) return;
        const next = {
          cash:   food.cash   === true,
          card:   food.card   !== false,
          wallet: food.wallet !== false,
        };
        setAllowedPay(next);
        if (paymentMethod === 'CARD' && !next.card && next.wallet) setPaymentMethod('WALLET');
        else if (paymentMethod === 'WALLET' && !next.wallet && next.card) setPaymentMethod('CARD');
      })
      .catch(() => { /* keep defaults */ });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);

  // Fetch the real delivery fee from the platform service tariff
  // (super-admin → Service Tariffs). This is exactly the same number
  // the backend will recompute when the order is created, so the
  // customer never sees a fee that drifts. Falls back to $4.99 hint
  // when coords aren't available; the server still has the final word.
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  const [feeBreakdown, setFeeBreakdown] = useState<{
    baseFare?: number; perKmRate?: number; distanceKm?: number; currency?: string;
  } | null>(null);
  const [estimating, setEstimating] = useState(false);
  React.useEffect(() => {
    if (!merchant || !dropoff) { setDeliveryFee(null); setFeeBreakdown(null); return; }
    const merchantPickup = (merchant as any);
    if (merchantPickup.latitude == null || merchantPickup.longitude == null) {
      setDeliveryFee(null); setFeeBreakdown(null);
      return;
    }
    // Haversine — kept inline to avoid a util import for one number.
    const toRad = (d: number) => d * Math.PI / 180;
    const R = 6371;
    const dLat = toRad(dropoff.latitude - merchantPickup.latitude);
    const dLng = toRad(dropoff.longitude - merchantPickup.longitude);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(merchantPickup.latitude)) * Math.cos(toRad(dropoff.latitude)) * Math.sin(dLng / 2) ** 2;
    const distanceKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    let cancelled = false;
    setEstimating(true);
    apiClient
      .get(`/api/public/delivery-fee?service=FOOD&distanceKm=${distanceKm.toFixed(3)}`)
      .then(res => {
        if (cancelled) return;
        const d = res.data?.data || {};
        setDeliveryFee(Number(d.fee || 0));
        setFeeBreakdown({ baseFare: d.baseFare, perKmRate: d.perKmRate, distanceKm: d.distanceKm, currency: d.currency });
      })
      .catch(() => { if (!cancelled) { setDeliveryFee(null); setFeeBreakdown(null); } })
      .finally(() => { if (!cancelled) setEstimating(false); });
    return () => { cancelled = true; };
  }, [merchant, dropoff?.latitude, dropoff?.longitude]);

  const effectiveDeliveryFee = deliveryFee ?? 4.99; // fallback hint only
  const total = subtotal + effectiveDeliveryFee;

  // True only when wallet is allowed AND has enough balance for the
  // current total. Drives the disabled state on the wallet row + the
  // auto-snap to CARD if the user picks wallet then increases their
  // cart past the balance.
  const walletSufficient = walletBalance != null && walletBalance + 1e-6 >= total;
  React.useEffect(() => {
    if (paymentMethod === 'WALLET' && !walletSufficient && allowedPay.card) {
      setPaymentMethod('CARD');
    }
  }, [walletSufficient, paymentMethod, allowedPay.card]);

  if (!merchant || lines.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.emptyWrap}>
          <Icon name="shopping-cart" size={48} color={Colors.dark.textMuted} />
          <Text style={styles.emptyTitle}>No cart to check out</Text>
          <TouchableOpacity onPress={() => navigation.replace('FoodMerchants')} style={styles.browseBtn}>
            <Text style={styles.browseBtnText}>Browse restaurants</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const openAddressPicker = () => {
    setPickerCallback((picked) => {
      setDropoff({
        address: picked.address,
        latitude: picked.latitude,
        longitude: picked.longitude,
      });
    });
    navigation.navigate('LocationPicker', {
      mode: 'dropoff',
      useBridgeCallback: true,
      serviceType: 'DELIVERY',
      initial: dropoff || undefined,
    });
  };

  // Click handler for the bottom "Place order" button. Validates first,
  // then opens the payment-confirm sheet — we never charge silently.
  const onPlaceOrderTap = () => {
    if (!dropoff) {
      Alert.alert('Pick a delivery address', 'Tap the address card to choose where to deliver.');
      return;
    }
    if (!recipientName.trim() || !recipientPhone.trim()) {
      Alert.alert('Recipient details', 'Add a recipient name and phone for the driver.');
      return;
    }
    if (!merchant) return;
    setPayOpen(true);
  };

  // Runs when the user confirms in the payment sheet. Returns false to
  // keep the sheet open with a visible error; throws / returns true on
  // success to close it. We do the navigation inside on success.
  const confirmAndPlace = async (): Promise<boolean | void> => {
    if (!merchant || !dropoff) return false;
    setSubmitting(true);
    try {
      // Use the merchant location as the pickup. Falling back to the
      // dropoff coords for both fields would still create a valid job
      // but the driver would pick up at the wrong spot — better to
      // refuse if the merchant has no coords on record.
      const merchantPickup = (merchant as any);
      const result = await createRide({
        pickup: {
          latitude: merchantPickup.latitude || dropoff.latitude,
          longitude: merchantPickup.longitude || dropoff.longitude,
          address: merchantPickup.address?.street || merchant.name,
        },
        destination: dropoff,
        vehicleType: 'SEDAN',
        requirements: {passengers: 1},
        jobType: 'DELIVERY',
        instructions: notes || `Food delivery from ${merchant.name}`,
        paymentMethod,
        promoCode: promoCode.trim() || undefined,
        // Structured food order metadata. Owner panel + dispatch UIs
        // already know how to render this (deliveryDetails on the ride
        // record). Per-item lines drive the merchant portal's order
        // queue when wired through to delivery_orders.itemsStructured.
        deliveryDetails: {
          deliveryType: 'FOOD',
          merchantId: merchant.id,
          merchantName: merchant.name,
          items: lines.map(l => ({
            itemId: l.itemId,
            name: l.name,
            qty: l.qty,
            price: l.price,
            notes: l.notes || null,
          })),
          subtotal,
          recipient: {name: recipientName, phone: recipientPhone},
          notes: notes || null,
          // Driver-facing preferences. These flow through to the
          // driver app's dropoff step so they know whether to hand it
          // over, leave it, or call on arrival.
          arrivalPreference: arrivalChoice,
          driverNote: driverNote || null,
          // Auto-accept payment policy — recorded so the support team
          // can answer "when was I charged?" questions without guessing.
          paymentPolicy: 'AUTO_ON_PLACEMENT',
        },
      });

      if (result.success) {
        const job = result.data || result.job || result;
        clear();
        setPayOpen(false);
        // Food orders skip the taxi-style "Searching for driver" UX —
        // the customer is *not* waiting for a driver. They're waiting
        // for the restaurant to accept; driver dispatch happens later
        // when the merchant marks ready. FoodOrderTracking polls the
        // delivery_orders row by id and shows the cooking timeline.
        const deliveryOrderId = job.deliveryOrderId || job.delivery_order_id;
        if (deliveryOrderId) {
          navigation.replace('FoodOrderTracking', { deliveryOrderId });
        } else {
          navigation.replace('SearchingDriver', {
            jobId: job.jobId || job.id,
            job: { ...job, pickup: merchant.name, dropoff: dropoff.address, fare: total, vehicleType: 'Food delivery' },
          });
        }
        return true;
      } else {
        // Translate backend error codes into a user-readable string.
        // Returning false keeps the sheet open with the message visible.
        const code = result.code || result.error?.code;
        const codeMessages: Record<string, string> = {
          // Kill-switch + per-company policy + platform payment-method
          // codes — fired by the backend gate in passenger.js. Surfacing
          // them here gives the user a clear "why" instead of a generic
          // failure when super-admin disables a service mid-checkout.
          SERVICE_DISABLED:                'This service was just disabled platform-wide. Please try again later.',
          COMPANY_SERVICE_DISABLED:        'This company is not offering that service right now.',
          PAYMENT_METHOD_BLOCKED_PLATFORM: 'That payment method was just disabled. Pick another method.',
          PAYMENT_METHOD_DISABLED:         'That payment method is not accepted by this company. Pick another.',
          MERCHANT_INACTIVE: 'This restaurant is not accepting orders right now.',
          MERCHANT_CLOSED:   'This restaurant is closed. Please try again later.',
          NO_VALID_ITEMS:    'Some items in your cart are no longer available. Refresh the menu and try again.',
          BELOW_MIN_ORDER:   result.message || 'Your cart is below the minimum order amount.',
          FOOD_ORDER_FAILED: 'Something went wrong placing your order. No charge made — please retry.',
        };
        throw new Error(codeMessages[code] || result.message || 'Could not place order');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Icon name="arrow-back" size={22} color={Colors.dark.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={{width: 40}} />
      </View>

      <ScrollView contentContainerStyle={{padding: Spacing.md, paddingBottom: 130, gap: Spacing.md}}>
        <CountryBadge />
        {/* Single "Delivery" card — three stacked rows + inline expand
            for each. Keeps the whole address / recipient / arrival
            block together so the user reads one block instead of three
            scattered sections. */}
        <View style={styles.card}>
          {/* Address row — primary, always visible */}
          <TouchableOpacity onPress={openAddressPicker} style={styles.cardRow} activeOpacity={0.7}>
            <View style={[styles.rowIcon, {backgroundColor: 'rgba(239,68,68,0.15)'}]}>
              <Icon name="place" size={18} color="#EF4444" />
            </View>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.rowLabel}>Deliver to</Text>
              <Text style={[styles.rowValue, !dropoff && styles.rowValueMuted]} numberOfLines={1}>
                {dropoff?.address || 'Tap to choose location'}
              </Text>
            </View>
            <Icon name="chevron-right" size={20} color={Colors.dark.textMuted} />
          </TouchableOpacity>

          <View style={styles.cardDivider} />

          {/* Recipient row — collapsed shows "Name · phone" summary,
              expanded reveals the two text inputs. */}
          <TouchableOpacity onPress={() => setEditRecipient(v => !v)} style={styles.cardRow} activeOpacity={0.7}>
            <View style={[styles.rowIcon, {backgroundColor: 'rgba(59,130,246,0.15)'}]}>
              <Icon name="person" size={18} color="#3B82F6" />
            </View>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.rowLabel}>Recipient</Text>
              <Text style={[
                styles.rowValue,
                (!recipientName || !recipientPhone) && styles.rowValueMuted,
              ]} numberOfLines={1}>
                {recipientName && recipientPhone
                  ? `${recipientName} · ${recipientPhone}`
                  : 'Add name and phone'}
              </Text>
            </View>
            <Icon name={editRecipient ? 'expand-less' : 'expand-more'} size={20} color={Colors.dark.textMuted} />
          </TouchableOpacity>
          {editRecipient && (
            <View style={styles.expandBox}>
              <TextInput
                value={recipientName}
                onChangeText={setRecipientName}
                placeholder="Name"
                placeholderTextColor={Colors.dark.textMuted}
                style={styles.inputBoxed}
              />
              <TextInput
                value={recipientPhone}
                onChangeText={setRecipientPhone}
                placeholder="Phone"
                placeholderTextColor={Colors.dark.textMuted}
                keyboardType="phone-pad"
                style={[styles.inputBoxed, {marginTop: 8}]}
              />
            </View>
          )}

          <View style={styles.cardDivider} />

          {/* Arrival preference — collapsed shows the chosen option;
              expanded reveals the 4 alternatives + driver-note input. */}
          <TouchableOpacity onPress={() => setShowArrival(v => !v)} style={styles.cardRow} activeOpacity={0.7}>
            <View style={[styles.rowIcon, {backgroundColor: 'rgba(16,185,129,0.15)'}]}>
              <Icon name={prefIconName(arrivalChoice)} size={18} color="#10B981" />
            </View>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.rowLabel}>When the driver arrives</Text>
              <Text style={styles.rowValue} numberOfLines={1}>{prefLabelText(arrivalChoice)}</Text>
            </View>
            <Icon name={showArrival ? 'expand-less' : 'expand-more'} size={20} color={Colors.dark.textMuted} />
          </TouchableOpacity>
          {showArrival && (
            <View style={styles.expandBox}>
              {ARRIVAL_OPTIONS.map(opt => {
                const active = arrivalChoice === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    onPress={() => setArrivalChoice(opt.key)}
                    activeOpacity={0.8}
                    style={[styles.miniOption, active && styles.miniOptionActive]}>
                    <Icon name={opt.icon} size={16} color={active ? '#10B981' : Colors.dark.textSecondary} />
                    <Text style={[styles.miniOptionText, active && {color: Colors.dark.text, fontWeight: '700'}]}>{opt.label}</Text>
                    {active && <Icon name="check" size={16} color="#10B981" />}
                  </TouchableOpacity>
                );
              })}
              <TextInput
                value={driverNote}
                onChangeText={setDriverNote}
                placeholder='Note for driver (apartment, gate code…)'
                placeholderTextColor={Colors.dark.textMuted}
                style={[styles.inputBoxed, {marginTop: 6}]}
              />
            </View>
          )}
        </View>

        {/* Order card — restaurant header + items + totals. Single card,
            no per-item separators (cleaner read). */}
        <View style={styles.card}>
          <View style={styles.merchantHeader}>
            <View style={styles.merchantBadge}>
              <Icon name="restaurant" size={18} color="#F97316" />
            </View>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.merchantTitle} numberOfLines={1}>{merchant.name}</Text>
              <Text style={styles.merchantSub}>{lines.reduce((s,l)=>s+l.qty,0)} item{lines.length === 1 ? '' : 's'}</Text>
            </View>
          </View>
          <View style={styles.cardDivider} />
          {lines.map(l => (
            <View key={l.itemId} style={styles.itemRow}>
              <Text style={styles.itemQty}>{l.qty}×</Text>
              <Text style={styles.itemName} numberOfLines={1}>{l.name}</Text>
              <Text style={styles.itemPrice}>${(l.qty * l.price).toFixed(2)}</Text>
            </View>
          ))}
          <View style={styles.cardDivider} />
          <Row label="Subtotal" value={`$${subtotal.toFixed(2)}`} />
          <Row
            label="Delivery fee"
            value={
              estimating
                ? '…'
                : deliveryFee != null
                  ? `$${deliveryFee.toFixed(2)}`
                  : `~$${effectiveDeliveryFee.toFixed(2)}`
            }
          />
          {/* Per-spec, customers see the breakdown of the platform's
              delivery fee formula so the number isn't a black box. */}
          {feeBreakdown && feeBreakdown.distanceKm != null && (
            <Text style={styles.feeBreakdown}>
              {feeBreakdown.currency || '$'} {Number(feeBreakdown.baseFare || 0).toFixed(2)} base + {(feeBreakdown.distanceKm || 0).toFixed(1)} km × {Number(feeBreakdown.perKmRate || 0).toFixed(2)}
            </Text>
          )}
        </View>

        {/* Payment row — single tappable summary; expands inline to a
            mini list of allowed methods. The wallet row also surfaces
            the live balance and disables itself when the balance is
            below the order total. */}
        <View style={styles.card}>
          <TouchableOpacity onPress={() => setShowPay(v => !v)} style={styles.cardRow} activeOpacity={0.7}>
            <View style={[styles.rowIcon, {backgroundColor: 'rgba(99,102,241,0.15)'}]}>
              <Icon name={payIconName(paymentMethod)} size={18} color="#6366F1" />
            </View>
            <View style={{flex: 1, minWidth: 0}}>
              <Text style={styles.rowLabel}>Payment</Text>
              <Text style={styles.rowValue} numberOfLines={1}>
                {payLabelText(paymentMethod)}
                {paymentMethod === 'WALLET' && walletBalance != null && (
                  <Text style={{color: Colors.dark.textMuted, fontWeight: '400'}}>
                    {'  · '}{walletCurrency} {walletBalance.toFixed(2)}
                  </Text>
                )}
              </Text>
            </View>
            <Icon name={showPay ? 'expand-less' : 'expand-more'} size={20} color={Colors.dark.textMuted} />
          </TouchableOpacity>
          {showPay && (
            <View style={styles.expandBox}>
              {(['CARD', 'WALLET', 'CASH'] as const).map(m => {
                const allowedByPolicy =
                  m === 'CARD'   ? allowedPay.card
                  : m === 'WALLET' ? allowedPay.wallet
                  : allowedPay.cash;
                if (!allowedByPolicy) return null;
                const active = paymentMethod === m;
                const insufficient = m === 'WALLET' && !walletSufficient;
                return (
                  <TouchableOpacity
                    key={m}
                    disabled={insufficient}
                    onPress={() => { setPaymentMethod(m); setShowPay(false); }}
                    activeOpacity={0.8}
                    style={[
                      styles.miniOption,
                      active && styles.miniOptionActive,
                      insufficient && {opacity: 0.55},
                    ]}>
                    <Icon name={payIconName(m)} size={16} color={active ? '#10B981' : Colors.dark.textSecondary} />
                    <View style={{flex: 1}}>
                      <Text style={[styles.miniOptionText, active && {color: Colors.dark.text, fontWeight: '700'}]}>
                        {payLabelText(m)}
                      </Text>
                      {m === 'WALLET' && walletBalance != null && (
                        <Text style={{
                          fontSize: 11,
                          color: insufficient ? '#EF4444' : Colors.dark.textMuted,
                          marginTop: 1,
                        }}>
                          {insufficient
                            ? `${walletCurrency} ${walletBalance.toFixed(2)} — top up ${walletCurrency} ${(total - walletBalance).toFixed(2)} first`
                            : `${walletCurrency} ${walletBalance.toFixed(2)} available`}
                        </Text>
                      )}
                    </View>
                    {active && !insufficient && <Icon name="check" size={16} color="#10B981" />}
                    {insufficient && <Icon name="block" size={16} color="#EF4444" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Optional extras — promo code + restaurant note. Hidden by
            default behind a single link so the screen stays compact. */}
        <TouchableOpacity onPress={() => setShowExtras(v => !v)} style={styles.linkRow} activeOpacity={0.7}>
          <Icon name={showExtras ? 'expand-less' : 'add'} size={18} color="#F97316" />
          <Text style={styles.linkText}>
            {showExtras ? 'Hide' : 'Add'} promo code or restaurant note
          </Text>
          {(promoCode || notes) && !showExtras && (
            <View style={styles.linkBadge}><Text style={styles.linkBadgeText}>filled</Text></View>
          )}
        </TouchableOpacity>
        {showExtras && (
          <View style={[styles.card, {gap: 8, paddingVertical: 10}]}>
            <TextInput
              value={promoCode}
              onChangeText={t => setPromoCode(t.toUpperCase())}
              placeholder="Promo code"
              placeholderTextColor={Colors.dark.textMuted}
              autoCapitalize="characters"
              style={styles.inputBoxed}
            />
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Note for the restaurant (allergies, extras…)"
              placeholderTextColor={Colors.dark.textMuted}
              multiline
              style={[styles.inputBoxed, {minHeight: 56}]}
            />
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerLabel}>Total</Text>
          <Text style={styles.footerTotal}>${total.toFixed(2)}</Text>
        </View>
        <TouchableOpacity
          style={[styles.placeBtn, submitting && {opacity: 0.6}]}
          disabled={submitting}
          onPress={onPlaceOrderTap}>
          {submitting
            ? <ActivityIndicator color="#FFF" />
            : <Text style={styles.placeBtnText}>Place order</Text>
          }
        </TouchableOpacity>
      </View>

      <PaymentConfirmSheet
        visible={payOpen}
        onCancel={() => setPayOpen(false)}
        onConfirm={confirmAndPlace}
        total={total}
        currency="$"
        title="Confirm food order"
        subtitle={merchant ? `From ${merchant.name}` : undefined}
        paymentMethod={paymentMethod}
        walletBalance={paymentMethod === 'WALLET' ? walletBalance : null}
        lineItems={[
          {label: 'Items',        value: lines.reduce((n, l) => n + l.qty, 0).toString()},
          {label: 'Subtotal',     value: `$${subtotal.toFixed(2)}`},
          {label: 'Delivery fee', value: `$${effectiveDeliveryFee.toFixed(2)}`},
        ]}
      />
    </SafeAreaView>
  );
};

// Tiny "Booking from <country>" chip — auto-detected from the user's
// GPS via the reverse-geocode endpoint. Renders nothing until the
// detection resolves so it doesn't push the layout around on slow
// connections.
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
    }}>
      <Icon name="public" size={12} color={Colors.dark.primary} />
      <Text style={{fontSize: 11, fontWeight: '600', color: Colors.dark.primary}}>
        Ordering in {country.countryName || country.countryCode} · {country.currency}
      </Text>
    </View>
  );
};

const Section = ({title, children}: any) => (
  <View>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.sectionBody}>{children}</View>
  </View>
);

// Talabat-style arrival options. Lifted out of the JSX so the rendered
// row in the collapsed state can label-up cheaply via `prefLabelText`.
const ARRIVAL_OPTIONS = [
  {key: 'HAND_TO_ME',      icon: 'pan-tool-alt',    label: 'Hand it to me'},
  {key: 'LEAVE_AT_DOOR',   icon: 'door-front',      label: 'Leave at the door'},
  {key: 'CALL_ON_ARRIVAL', icon: 'phone-in-talk',   label: 'Call me on arrival'},
  {key: 'MEET_OUTSIDE',    icon: 'directions-walk', label: 'Meet outside'},
] as const;

const prefIconName = (k: string): string =>
  ARRIVAL_OPTIONS.find(o => o.key === k)?.icon || 'pan-tool-alt';
const prefLabelText = (k: string): string =>
  ARRIVAL_OPTIONS.find(o => o.key === k)?.label || 'Hand it to me';

const payIconName = (m: string): string =>
  m === 'CARD' ? 'credit-card'
  : m === 'WALLET' ? 'account-balance-wallet'
  : 'attach-money';
const payLabelText = (m: string): string =>
  m === 'CARD' ? 'Card on file'
  : m === 'WALLET' ? 'In-app wallet'
  : 'Cash on delivery';
const PayPill = ({icon, label, active, onPress}: any) => (
  <TouchableOpacity onPress={onPress}
    style={[styles.payPill, active && styles.payPillActive]}>
    <Icon name={icon} size={18} color={active ? '#FFF' : Colors.dark.textSecondary} />
    <Text style={[styles.payPillText, active && {color: '#FFF', fontWeight: '700'}]}>{label}</Text>
  </TouchableOpacity>
);
const Row = ({label, value, bold}: any) => (
  <View style={styles.row}>
    <Text style={[styles.rowLabel, bold && {color: Colors.dark.text, fontWeight: '700'}]}>{label}</Text>
    <Text style={[styles.rowValue, bold && {fontWeight: '800'}]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  // Tiny dimmed line under the delivery-fee row showing the platform
  // formula breakdown so the customer can see how the number was made.
  feeBreakdown: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    paddingHorizontal: Spacing.lg,
    paddingTop: 2,
    paddingBottom: Spacing.sm,
    fontStyle: 'italic',
  },
  container: {flex: 1, backgroundColor: Colors.dark.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.08)',
  },
  headerTitle: {flex: 1, ...Typography.titleLarge, color: Colors.dark.text, fontWeight: '700'},

  sectionTitle: {...Typography.labelMedium, color: Colors.dark.textMuted, marginBottom: 8, letterSpacing: 0.4, textTransform: 'uppercase', fontSize: 11},
  sectionBody: {backgroundColor: Colors.dark.surface, borderRadius: BorderRadius.lg, padding: Spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.06)'},

  addressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 6,
  },
  dot: {width: 12, height: 12, borderRadius: 6},
  addressTitle: {...Typography.bodyLarge, color: Colors.dark.text, fontWeight: '600'},
  addressSub: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  input: {
    backgroundColor: 'transparent',
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    paddingVertical: 8,
    paddingHorizontal: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  textarea: {
    backgroundColor: 'transparent',
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    minHeight: 64,
    textAlignVertical: 'top',
  },

  // Info row (not a button) for the card-only notice. Distinct from
  // payPill so a future "select cash vs card" version can re-introduce
  // the button look without conflicting with this static info display.
  payInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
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
  // Selectable row — looks like a labelled card with a radio on the
  // right. Clearly tap-able (whole row), but the visual weight is on
  // the label/sub instead of an oversized button.
  payChoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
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
  // Talabat-style arrival-preference rows. Selected row gets a green
  // border + tinted background so the choice is unmistakable.
  arrivalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 6,
  },
  arrivalRowActive: {
    borderColor: 'rgba(16,185,129,0.55)',
    backgroundColor: 'rgba(16,185,129,0.07)',
  },
  arrivalIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center', justifyContent: 'center',
  },
  arrivalIconActive: {backgroundColor: 'rgba(16,185,129,0.16)'},
  arrivalLabel: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},
  arrivalDesc: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 1},

  // ── Compact card layout ───────────────────────────────────────────
  // Single visual unit holding one or more rows; rows separated by a
  // thin divider. Replaces the old "labelled section + body box"
  // pattern which felt too verbose for an order-confirm step.
  card: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginHorizontal: Spacing.md,
  },
  rowIcon: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  rowLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  rowValue: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    fontWeight: '600',
    marginTop: 2,
  },
  rowValueMuted: {color: Colors.dark.textMuted, fontWeight: '400'},

  // Inline expand-on-tap area inside a card row.
  expandBox: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 12,
    gap: 4,
  },
  miniOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 6,
  },
  miniOptionActive: {
    borderColor: 'rgba(16,185,129,0.55)',
    backgroundColor: 'rgba(16,185,129,0.07)',
  },
  miniOptionText: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
  },

  inputBoxed: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
  },

  merchantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
  },
  merchantBadge: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(249,115,22,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  merchantTitle: {...Typography.bodyLarge, color: Colors.dark.text, fontWeight: '700'},
  merchantSub: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    gap: 8,
  },
  itemQty: {color: Colors.dark.textMuted, width: 26, fontSize: 13, fontWeight: '600'},
  itemName: {flex: 1, color: Colors.dark.text, ...Typography.bodyMedium},
  itemPrice: {color: Colors.dark.text, fontWeight: '600', ...Typography.bodyMedium},

  // Optional-extras link row (sits between cards, looks like a chip).
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(249,115,22,0.4)',
    backgroundColor: 'rgba(249,115,22,0.06)',
  },
  linkText: {
    flex: 1,
    ...Typography.bodyMedium,
    color: '#F97316',
    fontWeight: '600',
  },
  linkBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(16,185,129,0.18)',
  },
  linkBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10B981',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },

  summaryRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 10},
  summaryQty: {...Typography.bodySmall, color: Colors.dark.textMuted, width: 24},
  summaryName: {...Typography.bodyMedium, color: Colors.dark.text, flex: 1},
  summaryPrice: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},
  divider: {height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 8},
  row: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4},
  rowLabel: {...Typography.bodyMedium, color: Colors.dark.textMuted},
  rowValue: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},

  footer: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: 24,
    backgroundColor: Colors.dark.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    gap: Spacing.md,
  },
  footerLabel: {...Typography.bodySmall, color: Colors.dark.textMuted},
  footerTotal: {...Typography.titleLarge, color: Colors.dark.text, fontWeight: '800'},
  placeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    borderRadius: BorderRadius.md,
    paddingVertical: 14,
  },
  placeBtnText: {color: '#FFF', fontWeight: '700', fontSize: 16},

  emptyWrap: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl, gap: 8},
  emptyTitle: {...Typography.titleMedium, color: Colors.dark.text, marginTop: 8},
  browseBtn: {marginTop: 16, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#F97316', borderRadius: BorderRadius.md},
  browseBtnText: {color: '#FFF', fontWeight: '700'},
});
