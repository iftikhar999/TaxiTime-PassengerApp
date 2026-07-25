import React, {useEffect} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Typography} from '../../theme';
import {useAuthStore} from '../../store/authStore';

export const SplashScreen = ({navigation}: any) => {
  const storeLogin = useAuthStore(s => s.login);
  const setLoading = useAuthStore(s => s.setLoading);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem('auth_token');
        const userStr = await AsyncStorage.getItem('user_profile');

        if (token && userStr) {
          const user = JSON.parse(userStr);
          console.log('[SplashScreen] Found stored token, auto-login as', user.firstName);
          storeLogin(user, token);
          return; // RootNavigator will switch to MainStack
        }
      } catch (e) {
        console.log('[SplashScreen] Auth check failed:', e);
      }

      // No valid token — go to Welcome after brief splash
      setLoading(false);
      setTimeout(() => {
        console.log('[SplashScreen] No token, navigating to Welcome');
        navigation.replace('Welcome');
      }, 1500);
    };

    checkAuth();
  }, []);

  return (
    <LinearGradient colors={['#0F172A', '#1E3A5F', '#0F172A']} style={styles.container}>
      <View style={styles.logoContainer}>
        <View style={styles.iconCircle}>
          <Icon name="local-taxi" size={48} color="#3B82F6" />
        </View>
        <Text style={styles.brand}>A&B TAXI</Text>
        <Text style={styles.tagline}>Your ride, your way</Text>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  logoContainer: {alignItems: 'center'},
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  brand: {
    ...Typography.displayMedium,
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  tagline: {
    ...Typography.bodyLarge,
    color: '#94A3B8',
    marginTop: 8,
  },
});
