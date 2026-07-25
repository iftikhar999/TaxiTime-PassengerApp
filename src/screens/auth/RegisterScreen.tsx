import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity} from 'react-native';
import {Colors, Typography, Spacing} from '../../theme';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Input} from '../../components/ui/Input';
import {Button} from '../../components/ui/Button';
import {useAuthStore} from '../../store/authStore';
import * as authService from '../../services/authService';

export const RegisterScreen = ({navigation}: any) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const storeLogin = useAuthStore(s => s.login);

  const handleRegister = async () => {
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const result = await authService.register({
        firstName,
        lastName,
        email,
        phone,
        password,
        role: 'PASSENGER',
      });

      if (result.success) {
        storeLogin(result.user, result.token);
      } else {
        setError(result.message || 'Registration failed');
      }
    } catch (e: any) {
      setError(e.message || 'Registration failed. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Header title="Create Account" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{flex: 1}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>Create Account</Text>
          <Text style={styles.subtitle}>Start your journey with premium comfort.</Text>

          <View style={styles.row}>
            <View style={{flex: 1, marginRight: 8}}>
              <Input label="FIRST NAME" placeholder="John" value={firstName} onChangeText={setFirstName} />
            </View>
            <View style={{flex: 1, marginLeft: 8}}>
              <Input label="LAST NAME" placeholder="Doe" value={lastName} onChangeText={setLastName} />
            </View>
          </View>

          <Input
            label="PHONE NUMBER"
            placeholder="+61 400 000 000"
            leftIcon="phone"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <Input
            label="EMAIL ADDRESS"
            placeholder="name@example.com"
            leftIcon="email"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Input
            label="PASSWORD"
            placeholder="Min 8 chars, add a symbol"
            isPassword
            value={password}
            onChangeText={setPassword}
          />

          <Input
            label="CONFIRM PASSWORD"
            placeholder="••••••••"
            isPassword
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />

          {error ? <Text style={{...Typography.bodySmall, color: Colors.dark.error, marginBottom: 8}}>{error}</Text> : null}

          <TouchableOpacity style={styles.checkRow} onPress={() => setAgreed(!agreed)}>
            <View style={[styles.checkbox, agreed && styles.checked]}>
              {agreed && <Text style={{color: '#FFF', fontSize: 12}}>✓</Text>}
            </View>
            <Text style={styles.termsText}>
              I agree to the <Text style={styles.link}>Terms of Service</Text> and{' '}
              <Text style={styles.link}>Privacy Policy</Text>.
            </Text>
          </TouchableOpacity>

          <Button
            title="Create Account"
            onPress={handleRegister}
            loading={loading}
            disabled={!agreed}
            style={{marginTop: 16}}
          />

          <View style={styles.loginRow}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.loginLink}>Log In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: 24},
  heading: {...Typography.headlineLarge, color: Colors.dark.text, marginBottom: 4},
  subtitle: {...Typography.bodyMedium, color: Colors.dark.textSecondary, marginBottom: 24},
  row: {flexDirection: 'row'},
  checkRow: {flexDirection: 'row', alignItems: 'flex-start', marginTop: 8},
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.dark.border,
    marginRight: 10,
    marginTop: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checked: {backgroundColor: Colors.dark.primary, borderColor: Colors.dark.primary},
  termsText: {...Typography.bodySmall, color: Colors.dark.textSecondary, flex: 1},
  link: {color: Colors.dark.primary},
  loginRow: {flexDirection: 'row', justifyContent: 'center', marginTop: 24, marginBottom: 32},
  loginText: {...Typography.bodyMedium, color: Colors.dark.textSecondary},
  loginLink: {...Typography.labelMedium, color: Colors.dark.primary},
});
