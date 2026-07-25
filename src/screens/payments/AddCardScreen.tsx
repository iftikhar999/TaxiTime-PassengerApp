import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert} from 'react-native';
import {useStripe} from '@stripe/stripe-react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';

/**
 * Add a payment card using Stripe's PaymentSheet.
 *
 * The previous implementation collected raw card details (PAN, CVC, expiry)
 * in plain React Native TextInput state and threw them away on "Add Card" —
 * broken functionality AND a PCI-DSS violation. We never handle raw card
 * data in-app anymore; Stripe's UI does the tokenization.
 *
 * Flow:
 *   1. Request a SetupIntent from the backend
 *   2. initPaymentSheet({ setupIntentClientSecret, customerId, ephemeralKey })
 *   3. presentPaymentSheet() — Stripe UI captures the card securely
 *   4. On success the card is attached to the user's Stripe customer and
 *      will appear in /api/payments/methods (i.e. Wallet & Billing)
 */
export const AddCardScreen = ({navigation}: any) => {
  const {initPaymentSheet, presentPaymentSheet} = useStripe();
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);

  const prepareSheet = useCallback(async () => {
    setLoading(true);
    setReady(false);
    try {
      const {data} = await apiClient.post('/api/payments/setup-intent');
      if (!data?.setupIntent) {
        throw new Error('Could not initialise payment sheet');
      }
      const {error} = await initPaymentSheet({
        merchantDisplayName: 'A/B Taxi',
        customerId: data.customer,
        customerEphemeralKeySecret: data.ephemeralKey,
        setupIntentClientSecret: data.setupIntent,
        // Tell Stripe we're capturing for future off-session charges
        allowsDelayedPaymentMethods: false,
        returnURL: 'abtaxi://stripe-redirect',
      });
      if (error) {
        console.warn('[AddCard] initPaymentSheet error:', error);
        Alert.alert('Error', error.message || 'Could not initialise payment sheet');
        return;
      }
      setReady(true);
    } catch (err: any) {
      Alert.alert(
        'Error',
        err?.response?.data?.error || err?.message || 'Could not initialise payment sheet',
      );
    } finally {
      setLoading(false);
    }
  }, [initPaymentSheet]);

  useEffect(() => {
    prepareSheet();
  }, [prepareSheet]);

  const handleAddCard = async () => {
    if (!ready) return;
    setSaving(true);
    try {
      const {error} = await presentPaymentSheet();
      if (error) {
        // User cancelled or Stripe returned an error — don't treat cancel as fatal
        if (error.code !== 'Canceled') {
          Alert.alert('Error', error.message || 'Could not save card');
        }
        setSaving(false);
        return;
      }
      // Success — card is attached to the Stripe customer
      Alert.alert('Card saved', 'Your card is now available for payments.', [
        {text: 'OK', onPress: () => navigation.goBack()},
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not save card');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title="Add Payment Method" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.iconCircle}>
          <Icon name="add-card" size={48} color={Colors.dark.primary} />
        </View>

        <Text style={styles.heading}>Add a new card</Text>
        <Text style={styles.subheading}>
          Your card details are captured directly by Stripe — we never see or store them.
        </Text>

        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Icon name="lock" size={20} color={Colors.dark.success} />
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>Secure</Text>
              <Text style={styles.infoBody}>Cards are tokenised by Stripe. Your full card number is never sent to our servers.</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Icon name="flash-on" size={20} color={Colors.dark.primary} />
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>Fast checkout</Text>
              <Text style={styles.infoBody}>Once saved, you can pay for any ride with a single tap.</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Icon name="verified-user" size={20} color={Colors.dark.textSecondary} />
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>PCI-DSS compliant</Text>
              <Text style={styles.infoBody}>Stripe handles all regulatory requirements on our behalf.</Text>
            </View>
          </View>
        </Card>

        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator color={Colors.dark.primary} />
            <Text style={styles.loaderText}>Preparing secure checkout…</Text>
          </View>
        ) : (
          <Button
            title={saving ? 'Opening Stripe…' : 'Add a card'}
            onPress={handleAddCard}
            disabled={!ready || saving}
            style={{marginTop: Spacing.xl}}
          />
        )}

        <View style={styles.securityBadge}>
          <Icon name="lock" size={14} color={Colors.dark.textMuted} />
          <Text style={styles.securityText}>Secured by Stripe</Text>
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge, alignItems: 'center'},
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.dark.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  heading: {...Typography.headlineSmall, color: Colors.dark.text, marginBottom: Spacing.sm, textAlign: 'center'},
  subheading: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xxl,
    textAlign: 'center',
    maxWidth: 320,
  },
  infoCard: {width: '100%', padding: Spacing.lg},
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
  },
  infoText: {flex: 1},
  infoTitle: {...Typography.labelMedium, color: Colors.dark.text, marginBottom: 2},
  infoBody: {...Typography.bodySmall, color: Colors.dark.textSecondary},
  loader: {marginTop: Spacing.xxl, alignItems: 'center'},
  loaderText: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: Spacing.sm},
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
  securityText: {...Typography.labelSmall, color: Colors.dark.textMuted, marginLeft: Spacing.xs},
});
