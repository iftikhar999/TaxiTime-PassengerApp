import React, {useEffect, useState, useCallback} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import apiClient from '../../services/apiClient';

type AvailablePromo = {
  id: string;
  code: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscount: number | null;
  currency: string;
  validUntil: string | null;
  serviceType: string | null;
};

export const PromoCodesScreen = ({navigation, route}: any) => {
  const [promoInput, setPromoInput] = useState('');
  const [applying, setApplying] = useState(false);
  const [available, setAvailable] = useState<AvailablePromo[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAvailable = useCallback(async () => {
    try {
      // Caller may pass through coords via route.params from a booking flow so
      // we can filter promos by the pickup's zone. Safe fallback if missing.
      const lat = route?.params?.lat;
      const lng = route?.params?.lng;
      const serviceType = route?.params?.serviceType || 'TAXI';
      // When the rider has already chosen a specific company on the
      // comparison screen, scope the promo list to that company so they
      // don't see codes that won't apply to the carrier doing the trip.
      // Platform-wide codes (companyId IS NULL on the row) still surface.
      const companyId = route?.params?.companyId || null;
      const res = await apiClient.get('/api/promo-codes/available', {
        params: {
          ...(Number.isFinite(lat) && Number.isFinite(lng) ? {lat, lng} : {}),
          serviceType,
          ...(companyId ? {companyId} : {}),
        },
      });
      setAvailable(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (_err) {
      setAvailable([]);
    } finally {
      setLoadingList(false);
      setRefreshing(false);
    }
  }, [route?.params?.lat, route?.params?.lng, route?.params?.serviceType, route?.params?.companyId]);

  useEffect(() => { loadAvailable(); }, [loadAvailable]);

  const onRefresh = () => { setRefreshing(true); loadAvailable(); };

  const copyCode = (code: string) => {
    // We fill the code into the input field so the user can tap "Apply" immediately.
    // (Skipping @react-native-clipboard/clipboard to avoid an extra native dep.)
    setPromoInput(code);
    Toast.show({type: 'success', text1: 'Code applied', text2: `Tap Apply to validate ${code}`});
  };

  const formatDiscount = (p: AvailablePromo) =>
    p.discountType === 'PERCENTAGE'
      ? `${p.discountValue}% OFF${p.maxDiscount ? ` (up to ${p.currency} ${p.maxDiscount})` : ''}`
      : `${p.currency} ${p.discountValue} OFF`;

  const handleApply = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setApplying(true);
    try {
      const res = await apiClient.post('/api/promo-codes/validate', { code, orderAmount: 50, serviceType: 'TAXI' });
      const d = res.data?.data;
      if (res.data?.success && d) {
        const discount = d.discountType === 'PERCENTAGE'
          ? `${d.discountValue}% off (save $${Number(d.calculatedDiscount || 0).toFixed(2)})`
          : `$${d.discountValue} off`;
        Toast.show({type: 'success', text1: 'Promo valid', text2: `${d.code}: ${discount}`});
      } else {
        Toast.show({type: 'error', text1: 'Invalid code', text2: res.data?.message || 'Cannot use this code'});
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Could not validate promo';
      Toast.show({type: 'error', text1: 'Invalid code', text2: msg});
    } finally {
      setApplying(false);
    }
  };

  return (
    <Screen>
      <Header title="Promo Codes" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.dark.textMuted} />}>
        {/* Promo Input */}
        <Card style={styles.inputCard}>
          <Text style={styles.inputTitle}>Have a promo code?</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Enter promo code"
              placeholderTextColor={Colors.dark.textMuted}
              value={promoInput}
              onChangeText={setPromoInput}
              autoCapitalize="characters"
            />
            <TouchableOpacity style={styles.applyBtn} onPress={handleApply} disabled={applying || !promoInput.trim()}>
              {applying
                ? <ActivityIndicator color="#FFF" />
                : <Text style={styles.applyBtnText}>Apply</Text>
              }
            </TouchableOpacity>
          </View>
        </Card>

        {/* Available Offers — live list from backend, filtered to passenger's zone */}
        <Text style={styles.sectionTitle}>Available Offers</Text>
        {loadingList ? (
          <View style={{padding: Spacing.xl, alignItems: 'center'}}>
            <ActivityIndicator color={Colors.dark.primary} />
          </View>
        ) : available.length === 0 ? (
          <Card style={styles.promoCard}>
            <View style={{alignItems: 'center', padding: Spacing.lg}}>
              <Icon name="local-offer" size={40} color={Colors.dark.textMuted} />
              <Text style={[styles.promoTitle, {marginTop: Spacing.sm}]}>No offers right now</Text>
              <Text style={styles.promoDesc}>Check back soon — or enter a code above if you have one.</Text>
            </View>
          </Card>
        ) : available.map(p => (
          <Card key={p.id} style={styles.promoCard}>
            <View style={styles.promoHeader}>
              <View style={styles.promoIconWrap}>
                <Icon name="local-offer" size={20} color={Colors.dark.success} />
              </View>
              <View style={styles.promoInfo}>
                <Text style={styles.promoTitle}>{formatDiscount(p)}</Text>
                {p.description ? <Text style={styles.promoDesc}>{p.description}</Text> : null}
                {p.minOrderAmount ? (
                  <Text style={styles.promoDesc}>Min order: {p.currency} {p.minOrderAmount}</Text>
                ) : null}
              </View>
            </View>
            <Divider spacing={Spacing.md} />
            <View style={styles.promoFooter}>
              <TouchableOpacity style={styles.codeBadge} onPress={() => copyCode(p.code)}>
                <Text style={styles.codeText}>{p.code}</Text>
                <Icon name="arrow-upward" size={14} color={Colors.dark.primary} style={{marginLeft: 6}} />
              </TouchableOpacity>
              {p.validUntil ? (
                <Text style={styles.expiryText}>
                  Expires {new Date(p.validUntil).toLocaleDateString()}
                </Text>
              ) : null}
            </View>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  inputCard: {marginBottom: Spacing.xxl},
  inputTitle: {...Typography.titleSmall, color: Colors.dark.text, marginBottom: Spacing.md},
  inputRow: {flexDirection: 'row', gap: Spacing.sm},
  input: {
    flex: 1,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  applyBtn: {
    backgroundColor: Colors.dark.primary,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyBtnText: {...Typography.labelMedium, color: '#FFFFFF'},
  sectionTitle: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    marginBottom: Spacing.md,
  },
  promoCard: {marginBottom: Spacing.md},
  promoHeader: {flexDirection: 'row', alignItems: 'center'},
  promoIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(34,197,94,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  promoInfo: {flex: 1, marginLeft: Spacing.md},
  promoTitle: {...Typography.titleSmall, color: Colors.dark.text},
  promoDesc: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
  promoFooter: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  codeBadge: {
    backgroundColor: 'rgba(59,130,246,0.15)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  codeText: {...Typography.labelMedium, color: Colors.dark.primary, letterSpacing: 1},
  expiryText: {...Typography.bodySmall, color: Colors.dark.textMuted},
  expiredCard: {opacity: 0.6},
  expiredText: {color: Colors.dark.textMuted},
  expiredCodeBadge: {backgroundColor: 'rgba(100,116,139,0.15)'},
});
