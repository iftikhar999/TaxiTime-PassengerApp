import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Avatar} from '../../components/ui/Avatar';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';

const TIP_OPTIONS = [
  {label: '$2', value: 2},
  {label: '$5', value: 5},
  {label: '$10', value: 10},
  {label: 'Custom', value: -1},
];

export const TipDriverScreen = ({navigation, route}: any) => {
  const {job, driver, rating} = route.params || {};
  const [selectedTip, setSelectedTip] = useState(5);
  const [customAmount, setCustomAmount] = useState('');
  const [isCustom, setIsCustom] = useState(false);

  const activeTip = isCustom ? (parseFloat(customAmount) || 0) : selectedTip;

  // Extract driver info
  const driverFirstName = driver?.firstName || driver?.name?.split(' ')[0] || 'Driver';
  const driverLastName = driver?.lastName || driver?.name?.split(' ').slice(1).join(' ') || '';
  const driverName = driver?.name || `${driverFirstName} ${driverLastName}`.trim();
  const driverRating = driver?.rating?.average || driver?.rating || 0;

  // Trip subtotal from job data
  const tripSubtotal =
    job?.actualFare || job?.finalAmount || job?.estimatedPrice || 0;

  const handleSelect = (value: number) => {
    if (value === -1) {
      setIsCustom(true);
      setSelectedTip(0);
    } else {
      setIsCustom(false);
      setSelectedTip(value);
      setCustomAmount('');
    }
  };

  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (activeTip <= 0) {
      handleSkip();
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.post('/api/payments/tip', {
        jobId: job?.jobId || job?.id,
        tripId: job?.tripId,
        amount: activeTip,
        driverId: driver?.id,
      });
      const status = res.data?.status;
      const msg =
        status === 'COMPLETED'
          ? `Thank you! Your $${activeTip.toFixed(2)} tip has been charged to your card.`
          : `Thank you! Please hand $${activeTip.toFixed(2)} cash to ${driverName}.`;
      Alert.alert('Tip sent', msg, [
        {
          text: 'OK',
          onPress: () =>
            navigation.reset({index: 0, routes: [{name: 'MainTabs'}]}),
        },
      ]);
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'Could not record tip — please try again';
      Alert.alert('Tip failed', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = () => {
    navigation.reset({index: 0, routes: [{name: 'MainTabs'}]});
  };

  return (
    <Screen>
      <Header title="A&B TAXI" />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Driver section */}
        <View style={styles.driverSection}>
          <Avatar name={driverName} size={80} />
          <Text style={styles.driverName}>{driverName}</Text>
          <View style={styles.driverRatingRow}>
            <Icon name="star" size={16} color={Colors.dark.warning} />
            <Text style={styles.driverRatingText}>
              {driverRating > 0 ? Number(driverRating).toFixed(1) : 'New'}
            </Text>
          </View>
        </View>

        {/* Tip prompt */}
        <Text style={styles.tipTitle}>Would you like to leave a tip?</Text>
        <Text style={styles.tipDesc}>
          100% of tip goes directly to {driverName} for their excellent service today.
        </Text>

        {/* Tip options */}
        <View style={styles.tipOptionsRow}>
          {TIP_OPTIONS.map((option) => {
            const isActive =
              option.value === -1
                ? isCustom
                : !isCustom && selectedTip === option.value;
            return (
              <TouchableOpacity
                key={option.label}
                style={[styles.tipOption, isActive && styles.tipOptionActive]}
                onPress={() => handleSelect(option.value)}
                activeOpacity={0.7}>
                <Text
                  style={[
                    styles.tipOptionText,
                    isActive && styles.tipOptionTextActive,
                  ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Custom input */}
        {isCustom && (
          <View style={styles.customInputWrap}>
            <Text style={styles.customDollar}>$</Text>
            <TextInput
              style={styles.customInput}
              value={customAmount}
              onChangeText={setCustomAmount}
              placeholder="0.00"
              placeholderTextColor={Colors.dark.textMuted}
              keyboardType="decimal-pad"
              autoFocus
            />
          </View>
        )}

        <Divider spacing={Spacing.xl} />

        {/* Trip summary */}
        <Card style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Trip Subtotal</Text>
            <Text style={styles.summaryValue}>
              ${Number(tripSubtotal).toFixed(2)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Gratuity</Text>
            <Text style={[styles.summaryValue, {color: Colors.dark.success}]}>
              +${activeTip.toFixed(2)}
            </Text>
          </View>
          <Divider spacing={Spacing.md} />
          <View style={styles.summaryRow}>
            <Text style={styles.selectedTipLabel}>SELECTED TIP</Text>
            <Text style={styles.selectedTipValue}>${activeTip.toFixed(2)}</Text>
          </View>
        </Card>

        {/* Confirm CTA */}
        <Button
          title={submitting ? 'Processing…' : `Confirm $${activeTip.toFixed(2)} Tip`}
          onPress={handleConfirm}
          disabled={activeTip <= 0 || submitting}
          style={styles.confirmBtn}
        />

        {/* No thanks / Skip */}
        <TouchableOpacity style={styles.noThanksRow} onPress={handleSkip}>
          <Text style={styles.noThanksText}>NO THANKS</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipRow} onPress={handleSkip}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  scrollContent: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  driverSection: {
    alignItems: 'center',
    paddingTop: Spacing.xl,
    marginBottom: Spacing.xxl,
  },
  driverName: {
    ...Typography.titleLarge,
    color: Colors.dark.text,
    marginTop: Spacing.md,
  },
  driverRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  driverRatingText: {
    ...Typography.labelMedium,
    color: Colors.dark.warning,
    marginLeft: 4,
  },
  tipTitle: {
    ...Typography.headlineMedium,
    color: Colors.dark.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  tipDesc: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
  },
  tipOptionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  tipOption: {
    flex: 1,
    marginHorizontal: Spacing.xs,
    paddingVertical: Spacing.md + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1.5,
    borderColor: Colors.dark.border,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  tipOptionActive: {
    backgroundColor: 'rgba(59,130,246,0.15)',
    borderColor: Colors.dark.primary,
  },
  tipOptionText: {
    ...Typography.titleMedium,
    color: Colors.dark.textSecondary,
  },
  tipOptionTextActive: {
    color: Colors.dark.primary,
  },
  customInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.primary,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    minHeight: 56,
  },
  customDollar: {
    ...Typography.headlineMedium,
    color: Colors.dark.primary,
    marginRight: Spacing.sm,
  },
  customInput: {
    flex: 1,
    ...Typography.headlineMedium,
    color: Colors.dark.text,
    paddingVertical: Spacing.md,
  },
  summaryCard: {marginBottom: Spacing.xxl},
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  summaryLabel: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
  },
  summaryValue: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
  },
  selectedTipLabel: {
    ...Typography.labelMedium,
    color: Colors.dark.textMuted,
    letterSpacing: 0.5,
  },
  selectedTipValue: {
    ...Typography.headlineMedium,
    color: Colors.dark.primary,
  },
  confirmBtn: {
    marginBottom: Spacing.lg,
  },
  noThanksRow: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    marginBottom: Spacing.sm,
  },
  noThanksText: {
    ...Typography.labelLarge,
    color: Colors.dark.textMuted,
    letterSpacing: 1,
  },
  skipRow: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  skipText: {
    ...Typography.labelLarge,
    color: Colors.dark.textMuted,
  },
});
