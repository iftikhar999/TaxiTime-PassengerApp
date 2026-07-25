import React, {useEffect, useState} from 'react';
import {Text, TextInput} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';
import {StripeProvider} from '@stripe/stripe-react-native';
import {RootNavigator} from './src/navigation/RootNavigator';
import apiClient from './src/services/apiClient';
import {toastConfig} from './src/components/toastConfig';
import {useSettingsStore, fontScaleFor} from './src/store/settingsStore';
import {AppAlertHost, patchGlobalAlert} from './src/components/AppAlert';
// Initialise i18n at module load so screens calling useTranslation()
// from anywhere in the tree get an initialised instance. The active
// language is then driven by the Settings → Language toggle via the
// boot subscriber in AppContent below.
import './src/i18n';

// Replace react-native's default Alert.alert with our themed dialog at
// module load. Every call site (including library code that calls
// `Alert.alert(...)` directly) routes through AppAlertHost — no
// per-screen edits needed.
patchGlobalAlert();

/**
 * Apply the accessibility toggles globally. We patch the *defaults* on
 * react-native's `Text` and `TextInput` so any component that doesn't
 * explicitly override these properties picks up the larger size /
 * higher contrast colour. Components that pass their own `style` keep
 * their look — so the legibility win is surfaced without breaking
 * carefully sized typography in the booking flow.
 *
 * `maxFontSizeMultiplier` couples our scale to the OS-level font
 * scaling on Android — it's already enabled by default but we set it
 * explicitly so the scale tracks. The base `style` carries colour &
 * fontSize bumps; per-screen styles still win where set.
 */
const applyAccessibilitySettings = (s: {largerText: boolean; highContrast: boolean}) => {
  const Anytext = Text as any;
  const Anyinput = TextInput as any;
  Anytext.defaultProps = Anytext.defaultProps || {};
  Anyinput.defaultProps = Anyinput.defaultProps || {};

  const scale = fontScaleFor(s);
  const baseStyle: any[] = [];
  if (s.largerText) {
    baseStyle.push({fontSize: Math.round(15 * scale)});
  }
  if (s.highContrast) {
    // Pure white-on-black bumps perceived contrast on the Material-style
    // dark theme (default text is around #E2E8F0, muted is #94A3B8). The
    // rest of the chrome still uses theme tokens, so toggling this gives
    // a noticeable shift without breaking the booking-flow color rules.
    baseStyle.push({color: '#FFFFFF'});
  }

  Anytext.defaultProps.style = baseStyle.length ? baseStyle : undefined;
  Anytext.defaultProps.maxFontSizeMultiplier = s.largerText ? 1.4 : 1.2;
  Anyinput.defaultProps.style = baseStyle.length ? baseStyle : undefined;
  Anyinput.defaultProps.maxFontSizeMultiplier = s.largerText ? 1.4 : 1.2;
};

const App = () => {
  // Fetch the real Stripe publishable key from the backend at start-up.
  // Keys are per-environment and safe to expose (public keys by design).
  const [stripeKey, setStripeKey] = useState<string | null>(null);
  useEffect(() => {
    apiClient
      .get('/api/payments/config')
      .then(res => setStripeKey(res.data?.publishableKey || ''))
      .catch(() => setStripeKey(''));
  }, []);

  // Hydrate settings on first mount, then resubscribe so any later
  // toggle of largerText / highContrast re-applies the global Text
  // patch immediately.
  useEffect(() => {
    // Boot i18n + theme + accessibility prefs once the settings store
    // hydrates from storage. The setColorMode call wires the legacy
    // `Colors.dark.X` proxy in src/theme/colors so inline color reads
    // across the app respect the toggle without per-screen migration.
    const {setColorMode} = require('./src/theme/colors');
    const i18n = require('./src/i18n').default;

    // Normalise the user-friendly language label stored in settings
    // ("English" / "العربية") to a 2-letter i18next code.
    const langToCode = (label: string): 'en' | 'ar' => {
      const l = String(label || '').toLowerCase();
      if (l.startsWith('ar') || l.includes('عرب')) return 'ar';
      return 'en';
    };

    useSettingsStore.getState().hydrate().then(() => {
      const s = useSettingsStore.getState();
      applyAccessibilitySettings(s);
      setColorMode(s.darkMode !== false);
      i18n.changeLanguage(langToCode(s.language));
    });
    const unsub = useSettingsStore.subscribe((s, prev) => {
      if (s.largerText !== prev.largerText || s.highContrast !== prev.highContrast) {
        applyAccessibilitySettings(s);
      }
      if (s.darkMode !== prev.darkMode) {
        setColorMode(s.darkMode !== false);
      }
      if (s.language !== prev.language) {
        i18n.changeLanguage(langToCode(s.language));
      }
    });
    return () => unsub();
  }, []);

  const appTree = (
    <SafeAreaProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
      <Toast config={toastConfig} topOffset={60} />
      {/* App-wide themed Alert host — receives showAlert() / monkey-
          patched Alert.alert() calls from anywhere in the tree. */}
      <AppAlertHost />
    </SafeAreaProvider>
  );

  return (
    <GestureHandlerRootView style={{flex: 1}}>
      {stripeKey
        ? (
          <StripeProvider publishableKey={stripeKey} merchantIdentifier="merchant.com.taxitime.passenger">
            {appTree}
          </StripeProvider>
        )
        // Render without StripeProvider if key fetch fails — CARD button will
        // surface an error; cash rides still work.
        : appTree}
    </GestureHandlerRootView>
  );
};

export default App;
