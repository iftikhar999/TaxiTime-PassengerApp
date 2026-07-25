import React, {useEffect, useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Switch, Alert, ActivityIndicator} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useAuthStore} from '../../store/authStore';
import apiClient from '../../services/apiClient';

type StripeCard = {
  id: string;
  brand?: string;
  last4?: string;
  expMonth?: number;
  expYear?: number;
};

// Cash is always available; real saved cards come from Stripe via
// GET /api/payments/methods.
const CASH_METHOD = {id: 'cash', type: 'cash', label: 'Cash', isDefault: true, icon: 'payments'};

const brandIcon = (brand?: string) => {
  const b = (brand || '').toLowerCase();
  if (b.includes('visa')) return 'credit-card';
  if (b.includes('master')) return 'credit-card';
  if (b.includes('amex')) return 'credit-card';
  return 'credit-card';
};

export const PaymentMethodsScreen = ({navigation, route}: any) => {
  const [savedCards, setSavedCards] = useState<StripeCard[]>([]);
  const [loadingCards, setLoadingCards] = useState(true);
  // Add-card form is deferred — card capture happens in-ride via Stripe
  // PaymentSheet. This screen just lists saved cards + shows Cash option.
  const [setDefault, setSetDefault] = useState(false);

  const user = useAuthStore(s => s.user);
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || 'Passenger';
  const initials = (user?.firstName?.[0] || '') + (user?.lastName?.[0] || '') || 'P';
  const userRating = typeof user?.rating === 'object' ? user?.rating?.average : user?.rating;

  useEffect(() => { loadCards(); }, []);

  const loadCards = async () => {
    setLoadingCards(true);
    try {
      const res = await apiClient.get('/api/payments/methods');
      setSavedCards(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (_err) {
      setSavedCards([]);
    } finally {
      setLoadingCards(false);
    }
  };

  const removeCard = (pmId: string) => {
    Alert.alert('Remove card', 'Are you sure you want to remove this card?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/payments/methods/${pmId}`);
            setSavedCards(prev => prev.filter(c => c.id !== pmId));
          } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.error || 'Could not remove card');
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <Header title="Wallet & Billing" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {/* User Info — real passenger from auth store */}
        <View style={styles.userRow}>
          <View style={styles.userAvatar}>
            <Text style={styles.userInitials}>{initials.toUpperCase()}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{fullName}</Text>
            <Text style={styles.userEmail}>{user?.email || user?.phone || ''}</Text>
            {userRating ? (
              <View style={styles.ratingRow}>
                <Icon name="star" size={14} color={Colors.dark.warning} />
                <Text style={styles.ratingText}>{Number(userRating).toFixed(2)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Saved Methods — Cash + real Stripe cards */}
        <Text style={styles.sectionTitle}>SAVED METHODS</Text>
        <Card style={styles.card}>
          {/* Cash */}
          <TouchableOpacity style={styles.methodRow}>
            <Icon name={CASH_METHOD.icon} size={24} color={Colors.dark.textSecondary} />
            <View style={styles.methodInfo}>
              <Text style={styles.methodLabel}>{CASH_METHOD.label}</Text>
            </View>
            <Icon name="check-circle" size={20} color={Colors.dark.success} />
          </TouchableOpacity>

          {/* Saved cards */}
          {loadingCards ? (
            <View style={{padding: Spacing.lg, alignItems: 'center'}}>
              <ActivityIndicator color={Colors.dark.primary} />
            </View>
          ) : savedCards.length > 0 ? (
            savedCards.map(card => (
              <React.Fragment key={card.id}>
                <Divider spacing={Spacing.sm} />
                <TouchableOpacity
                  style={styles.methodRow}
                  onLongPress={() => removeCard(card.id)}>
                  <Icon name={brandIcon(card.brand)} size={24} color={Colors.dark.textSecondary} />
                  <View style={styles.methodInfo}>
                    <Text style={styles.methodLabel}>
                      {card.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : 'Card'} •••• {card.last4 || '••••'}
                    </Text>
                    {card.expMonth && card.expYear ? (
                      <Text style={styles.methodBalance}>
                        Expires {String(card.expMonth).padStart(2, '0')}/{String(card.expYear).slice(-2)}
                      </Text>
                    ) : null}
                  </View>
                  <TouchableOpacity onPress={() => removeCard(card.id)}>
                    <Icon name="delete-outline" size={20} color={Colors.dark.textMuted} />
                  </TouchableOpacity>
                </TouchableOpacity>
              </React.Fragment>
            ))
          ) : (
            <>
              <Divider spacing={Spacing.sm} />
              <View style={{padding: Spacing.lg, alignItems: 'center'}}>
                <Text style={{color: Colors.dark.textMuted, textAlign: 'center'}}>
                  No saved cards yet.{'\n'}Pay by Card on your next ride and we'll save it here.
                </Text>
              </View>
            </>
          )}
        </Card>

        {/* Add Payment Method — opens Stripe PaymentSheet on AddCard screen */}
        <TouchableOpacity
          style={styles.addMethodBtn}
          onPress={() => navigation.navigate('AddCard')}>
          <Icon name="add-circle-outline" size={22} color={Colors.dark.primary} />
          <Text style={styles.addMethodText}>Add Payment Method</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  userRow: {flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xxl},
  userAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInitials: {...Typography.titleMedium, color: '#FFFFFF'},
  userInfo: {marginLeft: Spacing.lg},
  userName: {...Typography.titleMedium, color: Colors.dark.text},
  userEmail: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
  ratingRow: {flexDirection: 'row', alignItems: 'center', marginTop: 4},
  ratingText: {...Typography.labelSmall, color: Colors.dark.warning, marginLeft: 4},
  sectionTitle: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
    letterSpacing: 1,
  },
  card: {marginBottom: Spacing.sm},
  methodRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm},
  methodInfo: {flex: 1, marginLeft: Spacing.md},
  methodLabel: {...Typography.bodyMedium, color: Colors.dark.text},
  methodBalance: {...Typography.bodySmall, color: Colors.dark.success, marginTop: 2},
  addMethodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    marginTop: Spacing.sm,
  },
  addMethodText: {...Typography.labelMedium, color: Colors.dark.primary, marginLeft: Spacing.sm},
  inputLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.md,
  },
  input: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  inputRow: {flexDirection: 'row', gap: Spacing.md},
  inputHalf: {flex: 1},
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  toggleLabel: {...Typography.bodyMedium, color: Colors.dark.text},
});
