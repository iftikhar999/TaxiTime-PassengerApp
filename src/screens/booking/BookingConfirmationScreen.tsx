import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import Toast from 'react-native-toast-message';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';
import {useStripe} from '@stripe/stripe-react-native';
import {useAuthStore} from '../../store/authStore';

type AppliedPromo = {
  code: string;
  discount: number;
  discountType: 'PERCENTAGE' | 'FIXED';
  description?: string;
};

const FALLBACK_FARE_BREAKDOWN = {
  baseFare: 3.5,
  distance: {km: 12.4, cost: 16.2},
  time: {mins: 22, cost: 4.1},
  surge: 1.28,
  total: 25.08,
};

export const BookingConfirmationScreen = ({navigation, route}: any) => {
  const {
    company,
    pickup,
    dropoff,
    vehicleType,
    estimate,
    scheduledAt: initialScheduledAt,
    mode,
    requirements,
    serviceType = 'TAXI',
    // Owner-gated payment availability for THIS company, forwarded
    // from CompanyComparisonScreen if it had it. We re-fetch + cross-
    // reference with the super-admin's platform policy in an effect
    // below so the chip row always reflects the latest gates — the
    // route-param value is treated as a hint, not the truth.
    paymentMethods: routePaymentMethods,
  } = route.params || {};
  // Live payment-method gates. Starts permissive (mirrors the route
  // param if present, else "all on") and tightens once /platform-
  // payment-methods + /companies/:id/policy come back. Methods that
  // were disabled platform-wide or per-company drop out of the chip
  // row + can't be selected.
  const [paymentMethods, setPaymentMethods] = useState<{cash: boolean; card: boolean; wallet: boolean}>(
    routePaymentMethods || {cash: true, card: true, wallet: true},
  );
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const platformRes = await apiClient.get('/api/public/platform-payment-methods');
        const platformTaxi = platformRes.data?.data?.TAXI || {cash: true, card: true, wallet: true};
        // Per-company policy if we have a companyId — narrows the
        // platform's allow-list further.
        let companyPay = {cash: true, card: true, wallet: true};
        if (company?.id) {
          try {
            const polRes = await apiClient.get(`/api/public/companies/${company.id}/policy`);
            const pm = polRes.data?.data?.paymentMethods;
            if (pm) companyPay = pm;
          } catch (_e) { /* swallow — keep permissive */ }
        }
        // Intersect: a method is shown only if every layer (platform
        // ∩ company ∩ route-param hint) allows it.
        const route = routePaymentMethods || {cash: true, card: true, wallet: true};
        const merged = {
          cash:   !!platformTaxi.cash   && !!companyPay.cash   && !!route.cash,
          card:   !!platformTaxi.card   && !!companyPay.card   && !!route.card,
          wallet: !!platformTaxi.wallet && !!companyPay.wallet && !!route.wallet,
        };
        // Belt-and-suspenders: never lock the rider out — if the
        // intersection is empty, fall back to card-only so they can
        // still complete the booking.
        if (!merged.cash && !merged.card && !merged.wallet) merged.card = true;
        if (!cancelled) setPaymentMethods(merged);
      } catch (_e) {
        // Network blip → keep route-param hint or permissive default.
      }
    })();
    return () => { cancelled = true; };
  }, [company?.id, routePaymentMethods]);

  const [booking, setBooking] = useState(false);
  // First enabled method becomes the default selection. Owner-disabled
  // methods are removed from the chip row entirely.
  const defaultMethod: 'CASH' | 'CARD' | 'WALLET' = paymentMethods.cash
    ? 'CASH'
    : paymentMethods.card
      ? 'CARD'
      : paymentMethods.wallet
        ? 'WALLET'
        : 'CARD';
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'WALLET'>(defaultMethod);
  // Re-snap the selected method whenever the gate set changes (e.g.
  // super-admin disables cash mid-booking).
  React.useEffect(() => {
    if (paymentMethod === 'CASH'   && !paymentMethods.cash)   setPaymentMethod(paymentMethods.card ? 'CARD' : 'WALLET');
    else if (paymentMethod === 'CARD'   && !paymentMethods.card)   setPaymentMethod(paymentMethods.wallet ? 'WALLET' : 'CASH');
    else if (paymentMethod === 'WALLET' && !paymentMethods.wallet) setPaymentMethod(paymentMethods.card ? 'CARD' : 'CASH');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethods.cash, paymentMethods.card, paymentMethods.wallet]);
  // Wallet balance + currency fetched from /me/stats. We expose a
  // `refreshWallet` so we can call it when the rider returns from
  // the top-up screen — otherwise a successful top-up wouldn't show
  // up on the chip until the booking is restarted.
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletCurrency, setWalletCurrency] = useState<string>('QAR');
  const [walletLoaded, setWalletLoaded] = useState<boolean>(false);
  const refreshWallet = React.useCallback(async () => {
    try {
      const res = await apiClient.get('/api/passenger/me/stats');
      const w = res.data?.data?.wallet;
      setWalletBalance(Number(w?.balance || 0));
      setWalletCurrency(w?.currency || 'QAR');
    } catch (_err) { /* keep prior values */ }
    setWalletLoaded(true);
  }, []);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promoValidating, setPromoValidating] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  // Fare breakdown is collapsed by default — total + key facts go up
  // top so the user sees the summary first; details are one tap away.
  const [showFareDetails, setShowFareDetails] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduledAt, setScheduledAt] = useState<Date | null>(
    initialScheduledAt ? new Date(initialScheduledAt) : null,
  );
  const isScheduleMode = mode === 'schedule' || Boolean(initialScheduledAt);

  React.useEffect(() => {
    if (!pickup?.address || !dropoff?.address) {
      navigation.goBack();
    }
  }, [pickup, dropoff, navigation]);

  // Pull wallet balance on mount + every time the screen regains
  // focus (rider may have just returned from WalletScreen after a
  // top-up). Failure is non-fatal — the wallet chip falls back to
  // showing the last known balance.
  const isWalletEnabled = paymentMethods.wallet;
  React.useEffect(() => {
    if (!isWalletEnabled) { setWalletLoaded(true); return; }
    refreshWallet();
    const unsub = navigation.addListener?.('focus', refreshWallet);
    return () => { if (typeof unsub === 'function') unsub(); };
  }, [isWalletEnabled, navigation, refreshWallet]);

  const pickupAddress = pickup?.address || '';
  const dropoffAddress = dropoff?.address || '';
  const companyName = company?.name || '';
  const companyRating = company?.rating || 0;
  const vehicle = vehicleType || 'Economy';
  // The selected vehicle's hero render comes through from
  // RideRequirements via `requirements.vehicleImageUrl` (set when the
  // user picked a vehicle row). Keeping the same image across the
  // booking flow is what makes the trip feel coherent — no swapping
  // between MaterialIcons and stock photos at confirm time.
  const vehicleImageUrl: string | null = requirements?.vehicleImageUrl || null;
  const vehicleDisplayLabel: string = requirements?.vehicleLabel || vehicle;

  // Trip-shape summary chips — surfaces the choices the user made on
  // the previous screen so they can sanity-check before booking.
  const passengerCount: number = requirements?.passengers ?? 1;
  const luggageCount: number = requirements?.luggage ?? 0;
  const wheelchairOn: boolean = !!requirements?.wheelchair;
  const towServiceOn: boolean = !!requirements?.towService;
  const driverNote: string = requirements?.instructions || '';

  // Build fare breakdown from real estimate data or fallback.
  const rawBase = estimate
    ? Number(estimate.breakdown?.baseFare || estimate.basePrice || FALLBACK_FARE_BREAKDOWN.baseFare)
    : FALLBACK_FARE_BREAKDOWN.baseFare;
  const rawDistKm = estimate
    ? (estimate.distance || FALLBACK_FARE_BREAKDOWN.distance.km)
    : FALLBACK_FARE_BREAKDOWN.distance.km;
  const rawDistCost = estimate
    ? (estimate.basePrice
        ? Number((estimate.basePrice - Number(estimate.breakdown?.baseFare || 0)).toFixed(2))
        : FALLBACK_FARE_BREAKDOWN.distance.cost)
    : FALLBACK_FARE_BREAKDOWN.distance.cost;
  const rawSurge = estimate ? (estimate.surgeAmount || 0) : (FALLBACK_FARE_BREAKDOWN.surge || 0);
  const estimatedTime: number = estimate?.estimatedTime || 4;

  const estimatedTotal = Number((rawBase + rawDistCost + rawSurge).toFixed(2));

  const fareBreakdown = {
    baseFare: rawBase,
    distance: { km: rawDistKm, cost: rawDistCost },
    time: { mins: 0, cost: 0 },
    surge: rawSurge,
    total: estimatedTotal,
  };

  const discountAmount = appliedPromo ? Math.min(appliedPromo.discount, estimatedTotal) : 0;
  const totalFare = Math.max(0, Number((fareBreakdown.total - discountAmount).toFixed(2)));
  const {initPaymentSheet, presentPaymentSheet} = useStripe();
  const user = useAuthStore(s => s.user);

  const applyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoValidating(true);
    try {
      const res = await apiClient.post('/api/promo-codes/validate', {
        code,
        orderAmount: estimatedTotal,
        serviceType: 'TAXI',
        ...(company?.id ? {companyId: company.id} : {}),
      });
      const data = res.data?.data;
      if (!res.data?.success || !data) {
        throw new Error(res.data?.message || 'Invalid promo code');
      }
      const applied: AppliedPromo = {
        code: data.code,
        discount: Number(data.calculatedDiscount || 0),
        discountType: data.discountType,
        description: data.description,
      };
      setAppliedPromo(applied);
      setPromoModalOpen(false);
      setPromoInput('');
      Toast.show({
        type: 'success',
        text1: 'Promo applied',
        text2: `${applied.code} — $${applied.discount.toFixed(2)} off`,
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || 'Could not apply promo code';
      Toast.show({type: 'error', text1: 'Promo code', text2: msg});
    } finally {
      setPromoValidating(false);
    }
  };

  const removePromo = () => {
    setAppliedPromo(null);
    Toast.show({type: 'info', text1: 'Promo removed'});
  };

  const collectCardPayment = async (): Promise<{paymentIntentId: string} | null> => {
    try {
      const intentResp = await apiClient.post('/api/payments/create-intent', {
        amount: Math.round(totalFare * 100),
        currency: 'nzd',
        customerId: user?.id,
      });
      const clientSecret = intentResp.data?.paymentIntent;
      const ephemeralKey = intentResp.data?.ephemeralKey;
      const stripeCustomer = intentResp.data?.customer;
      if (!clientSecret) {
        Toast.show({type: 'error', text1: 'Payment error', text2: 'Could not initialise card payment'});
        return null;
      }
      const init = await initPaymentSheet({
        merchantDisplayName: 'A&B Taxi',
        customerId: stripeCustomer,
        customerEphemeralKeySecret: ephemeralKey,
        paymentIntentClientSecret: clientSecret,
        defaultBillingDetails: {
          name: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
          email: user?.email,
          phone: user?.phone,
        },
        allowsDelayedPaymentMethods: false,
      });
      if (init.error) {
        Toast.show({type: 'error', text1: 'Payment error', text2: init.error.message});
        return null;
      }
      const sheetResult = await presentPaymentSheet();
      if (sheetResult.error) {
        if (sheetResult.error.code !== 'Canceled') {
          Toast.show({type: 'error', text1: 'Payment failed', text2: sheetResult.error.message});
        }
        return null;
      }
      const paymentIntentId = clientSecret.split('_secret_')[0];
      return {paymentIntentId};
    } catch (err: any) {
      Toast.show({type: 'error', text1: 'Payment error', text2: err?.response?.data?.error || err?.message || 'Card setup failed'});
      return null;
    }
  };

  const handleConfirmBooking = async () => {
    if (isScheduleMode && !scheduledAt) {
      setScheduleModalOpen(true);
      Toast.show({type: 'info', text1: 'Pick a date & time first'});
      return;
    }
    try {
      setBooking(true);
      let paymentIntentId: string | null = null;
      if (paymentMethod === 'CARD') {
        const paid = await collectCardPayment();
        if (!paid) { setBooking(false); return; }
        paymentIntentId = paid.paymentIntentId;
      }

      const vehicleTypeMap: Record<string, string> = {
        Hatchback: 'HATCHBACK',
        Sedan: 'SEDAN',
        SUV: 'SUV',
        Van: 'VAN',
        Economy: 'SEDAN',
        Comfort: 'SUV',
      };

      // Wallet split payment: if the rider chose WALLET but their
      // balance doesn't cover the full fare, the request carries
      // `walletAmount` for the wallet portion and the remainder rolls
      // onto the supplement (cash if enabled, else card). Backend
      // logic to actually charge the wallet + supplement is wired
      // separately — for now we surface the intent in the request so
      // it's stored on the ride record alongside the locked tariff.
      const walletAmount = paymentMethod === 'WALLET'
        ? Math.min(walletBalance, totalFare)
        : 0;
      const supplementMethod = paymentMethod === 'WALLET' && walletAmount < totalFare
        ? (paymentMethods.cash ? 'CASH' : paymentMethods.card ? 'CARD' : null)
        : null;

      const response = await apiClient.post('/api/passenger/rides', {
        pickupAddress,
        pickupLatitude: pickup?.latitude,
        pickupLongitude: pickup?.longitude,
        dropoffAddress,
        dropoffLatitude: dropoff?.latitude,
        dropoffLongitude: dropoff?.longitude,
        vehicleType: vehicleTypeMap[vehicle] || 'SEDAN',
        // Server's `pricingService.getTariff()` resolves against this
        // exact serviceMode — passing it back means the tariff locked
        // onto the ride matches what the customer was quoted.
        jobType: serviceType,
        companyId: company?.id || undefined,
        paymentMethod,
        ...(walletAmount > 0 ? {walletAmount} : {}),
        ...(supplementMethod ? {supplementPaymentMethod: supplementMethod} : {}),
        ...(requirements ? {requirements} : {}),
        ...(scheduledAt ? {scheduledTime: scheduledAt.toISOString(), scheduledAt: scheduledAt.toISOString()} : {}),
        ...(paymentIntentId ? {stripePaymentIntentId: paymentIntentId, prepaid: true} : {}),
        ...(appliedPromo
          ? {promoCode: appliedPromo.code, discountAmount: Number(discountAmount.toFixed(2))}
          : {}),
      });

      if (response.data?.success) {
        const job = response.data.data;
        if (scheduledAt) {
          Toast.show({type: 'success', text1: 'Ride scheduled', text2: scheduledAt.toLocaleString()});
          navigation.navigate('ScheduledRides');
        } else {
          navigation.navigate('SearchingDriver', {
            jobId: job.jobId || job.id,
            job: {
              ...job,
              pickup: pickupAddress,
              dropoff: dropoffAddress,
              fare: totalFare,
              vehicleType: vehicle,
            },
          });
        }
      } else {
        Toast.show({type: 'error', text1: 'Booking failed', text2: response.data?.message || 'Unable to create ride. Please try again.'});
      }
    } catch (error: any) {
      console.error('Booking error:', error);
      const message =
        error?.response?.data?.message || error?.message ||
        'Unable to create ride. Please check your connection and try again.';
      Toast.show({type: 'error', text1: 'Booking failed', text2: message});
    } finally {
      setBooking(false);
    }
  };

  return (
    <Screen>
      <Header
        title="Confirm Your Trip"
        onBack={() => navigation.goBack()}
        rightAction={<Text style={styles.headerBrand}>A&B</Text>}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* HERO — vehicle render + name + price + ETA. The three things
            the rider actually wants to confirm sit at the very top so
            no scroll is required to see them. Uber's confirm screen
            uses an identical hierarchy. */}
        <View style={styles.hero}>
          <View style={styles.heroLeft}>
            {vehicleImageUrl ? (
              <Image
                source={{uri: vehicleImageUrl}}
                style={styles.heroImage}
                resizeMode="contain"
              />
            ) : (
              <View style={[styles.heroImage, styles.heroImageFallback]}>
                <Icon name="local-taxi" size={48} color={Colors.dark.primary} />
              </View>
            )}
          </View>
          <View style={styles.heroRight}>
            <Text style={styles.heroVehicleLabel} numberOfLines={1}>
              {vehicleDisplayLabel}
            </Text>
            <View style={styles.heroCompanyRow}>
              <Text style={styles.heroCompanyName} numberOfLines={1}>
                {companyName}
              </Text>
              {companyRating > 0 && (
                <>
                  <View style={styles.heroDot} />
                  <Icon name="star" size={12} color={Colors.dark.warning} />
                  <Text style={styles.heroRating}>{companyRating}</Text>
                </>
              )}
            </View>
            <View style={styles.heroPriceRow}>
              <Text style={styles.heroPrice}>${totalFare.toFixed(2)}</Text>
              <View style={styles.heroEtaPill}>
                <Icon name="schedule" size={12} color={Colors.dark.textSecondary} />
                <Text style={styles.heroEtaText}>{estimatedTime} min</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Trip-shape chips — reflects what the user picked on the
            previous screen. Tap → goBack to edit. */}
        <TouchableOpacity
          style={styles.chipsRow}
          activeOpacity={0.8}
          onPress={() => navigation.goBack()}>
          <View style={styles.chip}>
            <Icon name="person" size={13} color={Colors.dark.textSecondary} />
            <Text style={styles.chipText}>{passengerCount}</Text>
          </View>
          <View style={styles.chip}>
            <Icon name="luggage" size={13} color={Colors.dark.textSecondary} />
            <Text style={styles.chipText}>{luggageCount}</Text>
          </View>
          {wheelchairOn && (
            <View style={[styles.chip, styles.chipAccent]}>
              <Icon name="accessible" size={13} color={Colors.dark.primary} />
              <Text style={[styles.chipText, styles.chipTextAccent]}>Wheelchair</Text>
            </View>
          )}
          {towServiceOn && (
            <View style={[styles.chip, styles.chipAccent]}>
              <Icon name="local-shipping" size={13} color={Colors.dark.primary} />
              <Text style={[styles.chipText, styles.chipTextAccent]}>Tow</Text>
            </View>
          )}
          <View style={styles.chipsEditHint}>
            <Icon name="edit" size={12} color={Colors.dark.textMuted} />
            <Text style={styles.chipsEditText}>Edit</Text>
          </View>
        </TouchableOpacity>

        {/* Route — single block, dotted vertical between pickup and
            dropoff. Tighter than the previous large card. */}
        <View style={styles.routeBox}>
          <View style={styles.routeRow}>
            <View style={[styles.routeDot, {backgroundColor: Colors.dark.success}]} />
            <View style={styles.routeTextWrap}>
              <Text style={styles.routeLabel}>PICKUP</Text>
              <Text style={styles.routeAddress} numberOfLines={2}>
                {pickupAddress}
              </Text>
            </View>
          </View>
          <View style={styles.routeConnector} />
          <View style={styles.routeRow}>
            <View style={[styles.routeDot, {backgroundColor: Colors.dark.error}]} />
            <View style={styles.routeTextWrap}>
              <Text style={styles.routeLabel}>DESTINATION</Text>
              <Text style={styles.routeAddress} numberOfLines={2}>
                {dropoffAddress}
              </Text>
            </View>
          </View>
          {!!driverNote && (
            <>
              <View style={styles.routeConnector} />
              <View style={styles.routeRow}>
                <Icon name="edit" size={14} color={Colors.dark.textMuted} style={styles.routeNoteIcon} />
                <View style={styles.routeTextWrap}>
                  <Text style={styles.routeLabel}>NOTE FOR DRIVER</Text>
                  <Text style={styles.routeAddress} numberOfLines={2}>{driverNote}</Text>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Payment chips — only the methods the company has enabled
            render. Wallet shows the rider's current balance and, when
            the balance covers the full fare, simply pays from wallet;
            when it's lower, the chip switches to "split" mode and
            pays the remainder via cash or card depending on what's
            available. */}
        <View style={styles.paymentRow}>
          {paymentMethods.cash && (
            <TouchableOpacity
              style={[styles.paySegment, paymentMethod === 'CASH' && styles.paySegmentActive]}
              onPress={() => setPaymentMethod('CASH')}
              activeOpacity={0.85}>
              <Icon
                name="payments"
                size={16}
                color={paymentMethod === 'CASH' ? '#FFFFFF' : Colors.dark.textSecondary}
              />
              <Text style={[styles.paySegmentText, paymentMethod === 'CASH' && styles.paySegmentTextActive]}>
                Cash
              </Text>
            </TouchableOpacity>
          )}
          {paymentMethods.card && (
            <TouchableOpacity
              style={[styles.paySegment, paymentMethod === 'CARD' && styles.paySegmentActive]}
              onPress={() => setPaymentMethod('CARD')}
              activeOpacity={0.85}>
              <Icon
                name="credit-card"
                size={16}
                color={paymentMethod === 'CARD' ? '#FFFFFF' : Colors.dark.textSecondary}
              />
              <Text style={[styles.paySegmentText, paymentMethod === 'CARD' && styles.paySegmentTextActive]}>
                Card
              </Text>
            </TouchableOpacity>
          )}
          {paymentMethods.wallet && (
            <TouchableOpacity
              style={[styles.paySegment, paymentMethod === 'WALLET' && styles.paySegmentActive]}
              onPress={() => setPaymentMethod('WALLET')}
              activeOpacity={0.85}>
              <Icon
                name="account-balance-wallet"
                size={16}
                color={paymentMethod === 'WALLET' ? '#FFFFFF' : Colors.dark.textSecondary}
              />
              <Text style={[styles.paySegmentText, paymentMethod === 'WALLET' && styles.paySegmentTextActive]}>
                {walletLoaded ? `Wallet · ${walletCurrency} ${walletBalance.toFixed(2)}` : 'Wallet'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Split-payment hint — appears when wallet is selected but
            balance can't cover the full fare. The remainder falls back
            to whichever supplemental method the owner has enabled
            (cash if both, otherwise card). The Top-up link takes the
            rider to WalletScreen and refreshes the chip on return. */}
        {paymentMethod === 'WALLET' && walletLoaded && walletBalance < totalFare && (
          (() => {
            const supplement = paymentMethods.cash ? 'CASH' : paymentMethods.card ? 'CARD' : null;
            const fromWallet = Math.max(0, walletBalance);
            const remainder = Math.max(0, totalFare - fromWallet);
            return (
              <View style={styles.splitNote}>
                <Icon name="info-outline" size={14} color={Colors.dark.textSecondary} />
                <Text style={styles.splitNoteText} numberOfLines={3}>
                  Wallet covers {walletCurrency} {fromWallet.toFixed(2)};
                  {supplement
                    ? ` remaining ${walletCurrency} ${remainder.toFixed(2)} via ${supplement.toLowerCase()}.`
                    : ' top up to cover the rest.'}
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Wallet')}
                  hitSlop={{top: 8, right: 8, bottom: 8, left: 8}}>
                  <Text style={styles.splitNoteAction}>Top up</Text>
                </TouchableOpacity>
              </View>
            );
          })()
        )}

        {/* Promo + schedule each as a single compact row when present */}
        {appliedPromo ? (
          <View style={styles.linkRow}>
            <View style={styles.linkRowLeft}>
              <View style={styles.promoBadge}>
                <Icon name="local-offer" size={13} color="#FFFFFF" />
              </View>
              <Text style={styles.linkRowLabel} numberOfLines={1}>
                {appliedPromo.code} · saved ${discountAmount.toFixed(2)}
              </Text>
            </View>
            <TouchableOpacity onPress={removePromo} hitSlop={{top: 8, right: 8, bottom: 8, left: 8}}>
              <Icon name="close" size={18} color={Colors.dark.textMuted} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.linkRow}
            activeOpacity={0.7}
            onPress={() => { setPromoInput(''); setPromoModalOpen(true); }}>
            <View style={styles.linkRowLeft}>
              <Icon name="local-offer" size={16} color={Colors.dark.success} />
              <Text style={styles.linkRowLabel}>Add promo code</Text>
            </View>
            <Icon name="chevron-right" size={18} color={Colors.dark.textMuted} />
          </TouchableOpacity>
        )}

        {(isScheduleMode || scheduledAt) && (
          <TouchableOpacity
            style={styles.linkRow}
            activeOpacity={0.85}
            onPress={() => setScheduleModalOpen(true)}>
            <View style={styles.linkRowLeft}>
              <Icon name="event" size={16} color={Colors.dark.primary} />
              <Text style={styles.linkRowLabel}>
                {scheduledAt ? scheduledAt.toLocaleString() : 'Pick pickup time'}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color={Colors.dark.textMuted} />
          </TouchableOpacity>
        )}

        {/* Fare breakdown collapsed by default — total is in the hero
            already, so users only crack this open when they want the
            arithmetic. */}
        <TouchableOpacity
          style={styles.fareToggle}
          onPress={() => setShowFareDetails(s => !s)}
          activeOpacity={0.7}>
          <Text style={styles.fareToggleLabel}>
            {showFareDetails ? 'Hide fare details' : 'View fare details'}
          </Text>
          <Icon
            name={showFareDetails ? 'expand-less' : 'expand-more'}
            size={18}
            color={Colors.dark.textMuted}
          />
        </TouchableOpacity>
        {showFareDetails && (
          <View style={styles.fareDetails}>
            <View style={styles.fareRow}>
              <Text style={styles.fareLabel}>Base fare</Text>
              <Text style={styles.fareValue}>${fareBreakdown.baseFare.toFixed(2)}</Text>
            </View>
            <View style={styles.fareRow}>
              <Text style={styles.fareLabel}>Distance ({fareBreakdown.distance.km} km)</Text>
              <Text style={styles.fareValue}>${fareBreakdown.distance.cost.toFixed(2)}</Text>
            </View>
            {fareBreakdown.surge > 0 && (
              <View style={styles.fareRow}>
                <Text style={styles.fareLabel}>Surge</Text>
                <Text style={styles.fareValue}>${fareBreakdown.surge.toFixed(2)}</Text>
              </View>
            )}
            {appliedPromo && discountAmount > 0 && (
              <View style={styles.fareRow}>
                <Text style={[styles.fareLabel, {color: Colors.dark.success}]}>
                  Promo ({appliedPromo.code})
                </Text>
                <Text style={[styles.fareValue, {color: Colors.dark.success}]}>
                  − ${discountAmount.toFixed(2)}
                </Text>
              </View>
            )}
            <Divider spacing={Spacing.sm} />
            <View style={styles.fareRow}>
              <Text style={styles.fareTotalLabel}>Total</Text>
              <Text style={styles.fareTotalValue}>${totalFare.toFixed(2)}</Text>
            </View>
            <Text style={styles.fareNote}>
              Wait time + tolls (if any) are billed live by the driver's meter.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Promo modal */}
      <Modal
        visible={promoModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPromoModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPromoModalOpen(false)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{width: '100%'}}>
            <Pressable onPress={e => e.stopPropagation()} style={styles.modalCard}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Add promo code</Text>
              <Text style={styles.modalSubtitle}>
                Enter a code to get a discount on this ride
              </Text>
              <View style={styles.promoInputWrap}>
                <Icon name="local-offer" size={18} color={Colors.dark.success} />
                <TextInput
                  style={styles.promoInput}
                  value={promoInput}
                  onChangeText={(t) => setPromoInput(t.toUpperCase().replace(/\s/g, ''))}
                  placeholder="ENTER CODE"
                  placeholderTextColor={Colors.dark.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                  maxLength={24}
                  editable={!promoValidating}
                  onSubmitEditing={applyPromo}
                />
                {promoInput.length > 0 && !promoValidating && (
                  <TouchableOpacity onPress={() => setPromoInput('')}>
                    <Icon name="close" size={18} color={Colors.dark.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setPromoModalOpen(false)}
                  disabled={promoValidating}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modalApplyBtn,
                    (!promoInput.trim() || promoValidating) && styles.modalApplyBtnDisabled,
                  ]}
                  onPress={applyPromo}
                  disabled={!promoInput.trim() || promoValidating}>
                  {promoValidating ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.modalApplyText}>Apply</Text>
                  )}
                </TouchableOpacity>
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      {/* Schedule picker (presets only — see TODO upstream) */}
      <Modal
        visible={scheduleModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setScheduleModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setScheduleModalOpen(false)}>
          <Pressable onPress={e => e.stopPropagation()} style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Schedule pickup</Text>
            <Text style={styles.modalSubtitle}>
              Pick a time for your ride. Your driver will be dispatched just before pickup.
            </Text>
            {[
              {label: 'In 30 minutes', offsetMs: 30 * 60 * 1000},
              {label: 'In 1 hour', offsetMs: 60 * 60 * 1000},
              {label: 'In 2 hours', offsetMs: 2 * 60 * 60 * 1000},
              {label: 'Tomorrow 9:00 AM', at: () => {
                const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(9, 0, 0, 0); return t;
              }},
              {label: 'Tomorrow 6:00 PM', at: () => {
                const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(18, 0, 0, 0); return t;
              }},
            ].map(preset => (
              <TouchableOpacity
                key={preset.label}
                style={styles.scheduleOption}
                onPress={() => {
                  const when = 'at' in preset && typeof preset.at === 'function'
                    ? preset.at()
                    : new Date(Date.now() + (preset.offsetMs || 0));
                  setScheduledAt(when);
                  setScheduleModalOpen(false);
                  Toast.show({type: 'success', text1: 'Scheduled', text2: when.toLocaleString()});
                }}>
                <Icon name="schedule" size={18} color={Colors.dark.primary} />
                <Text style={styles.scheduleOptionText}>{preset.label}</Text>
                <Icon name="chevron-right" size={18} color={Colors.dark.textMuted} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.modalCancelBtn, {marginTop: Spacing.md}]}
              onPress={() => setScheduleModalOpen(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* CTA */}
      <View style={styles.ctaContainer}>
        {booking ? (
          <View style={styles.loadingBtn}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.loadingBtnText}>Creating ride...</Text>
          </View>
        ) : (
          <Button
            title={
              scheduledAt
                ? `Schedule for $${totalFare.toFixed(2)}  ›`
                : `Confirm Booking · $${totalFare.toFixed(2)}`
            }
            onPress={handleConfirmBooking}
          />
        )}
      </View>
    </Screen>
  );
};

const HERO_IMAGE_HEIGHT = 110;

const styles = StyleSheet.create({
  headerBrand: {
    ...Typography.labelMedium,
    color: Colors.dark.primary,
    width: 32,
    textAlign: 'right',
  },
  scrollView: {flex: 1},
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },

  // Hero card
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  heroLeft: {
    width: HERO_IMAGE_HEIGHT,
    height: HERO_IMAGE_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroImageFallback: {
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroRight: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 4,
    minHeight: HERO_IMAGE_HEIGHT,
  },
  heroVehicleLabel: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
    fontWeight: '700',
  },
  heroCompanyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  heroCompanyName: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    flexShrink: 1,
  },
  heroDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Colors.dark.textMuted,
    marginHorizontal: 4,
  },
  heroRating: {
    ...Typography.bodySmall,
    color: Colors.dark.warning,
    fontWeight: '600',
    marginLeft: 2,
  },
  heroPriceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  heroPrice: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.dark.text,
    letterSpacing: -0.5,
  },
  heroEtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.full,
  },
  heroEtaText: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },

  // Trip-shape chips
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.md,
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  chipAccent: {
    backgroundColor: 'rgba(59,130,246,0.10)',
    borderColor: 'rgba(59,130,246,0.25)',
  },
  chipText: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
    fontWeight: '600',
  },
  chipTextAccent: {
    color: Colors.dark.primary,
  },
  chipsEditHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 'auto',
    paddingHorizontal: 6,
  },
  chipsEditText: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
  },

  // Route block
  routeBox: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  routeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },
  routeNoteIcon: {
    marginTop: 2,
    width: 10,
    textAlign: 'center',
  },
  routeTextWrap: {flex: 1},
  routeLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.6,
    fontSize: 10,
    marginBottom: 2,
  },
  routeAddress: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
  },
  routeConnector: {
    height: 14,
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginLeft: 4,
    marginVertical: 4,
  },

  // Payment row
  paymentRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  paySegment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  paySegmentActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  paySegmentText: {
    ...Typography.labelMedium,
    color: Colors.dark.textSecondary,
    fontWeight: '600',
  },
  paySegmentTextActive: {color: '#FFFFFF'},
  splitNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  splitNoteText: {
    flex: 1,
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
  },
  splitNoteAction: {
    ...Typography.labelMedium,
    color: Colors.dark.primary,
    fontWeight: '700',
    paddingHorizontal: 4,
  },

  // Generic single-line link row (promo, schedule)
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginBottom: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  linkRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  linkRowLabel: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    flex: 1,
  },
  promoBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.dark.success,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Collapsible fare
  fareToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.xs,
  },
  fareToggleLabel: {
    ...Typography.labelMedium,
    color: Colors.dark.textMuted,
    fontWeight: '600',
  },
  fareDetails: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  fareLabel: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
  },
  fareValue: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
  },
  fareTotalLabel: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    fontWeight: '700',
  },
  fareTotalValue: {
    ...Typography.titleSmall,
    color: Colors.dark.primary,
    fontWeight: '700',
  },
  fareNote: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: Spacing.xs,
    fontStyle: 'italic',
  },

  // Modal (shared)
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.dark.background,
    paddingTop: 8,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    ...Typography.titleLarge,
    color: Colors.dark.text,
    marginBottom: 4,
  },
  modalSubtitle: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.lg,
  },
  promoInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Platform.OS === 'ios' ? 14 : 4,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  promoInput: {
    flex: 1,
    ...Typography.titleMedium,
    color: Colors.dark.text,
    letterSpacing: 1.2,
    padding: 0,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xl,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
  },
  modalCancelText: {
    ...Typography.labelLarge,
    color: Colors.dark.text,
  },
  modalApplyBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.primary,
    alignItems: 'center',
  },
  modalApplyBtnDisabled: {opacity: 0.5},
  modalApplyText: {
    ...Typography.labelLarge,
    color: '#FFF',
  },
  scheduleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    marginBottom: Spacing.sm,
  },
  scheduleOptionText: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.dark.text,
  },

  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
    backgroundColor: Colors.dark.background,
  },
  loadingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  loadingBtnText: {
    ...Typography.titleSmall,
    color: '#FFFFFF',
  },
});
