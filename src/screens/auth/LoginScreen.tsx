import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing} from '../../theme';
import {Screen} from '../../components/layout/Screen';
import {Input} from '../../components/ui/Input';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {useAuthStore} from '../../store/authStore';
import * as authService from '../../services/authService';

const DEV_DEFAULTS = {emailOrPhone: 'customer1@abtaxi.com', password: 'password1'};

export const LoginScreen = ({navigation}: any) => {
  const [emailOrPhone, setEmailOrPhone] = useState(DEV_DEFAULTS.emailOrPhone);
  const [password, setPassword] = useState(DEV_DEFAULTS.password);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const storeLogin = useAuthStore(s => s.login);

  const handleLogin = async () => {
    if (!emailOrPhone || !password) {
      setError('Please fill in all fields');
      return;
    }
    setLoading(true);
    setError('');

    try {
      // Detect if input is email or phone
      const isEmail = emailOrPhone.includes('@');
      const credentials = {
        email: isEmail ? emailOrPhone : undefined,
        phone: !isEmail ? emailOrPhone : undefined,
        password,
      };

      const result = await authService.login(credentials);

      if (result.success) {
        storeLogin(result.user, result.token);
        // 🔥 Register this device for FCM pushes. Fire-and-forget.
        try {
          const {initPushNotifications} = await import('../../services/pushNotifications');
          initPushNotifications(result.token).catch(() => {});
        } catch (e) { /* ignore */ }
      } else {
        setError(result.message || 'Invalid credentials');
      }
    } catch (e: any) {
      setError(e.message || 'Login failed. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.logoRow}>
              <Icon name="local-taxi" size={28} color={Colors.dark.primary} />
              <Text style={styles.brand}> A&B TAXI</Text>
            </View>
            <Text style={styles.welcome}>Welcome Back.</Text>
            <Text style={styles.subtitle}>Step into your ride concierge.</Text>
          </View>

          <Input
            label="EMAIL OR PHONE"
            placeholder="name@example.com or +61 400 000 000"
            leftIcon="person"
            keyboardType="email-address"
            autoCapitalize="none"
            value={emailOrPhone}
            onChangeText={setEmailOrPhone}
          />

          <Input
            label="PASSWORD"
            placeholder="••••••••"
            isPassword
            value={password}
            onChangeText={setPassword}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity style={styles.forgotBtn}>
            <Text style={styles.forgotText}>Forgot?</Text>
          </TouchableOpacity>

          <Button title="Log In  →" onPress={handleLogin} loading={loading} style={{marginTop: 8}} />

          <View style={styles.socialSection}>
            <Text style={styles.socialLabel}>SIGN IN WITH</Text>
            <View style={styles.socialRow}>
              <TouchableOpacity style={styles.socialBtn}>
                <Icon name="apple" size={24} color={Colors.dark.text} />
                <Text style={styles.socialText}> Apple</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.socialBtn}>
                <Icon name="g-translate" size={24} color={Colors.dark.text} />
                <Text style={styles.socialText}> Google</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.signupRow}>
            <Text style={styles.signupText}>New to A&B Taxi? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={styles.signupLink}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: 24, paddingTop: 40},
  header: {marginBottom: 32},
  logoRow: {flexDirection: 'row', alignItems: 'center', marginBottom: 24},
  brand: {...Typography.titleLarge, color: Colors.dark.text},
  welcome: {...Typography.displaySmall, color: Colors.dark.text},
  subtitle: {...Typography.bodyLarge, color: Colors.dark.textSecondary, marginTop: 4},
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.lg,
    gap: 12,
  },
  orText: {...Typography.labelSmall, color: Colors.dark.textMuted, marginHorizontal: 12},
  error: {...Typography.bodySmall, color: Colors.dark.error, marginBottom: 8},
  forgotBtn: {alignSelf: 'flex-end', marginBottom: 8},
  forgotText: {...Typography.labelMedium, color: Colors.dark.primary},
  socialSection: {marginTop: 32, alignItems: 'center'},
  socialLabel: {...Typography.labelSmall, color: Colors.dark.textMuted, marginBottom: 16},
  socialRow: {flexDirection: 'row', gap: 16},
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  socialText: {...Typography.labelMedium, color: Colors.dark.text},
  signupRow: {flexDirection: 'row', justifyContent: 'center', marginTop: 24},
  signupText: {...Typography.bodyMedium, color: Colors.dark.textSecondary},
  signupLink: {...Typography.labelMedium, color: Colors.dark.primary},
});
