import React from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const FAQ_ITEMS = [
  'I lost an item in the taxi, what do I do?',
  'How are cancellation fees calculated?',
  'My promo code didn\'t apply to my last trip',
  'Updating my payment method and billing info',
];

export const HelpSupportScreen = ({navigation, route}: any) => {
  return (
    <Screen>
      <Header title="How can we help?" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.subtitle}>
          Get 24/7 support for your rides, payments, and account safety.
        </Text>

        {/* Report Trip Issue */}
        <Card style={styles.card}>
          <View style={styles.issueHeader}>
            <Icon name="report-problem" size={24} color={Colors.dark.warning} />
            <Text style={styles.issueTitle}>Report a trip issue</Text>
          </View>
          <Text style={styles.issueDesc}>
            Select a recent trip to report a problem or request a refund.
          </Text>
          <TouchableOpacity style={styles.selectTripBtn}>
            <Text style={styles.selectTripText}>SELECT RECENT TRIP</Text>
            <Icon name="arrow-forward" size={16} color={Colors.dark.primary} />
          </TouchableOpacity>
        </Card>

        {/* Contact Options */}
        <View style={styles.contactRow}>
          <TouchableOpacity
            style={styles.contactCard}
            onPress={() => Linking.openURL('tel:+611300222333')}>
            <View style={styles.contactIcon}>
              <Icon name="phone" size={24} color={Colors.dark.primary} />
            </View>
            <Text style={styles.contactLabel}>Call Support</Text>
            <Text style={styles.contactDesc}>1300 222 333</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.contactCard}
            onPress={() => Linking.openURL('mailto:support@abtaxi.com.au')}>
            <View style={styles.contactIcon}>
              <Icon name="email" size={24} color={Colors.dark.primary} />
            </View>
            <Text style={styles.contactLabel}>Email Support</Text>
            <Text style={styles.contactDesc}>24/7 response</Text>
          </TouchableOpacity>
        </View>

        {/* FAQ */}
        <View style={styles.faqHeader}>
          <Text style={styles.sectionTitle}>Common Questions</Text>
          <TouchableOpacity>
            <Text style={styles.viewAllText}>VIEW ALL</Text>
          </TouchableOpacity>
        </View>
        <Card style={styles.faqCard}>
          {FAQ_ITEMS.map((item, idx) => (
            <React.Fragment key={idx}>
              <TouchableOpacity style={styles.faqItem}>
                <Icon name="help-outline" size={20} color={Colors.dark.textSecondary} />
                <Text style={styles.faqText}>{item}</Text>
                <Icon name="chevron-right" size={20} color={Colors.dark.textMuted} />
              </TouchableOpacity>
              {idx < FAQ_ITEMS.length - 1 && <Divider spacing={0} />}
            </React.Fragment>
          ))}
        </Card>

        {/* Safety Toolkit */}
        <Card style={styles.safetyCard}>
          <View style={styles.safetyHeader}>
            <Icon name="shield" size={28} color={Colors.dark.success} />
            <View style={styles.safetyInfo}>
              <Text style={styles.safetyTitle}>Safety is our priority</Text>
              <Text style={styles.safetyDesc}>
                Access emergency contacts, share your ride, and more.
              </Text>
            </View>
          </View>
          <Button
            title="ACCESS SAFETY TOOLKIT"
            onPress={() => {}}
            variant="outline"
            style={{marginTop: Spacing.lg}}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xxl,
  },
  card: {marginBottom: Spacing.lg},
  issueHeader: {flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm},
  issueTitle: {...Typography.titleSmall, color: Colors.dark.text, marginLeft: Spacing.sm},
  issueDesc: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginBottom: Spacing.md},
  selectTripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectTripText: {...Typography.labelMedium, color: Colors.dark.primary, marginRight: Spacing.xs},
  contactRow: {flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.xxl},
  contactCard: {
    flex: 1,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  contactIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(59,130,246,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  contactLabel: {...Typography.titleSmall, color: Colors.dark.text, marginBottom: 2},
  contactDesc: {...Typography.bodySmall, color: Colors.dark.textSecondary},
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {...Typography.titleSmall, color: Colors.dark.text},
  viewAllText: {...Typography.labelSmall, color: Colors.dark.primary},
  faqCard: {padding: 0, overflow: 'hidden', marginBottom: Spacing.xxl},
  faqItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  faqText: {...Typography.bodyMedium, color: Colors.dark.text, flex: 1, marginHorizontal: Spacing.md},
  safetyCard: {},
  safetyHeader: {flexDirection: 'row', alignItems: 'center'},
  safetyInfo: {flex: 1, marginLeft: Spacing.md},
  safetyTitle: {...Typography.titleSmall, color: Colors.dark.text},
  safetyDesc: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
});
