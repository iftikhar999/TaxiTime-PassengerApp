import React from 'react';
import {AccessibilityInfo, View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius, useThemeColors} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import {useAuthStore} from '../../store/authStore';
import apiClient from '../../services/apiClient';
import {useSettingsStore} from '../../store/settingsStore';

const UserNameRow: React.FC = () => {
  const user = useAuthStore(s => s.user);
  const c = useThemeColors();
  // Local style derivation — UserNameRow is a separate component so it
  // can't reach the parent's `styles` const. Re-derives off the same
  // makeStyles() factory used by SettingsScreen so theme + size match.
  const styles = React.useMemo(() => makeStyles(c), [c]);
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || 'Passenger';
  return (
    <View style={styles.nameRow}>
      <Icon name="person" size={22} color={c.textSecondary} />
      <Text style={styles.nameText}>{fullName}</Text>
    </View>
  );
};

export const SettingsScreen = ({navigation, route}: any) => {
  const logout = useAuthStore(s => s.logout);
  const settings = useSettingsStore();
  const {t} = useTranslation();
  // Re-derive styles from the active palette so toggling Dark Mode
  // immediately re-skins the screen — StyleSheet.create() is static so
  // we re-run it inside the component via useMemo keyed on the theme.
  const c = useThemeColors();
  const styles = React.useMemo(() => makeStyles(c), [c]);

  // Hydrate once. The boot subscriber in App.tsx also calls this — calling
  // it again here is a cheap no-op that keeps SettingsScreen self-contained
  // if it's ever opened before App-level hydration finishes.
  React.useEffect(() => {
    if (!settings.hydrated) settings.hydrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPushNotif = (v: boolean) => settings.update({pushNotif: v});
  const setEmailNotif = (v: boolean) => settings.update({emailNotif: v});
  const setSmsNotif = (v: boolean) => settings.update({smsNotif: v});
  const setMapType = (v: 'standard' | 'satellite') => settings.update({mapType: v});
  const setDarkMode = (v: boolean) => settings.update({darkMode: v});
  // Accessibility toggles also fire a screenreader announcement so the
  // change is perceptible even before the visual restyling lands. The
  // boot subscriber in App.tsx picks up the store change and re-applies
  // Text.defaultProps so subsequent renders use the new font scale /
  // contrast palette.
  const setLargerText = (v: boolean) => {
    settings.update({largerText: v});
    AccessibilityInfo.announceForAccessibility(`Larger text ${v ? 'on' : 'off'}`);
    Toast.show({
      type: 'info',
      text1: `Larger text ${v ? 'enabled' : 'disabled'}`,
      text2: 'Text size will update across the app.',
      visibilityTime: 1800,
    });
  };
  const setHighContrast = (v: boolean) => {
    settings.update({highContrast: v});
    AccessibilityInfo.announceForAccessibility(`High contrast ${v ? 'on' : 'off'}`);
    Toast.show({
      type: 'info',
      text1: `High contrast ${v ? 'enabled' : 'disabled'}`,
      text2: 'Foreground and background contrast adjusted.',
      visibilityTime: 1800,
    });
  };
  const {pushNotif, emailNotif, smsNotif, mapType, darkMode, largerText, highContrast} = settings;

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete your account?',
      'This permanently removes your profile, saved places, payment methods, and ride history. This action cannot be undone.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.delete('/api/auth/me');
              Toast.show({type: 'success', text1: 'Account deleted'});
              await logout();
            } catch (err: any) {
              const msg = err?.response?.data?.message || err?.message || '';
              Toast.show({type: 'error', text1: 'Delete failed', text2: msg});
            }
          },
        },
      ],
    );
  };

  const ToggleRow = ({label, value, onValueChange}: {label: string; value: boolean; onValueChange: (v: boolean) => void}) => (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{false: c.surfaceElevated, true: c.primary}}
        thumbColor="#FFFFFF"
      />
    </View>
  );

  return (
    <Screen>
      <Header title={t('settings.title', {defaultValue: 'Settings'})} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {/* User Name — real passenger from auth store */}
        <UserNameRow />


        {/* Notifications & Privacy */}
        <Text style={styles.sectionTitle}>{t('settings.notifications', {defaultValue: 'NOTIFICATIONS & PRIVACY'})}</Text>
        <Card style={styles.card}>
          <ToggleRow label="Push Notifications" value={pushNotif} onValueChange={setPushNotif} />
          <Divider spacing={Spacing.sm} />
          <ToggleRow label="Email" value={emailNotif} onValueChange={setEmailNotif} />
          <Divider spacing={Spacing.sm} />
          <ToggleRow label="SMS" value={smsNotif} onValueChange={setSmsNotif} />
        </Card>

        {/* App Experience */}
        <Text style={styles.sectionTitle}>{t('settings.appExperience', {defaultValue: 'APP EXPERIENCE'})}</Text>
        <Card style={styles.card}>
          {/* Language selector — toggles between English and Arabic
              today. The settings store value drives i18n.changeLanguage()
              via the boot subscriber in App.tsx, so screens that have
              been migrated to t() flip immediately. */}
          <View>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>{t('settings.language', {defaultValue: 'Language'})}</Text>
              <View style={styles.segmentedControl}>
                <TouchableOpacity
                  style={[styles.segmentBtn, settings.language === 'English' && styles.segmentBtnActive]}
                  onPress={() => settings.update({language: 'English'})}>
                  <Text style={[styles.segmentText, settings.language === 'English' && styles.segmentTextActive]}>EN</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.segmentBtn, settings.language === 'العربية' && styles.segmentBtnActive]}
                  onPress={() => settings.update({language: 'العربية'})}>
                  <Text style={[styles.segmentText, settings.language === 'العربية' && styles.segmentTextActive]}>AR</Text>
                </TouchableOpacity>
              </View>
            </View>
            <Text style={styles.note}>{t('settings.languageRoadmap', {defaultValue: 'More languages coming soon.'})}</Text>
          </View>
          <Divider spacing={Spacing.sm} />
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Map Type</Text>
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                style={[styles.segmentBtn, mapType === 'standard' && styles.segmentBtnActive]}
                onPress={() => setMapType('standard')}>
                <Text style={[styles.segmentText, mapType === 'standard' && styles.segmentTextActive]}>
                  STANDARD
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, mapType === 'satellite' && styles.segmentBtnActive]}
                onPress={() => setMapType('satellite')}>
                <Text style={[styles.segmentText, mapType === 'satellite' && styles.segmentTextActive]}>
                  SATELLITE
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <Divider spacing={Spacing.sm} />
          {/* Dark Mode flag is parked as a preview — the entire app's
              colour palette is currently dark-only. Light theme is on
              the roadmap; flipping it today only persists the
              preference. Annotated so the user knows. */}
          <View>
            <ToggleRow label="Dark Mode" value={darkMode} onValueChange={setDarkMode} />
            <Text style={[styles.note]}>App is dark-only today — light theme coming soon.</Text>
          </View>
        </Card>

        {/* Accessibility — both toggles are wired into App.tsx's
            Text/TextInput defaults, so they take effect immediately
            across every screen. Larger Text bumps the base font 1.15×
            with a 1.4× max OS scale; High Contrast switches text to
            pure white for darker backgrounds. */}
        <Text style={styles.sectionTitle}>{t('settings.accessibility', {defaultValue: 'ACCESSIBILITY'})}</Text>
        <Card style={styles.card}>
          <ToggleRow label="Larger Text" value={largerText} onValueChange={setLargerText} />
          <Divider spacing={Spacing.sm} />
          <ToggleRow label="High Contrast" value={highContrast} onValueChange={setHighContrast} />
        </Card>

        {/* Delete Account */}
        <Button
          title="Delete Account"
          onPress={handleDeleteAccount}
          variant="danger"
          style={{marginTop: Spacing.xxxl}}
        />
      </ScrollView>
    </Screen>
  );
};

// Theme-aware factory so styles re-evaluate when the active palette
// changes. The component calls useMemo(makeStyles, [c]) so a Dark Mode
// toggle immediately re-skins every style on this screen.
const makeStyles = (c: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  nameText: {...Typography.titleMedium, color: c.text, marginLeft: Spacing.md},
  sectionTitle: {
    ...Typography.labelSmall,
    color: c.textMuted,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
    letterSpacing: 1,
  },
  card: {marginBottom: Spacing.sm},
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  toggleLabel: {...Typography.bodyMedium, color: c.text},
  note: {fontSize: 11, color: c.textMuted, fontStyle: 'italic', paddingHorizontal: Spacing.md, paddingBottom: 6},
  selectorBtn: {flexDirection: 'row', alignItems: 'center'},
  selectorText: {...Typography.bodyMedium, color: c.textSecondary, marginRight: Spacing.xs},
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: c.surfaceElevated,
    borderRadius: BorderRadius.sm,
    padding: 2,
  },
  segmentBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.sm - 2,
  },
  segmentBtnActive: {backgroundColor: c.primary},
  segmentText: {...Typography.labelSmall, color: c.textMuted},
  segmentTextActive: {color: '#FFFFFF'},
});
