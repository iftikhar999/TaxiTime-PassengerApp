import React, {useState, useEffect, useCallback} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Modal, TextInput, RefreshControl} from 'react-native';
import {useStripe} from '@stripe/stripe-react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import apiClient from '../../services/apiClient';
import {useCurrentCountry} from '../../services/currentCountry';

interface Transaction {
  id: string;
  amount: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  jobId?: string;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-AU', {day: 'numeric', month: 'short', year: 'numeric'});
}

function formatAmount(amount: number): string {
  const abs = Math.abs(amount);
  return `$${abs.toFixed(2)}`;
}

function isCredit(tx: Transaction): boolean {
  // Refunds are credits (positive), charges are debits (negative)
  const status = tx.status?.toLowerCase() || '';
  if (status === 'refunded' || status === 'refund') return true;
  // If amount is negative, it's a charge
  return tx.amount > 0;
}

function getTxIcon(tx: Transaction): string {
  if (isCredit(tx)) return 'add-circle';
  return 'local-taxi';
}

function getTxDescription(tx: Transaction): string {
  const method = tx.paymentMethod || 'Card';
  if (isCredit(tx)) {
    return `Refund via ${method}`;
  }
  if (tx.jobId) {
    return `Ride #${tx.jobId.substring(0, 8)}`;
  }
  return `Payment via ${method}`;
}

export const WalletScreen = ({navigation, route}: any) => {
  const {initPaymentSheet, presentPaymentSheet} = useStripe();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [walletTx, setWalletTx] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [balance, setBalance] = useState<number>(0);
  const [currency, setCurrency] = useState<string>('USD');
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState('20');
  const [topupBusy, setTopupBusy] = useState(false);

  // Detect the user's current country from GPS so the topup currency
  // defaults to the local one (NZD if standing in NZ, QAR in Doha, …).
  // The wallet has its own persistent currency from prior usage; we
  // overlay the country pick onto the modal so the user knows which
  // currency they're charging in this time.
  const { country: currentCountry } = useCurrentCountry();
  const [topupCurrency, setTopupCurrency] = useState<string>('USD');

  const fetchData = useCallback(async () => {
    try {
      // Payment history (card charges) — kept for legacy visibility
      const txPromise = apiClient
        .get('/api/payments/history', {params: {page: 1, limit: 20}})
        .then(res => {
          const data = res.data?.data ?? res.data?.payments ?? res.data ?? [];
          return Array.isArray(data) ? data : [];
        })
        .catch(() => []);

      // New wallet balance + wallet_transactions list
      const balancePromise = apiClient
        .get('/api/payments/wallet/balance')
        .then(res => ({
          balance: Number(res.data?.data?.balance ?? 0),
          currency: String(res.data?.data?.currency || 'USD'),
          transactions: Array.isArray(res.data?.data?.transactions) ? res.data.data.transactions : [],
        }))
        .catch(() => ({balance: 0, currency: 'USD', transactions: []}));

      const [txData, bal] = await Promise.all([txPromise, balancePromise]);
      setTransactions(txData);
      setBalance(bal.balance);
      setCurrency(bal.currency);
      // Topup currency defaults to the wallet's currency on first load;
      // if/when the country detector resolves to something different,
      // the effect below kicks in and updates it.
      setTopupCurrency((cur) => (cur && cur !== 'USD' ? cur : bal.currency));
      setWalletTx(bal.transactions);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Once GPS resolves the user's current country, snap the topup
  // currency to whatever that country bills in. The user can still
  // override it below; this just gives them a sensible default.
  useEffect(() => {
    if (currentCountry?.currency) setTopupCurrency(currentCountry.currency);
  }, [currentCountry?.currency]);

  const onRefresh = () => { setRefreshing(true); fetchData(); };

  /** Full Stripe PaymentSheet flow for topping up the wallet. */
  const handleTopup = async () => {
    const amount = Number(topupAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      Toast.show({type: 'error', text1: 'Enter at least 1'});
      return;
    }
    setTopupBusy(true);
    try {
      // 1. Ask backend to create a PaymentIntent
      const res = await apiClient.post('/api/payments/wallet/topup', {amount, currency: (topupCurrency || currency).toLowerCase()});
      const d = res.data?.data;
      if (!d?.paymentIntent) throw new Error(res.data?.message || 'Failed to create topup');
      // 2. Init Stripe PaymentSheet
      const initRes = await initPaymentSheet({
        merchantDisplayName: 'A&B Taxi Wallet',
        paymentIntentClientSecret: d.paymentIntent,
        customerEphemeralKeySecret: d.ephemeralKey,
        customerId: d.customer,
        allowsDelayedPaymentMethods: false,
      });
      if (initRes.error) throw new Error(initRes.error.message);
      // 3. Present the sheet
      const presentRes = await presentPaymentSheet();
      if (presentRes.error) {
        if (presentRes.error.code === 'Canceled') return; // user backed out
        throw new Error(presentRes.error.message);
      }
      // 4. Tell backend we succeeded so it credits the wallet
      const confirmRes = await apiClient.post('/api/payments/wallet/topup/confirm', {paymentIntentId: d.paymentIntentId});
      const newBal = confirmRes.data?.data?.balanceAfter;
      Toast.show({type: 'success', text1: `$${amount.toFixed(2)} added`, text2: `New balance: ${currency} ${Number(newBal ?? balance + amount).toFixed(2)}`});
      setTopupOpen(false);
      fetchData();
    } catch (err: any) {
      Toast.show({type: 'error', text1: 'Top-up failed', text2: err?.message || ''});
    } finally {
      setTopupBusy(false);
    }
  };

  const walletRows = walletTx.map(t => ({
    id: t.id,
    amount: Number(t.amount) * (t.type === 'DEBIT' || t.type === 'PENALTY' || t.type === 'COMMISSION' ? -1 : 1),
    paymentMethod: t.type === 'CREDIT' ? 'Top-up' : t.type === 'REFUND' ? 'Refund' : t.type === 'BONUS' ? 'Bonus' : 'Ride',
    status: t.type,
    createdAt: t.createdAt,
    description: t.description || '',
  } as Transaction & {description: string}));

  const allRows = walletRows.length > 0 ? walletRows : transactions;

  return (
    <Screen>
      <Header title="Wallet" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.dark.textMuted} />}>
        {/* Header Branding */}
        <Text style={styles.brandTitle}>A&B TAXI</Text>
        <Text style={styles.brandSubtitle}>Wallet</Text>

        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Available Balance</Text>
          <Text style={styles.balanceAmount}>{`${currency} ${balance.toFixed(2)}`}</Text>
          <View style={styles.balanceDeco} />
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => setTopupOpen(true)}>
            <View style={styles.actionIconWrap}>
              <Icon name="add" size={24} color="#FFFFFF" />
            </View>
            <Text style={styles.actionLabel}>Top Up</Text>
          </TouchableOpacity>
        </View>

        {/* Transaction History */}
        <View style={styles.txHeaderRow}>
          <Text style={styles.sectionTitle}>Transaction History</Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.dark.primary} />
            <Text style={styles.loadingText}>Loading transactions...</Text>
          </View>
        ) : allRows.length === 0 ? (
          <View style={styles.loadingContainer}>
            <Icon name="receipt-long" size={48} color={Colors.dark.textMuted} />
            <Text style={styles.loadingText}>No transactions yet</Text>
          </View>
        ) : (
          <Card style={styles.txCard}>
            {allRows.map((tx, idx) => {
              const credit = isCredit(tx);
              const icon = getTxIcon(tx);
              const description = getTxDescription(tx);
              const amountStr = credit
                ? `+${formatAmount(tx.amount)}`
                : `-${formatAmount(tx.amount)}`;
              return (
                <React.Fragment key={tx.id}>
                  <View style={styles.txRow}>
                    <View
                      style={[
                        styles.txIcon,
                        {
                          backgroundColor: credit
                            ? 'rgba(34,197,94,0.15)'
                            : 'rgba(239,68,68,0.15)',
                        },
                      ]}>
                      <Icon
                        name={icon}
                        size={20}
                        color={credit ? Colors.dark.success : Colors.dark.error}
                      />
                    </View>
                    <View style={styles.txInfo}>
                      <Text style={styles.txDesc}>{description}</Text>
                      <Text style={styles.txDate}>{formatDate(tx.createdAt)}</Text>
                    </View>
                    <Text
                      style={[
                        styles.txAmount,
                        {color: credit ? Colors.dark.success : Colors.dark.error},
                      ]}>
                      {amountStr}
                    </Text>
                  </View>
                  {idx < allRows.length - 1 && <Divider spacing={Spacing.sm} />}
                </React.Fragment>
              );
            })}
          </Card>
        )}
      </ScrollView>

      {/* Top Up modal */}
      <Modal visible={topupOpen} transparent animationType="fade" onRequestClose={() => setTopupOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Top up wallet</Text>
            <Text style={styles.modalSubtitle}>Pay with any card. Funds appear in your wallet instantly.</Text>

            {/* Country chip — auto-detected from the user's GPS so the
                charge currency reflects where they actually are. Tap
                cycles between the detected country's currency and the
                wallet's saved currency in case the user wants to top
                up in a different one (e.g. expat in Doha topping up
                their NZD wallet from a QAR card). */}
            {currentCountry?.countryCode && (
              <TouchableOpacity
                onPress={() => setTopupCurrency(prev => prev === currentCountry.currency ? (currency || 'USD') : currentCountry.currency)}
                activeOpacity={0.85}
                style={styles.countryChip}>
                <Icon name="public" size={14} color={Colors.dark.primary} />
                <Text style={styles.countryChipText}>
                  Detected: {currentCountry.countryName || currentCountry.countryCode}
                  {'  ·  '}charging in {topupCurrency}
                </Text>
              </TouchableOpacity>
            )}

            <Text style={styles.modalFieldLabel}>AMOUNT ({topupCurrency})</Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="decimal-pad"
              value={topupAmount}
              onChangeText={setTopupAmount}
              placeholder="20"
              placeholderTextColor={Colors.dark.textMuted}
            />
            <View style={styles.quickRow}>
              {[10, 25, 50, 100].map(v => (
                <TouchableOpacity key={v} style={styles.quickChip} onPress={() => setTopupAmount(String(v))}>
                  <Text style={styles.quickChipText}>{topupCurrency} {v}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setTopupOpen(false)}>
                <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary, topupBusy && {opacity: 0.6}]}
                disabled={topupBusy}
                onPress={handleTopup}>
                {topupBusy
                  ? <ActivityIndicator color="#FFFFFF" />
                  : <Text style={styles.modalBtnPrimaryText}>Top Up</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  brandTitle: {...Typography.labelMedium, color: Colors.dark.primary, letterSpacing: 2},
  brandSubtitle: {...Typography.headlineLarge, color: Colors.dark.text, marginBottom: Spacing.xl},
  balanceCard: {
    backgroundColor: Colors.dark.primary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xxl,
    overflow: 'hidden',
    marginBottom: Spacing.xxl,
  },
  balanceLabel: {...Typography.bodyMedium, color: 'rgba(255,255,255,0.7)'},
  balanceAmount: {...Typography.displayMedium, color: '#FFFFFF', marginTop: Spacing.sm},
  balanceDeco: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  actionRow: {flexDirection: 'row', gap: Spacing.lg, marginBottom: Spacing.xxl},
  actionBtn: {flex: 1, alignItems: 'center'},
  actionIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  actionLabel: {...Typography.labelMedium, color: Colors.dark.text},
  txHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {...Typography.titleSmall, color: Colors.dark.text},
  filterBtn: {flexDirection: 'row', alignItems: 'center'},
  filterText: {...Typography.labelSmall, color: Colors.dark.primary, marginLeft: Spacing.xs},
  txCard: {},
  txRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.xs},
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txInfo: {flex: 1, marginLeft: Spacing.md},
  txDesc: {...Typography.bodyMedium, color: Colors.dark.text},
  txDate: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  txAmount: {...Typography.titleSmall, textAlign: 'right'},
  loadingContainer: {alignItems: 'center', paddingVertical: Spacing.huge},
  loadingText: {...Typography.bodyMedium, color: Colors.dark.textMuted, marginTop: Spacing.md},

  modalOverlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: Spacing.xxl},
  modalCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xxl,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  modalTitle: {...Typography.titleMedium, color: Colors.dark.text},
  modalSubtitle: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: Spacing.xs, marginBottom: Spacing.md},
  countryChip: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.25)',
    marginBottom: 12,
  },
  countryChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.dark.primary,
  },
  modalFieldLabel: {...Typography.labelSmall, color: Colors.dark.textMuted, letterSpacing: 1, marginTop: Spacing.md},
  modalInput: {
    backgroundColor: Colors.dark.background,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    ...Typography.bodyMedium,
    marginTop: Spacing.xs,
  },
  quickRow: {flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md, marginBottom: Spacing.lg},
  quickChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 14,
    backgroundColor: Colors.dark.background,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  quickChipText: {...Typography.labelSmall, color: Colors.dark.text},

  modalBtnRow: {flexDirection: 'row', gap: Spacing.sm},
  modalBtn: {flex: 1, paddingVertical: Spacing.md, borderRadius: BorderRadius.sm, alignItems: 'center', justifyContent: 'center'},
  modalBtnSecondary: {backgroundColor: Colors.dark.background, borderWidth: 1, borderColor: Colors.dark.border},
  modalBtnSecondaryText: {...Typography.labelMedium, color: Colors.dark.text},
  modalBtnPrimary: {backgroundColor: Colors.dark.primary},
  modalBtnPrimaryText: {...Typography.labelMedium, color: '#FFFFFF'},
});
