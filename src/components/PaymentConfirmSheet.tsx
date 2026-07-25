import React, {useEffect, useState} from 'react';
import {
  View, Text, StyleSheet, Modal, Pressable, TouchableOpacity,
  ActivityIndicator, ScrollView, Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../theme';
import {usePlatformPay, PlatformPay} from '@stripe/stripe-react-native';
import apiClient from '../services/apiClient';

/**
 * Payment confirmation bottom sheet — fired right before placing an
 * order so the customer makes a deliberate "yes I authorise this charge"
 * choice rather than a silent submit. The actual charge happens server-
 * side; this UI is the pre-flight confirmation step.
 *
 * Props:
 *   visible      — whether the sheet is open
 *   onCancel     — close without placing the order
 *   onConfirm    — async function that does the work; returns true on
 *                  success (sheet closes) or false (sheet stays open with
 *                  the error message displayed). Throwing also leaves the
 *                  sheet open with a friendly error.
 *   total        — number to display
 *   currency     — string like "QAR" / "$" / "AUD"
 *   title        — sheet title
 *   subtitle     — optional one-line summary (restaurant name, stop count, etc.)
 *   lineItems    — optional array of {label, value} rendered above the total
 *
 * The button copy reads "Pay <currency> <total>" so the user sees the
 * exact amount they're authorising on the action button itself.
 */

type LineItem = {label: string; value: string};

type PaymentMethod = 'CARD' | 'WALLET' | 'CASH';

type Props = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<boolean | void>;
  total: number;
  currency?: string;
  title?: string;
  subtitle?: string;
  lineItems?: LineItem[];
  // Which method the user picked at checkout. Drives the icon + label
  // on the "Payment method" row inside the sheet so a wallet payer
  // doesn't see "Card on file" by mistake.
  paymentMethod?: PaymentMethod;
  // Wallet balance — only shown when paymentMethod === 'WALLET'. Used
  // for an extra reassurance line ("balance after: $XX.XX").
  walletBalance?: number | null;
};

const METHOD_DETAILS: Record<PaymentMethod, {icon: string; label: string}> = {
  CARD:   {icon: 'credit-card',            label: 'Card on file'},
  WALLET: {icon: 'account-balance-wallet', label: 'In-app wallet'},
  CASH:   {icon: 'attach-money',           label: 'Cash on delivery'},
};

export const PaymentConfirmSheet: React.FC<Props> = ({
  visible, onCancel, onConfirm, total, currency = '$',
  title = 'Confirm payment',
  subtitle, lineItems = [],
  paymentMethod = 'CARD',
  walletBalance = null,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Stripe platform-pay (Apple Pay on iOS / Google Pay on Android).
  // We only render the wallet button on devices where the OS reports
  // it as supported — checked once when the sheet opens.
  const {confirmPlatformPayPayment, isPlatformPaySupported} = usePlatformPay();
  const [walletReady, setWalletReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    isPlatformPaySupported({googlePay: {testEnv: __DEV__}})
      .then((ok) => { if (!cancelled) setWalletReady(!!ok); })
      .catch(() => { if (!cancelled) setWalletReady(false); });
    return () => { cancelled = true; };
  }, [isPlatformPaySupported]);

  const fmtAmount = `${currency} ${Number(total || 0).toFixed(2)}`;
  // For the Stripe charge we need an ISO 4217 code, not the display
  // glyph the rest of the sheet uses. Strip the symbol; default NZD.
  const isoCurrency = (() => {
    const c = String(currency || '').replace(/[^A-Za-z]/g, '').toUpperCase();
    return /^[A-Z]{3}$/.test(c) ? c : 'NZD';
  })();

  const handleConfirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const ok = await onConfirm();
      // Sheet closes on success — caller is also expected to set
      // visible=false. If it explicitly returned false we stay open so
      // the error remains visible.
      if (ok === false) setBusy(false);
    } catch (e: any) {
      const msg =
        e?.response?.data?.message
        || e?.response?.data?.error
        || e?.message
        || 'Payment failed. Try again.';
      setError(msg);
      setBusy(false);
    }
  };

  const handleClose = () => {
    if (busy) return;
    setError(null);
    onCancel();
  };

  // Apple Pay (iOS) / Google Pay (Android) flow:
  //   1. Backend creates a PaymentIntent with automatic_payment_methods on
  //   2. Stripe SDK presents the native wallet sheet with the amount
  //   3. User authorises via Face ID / fingerprint / PIN
  //   4. Stripe confirms the charge
  //   5. We call the caller's onConfirm() to create the ride / order
  // If anything fails we surface the error inline; the sheet stays
  // open so the user can retry or fall back to the regular Pay button.
  const handlePlatformPay = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const intentRes = await apiClient.post('/api/payments/create-intent', {
        amount: Math.round(Number(total || 0) * 100), // cents
        currency: isoCurrency.toLowerCase(),
      });
      const clientSecret = intentRes.data?.paymentIntent;
      if (!clientSecret) throw new Error('Could not start payment. Try again.');

      const {error: payError} = await confirmPlatformPayPayment(clientSecret, {
        applePay: {
          cartItems: [{
            label: title,
            amount: Number(total || 0).toFixed(2),
            paymentType: PlatformPay.PaymentType.Immediate,
          }],
          merchantCountryCode: 'NZ',
          currencyCode: isoCurrency,
        },
        googlePay: {
          testEnv: __DEV__,
          merchantName: 'A&B Taxi',
          merchantCountryCode: 'NZ',
          currencyCode: isoCurrency,
        },
      });
      if (payError) {
        // User cancellation isn't an error worth shouting about.
        if (payError.code === 'Canceled') { setBusy(false); return; }
        throw new Error(payError.message || 'Wallet payment failed');
      }

      // Payment captured. Now create the ride.
      const ok = await onConfirm();
      if (ok === false) setBusy(false);
    } catch (e: any) {
      const msg = e?.response?.data?.error || e?.response?.data?.message || e?.message
        || 'Wallet payment failed. Try again.';
      setError(msg);
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}>
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable style={styles.sheet} onPress={(e: any) => e.stopPropagation()}>
          <View style={styles.handle} />

          <View style={styles.iconWrap}>
            <Icon name="lock" size={26} color="#FFF" />
          </View>

          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          <View style={styles.methodRow}>
            <Icon name={METHOD_DETAILS[paymentMethod].icon} size={22} color={Colors.dark.primary} />
            <View style={{flex: 1}}>
              <Text style={styles.methodLabel}>Payment method</Text>
              <Text style={styles.methodValue}>{METHOD_DETAILS[paymentMethod].label}</Text>
              {paymentMethod === 'WALLET' && walletBalance != null && (
                <Text style={styles.methodHint}>
                  Balance: {currency} {Number(walletBalance).toFixed(2)} → after payment {currency} {(Number(walletBalance) - Number(total || 0)).toFixed(2)}
                </Text>
              )}
            </View>
            <Text style={styles.totalAmt}>{fmtAmount}</Text>
          </View>

          {lineItems.length > 0 && (
            <ScrollView style={styles.linesWrap} showsVerticalScrollIndicator={false}>
              {lineItems.map((row, i) => (
                <View key={i} style={styles.lineRow}>
                  <Text style={styles.lineLabel}>{row.label}</Text>
                  <Text style={styles.lineValue}>{row.value}</Text>
                </View>
              ))}
            </ScrollView>
          )}

          {error && (
            <View style={styles.errorBox}>
              <Icon name="error-outline" size={16} color={Colors.dark.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.fineprint}>
            By tapping below you authorise this charge. You'll receive a receipt
            once the order is confirmed.
          </Text>

          {/* Apple Pay / Google Pay button — only renders when the OS
              reports the wallet as supported. iOS shows the Apple Pay
              styling; Android shows Google Pay. Both flow through the
              same Stripe PaymentIntent created on the backend. */}
          {walletReady && (
            <TouchableOpacity
              style={[styles.walletBtn, busy && {opacity: 0.5}]}
              disabled={busy}
              onPress={handlePlatformPay}
              activeOpacity={0.85}>
              <Icon
                name={Platform.OS === 'ios' ? 'apple' : 'google'}
                size={18}
                color="#FFF"
              />
              <Text style={styles.walletBtnText}>
                {'  Pay with '}{Platform.OS === 'ios' ? 'Apple Pay' : 'Google Pay'}
              </Text>
            </TouchableOpacity>
          )}
          {walletReady && (
            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>
          )}

          <TouchableOpacity
            style={[styles.payBtn, busy && {opacity: 0.7}]}
            disabled={busy}
            onPress={handleConfirm}
            activeOpacity={0.85}>
            {busy ? (
              <>
                <ActivityIndicator color="#FFF" />
                <Text style={styles.payText}>  Processing payment…</Text>
              </>
            ) : (
              <>
                <Icon name="lock" size={18} color="#FFF" />
                <Text style={styles.payText}>  Pay {fmtAmount}</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelBtn}
            disabled={busy}
            onPress={handleClose}
            activeOpacity={0.7}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.dark.surface,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
    maxHeight: '90%',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.dark.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#10B981',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.titleLarge,
    color: Colors.dark.text,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: Spacing.lg,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.25)',
    marginTop: Spacing.sm,
  },
  methodLabel: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
  },
  methodValue: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    fontWeight: '600',
  },
  methodHint: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: 2,
    fontSize: 11,
  },
  totalAmt: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
    fontWeight: '800',
  },
  linesWrap: {
    maxHeight: 160,
    marginTop: Spacing.md,
    paddingHorizontal: 4,
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  lineLabel: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
  },
  lineValue: {
    ...Typography.bodySmall,
    color: Colors.dark.text,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: Spacing.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.35)',
  },
  errorText: {
    flex: 1,
    ...Typography.bodySmall,
    color: Colors.dark.error,
  },
  fineprint: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
    paddingHorizontal: 8,
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
  },
  payText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
  },
  walletBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  walletBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: Spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  dividerText: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cancelBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  cancelText: {
    ...Typography.bodyMedium,
    color: Colors.dark.textMuted,
  },
});

export default PaymentConfirmSheet;
