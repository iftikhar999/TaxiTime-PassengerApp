/**
 * Firebase Cloud Messaging (FCM) setup for the passenger app.
 * Mirrors the driver-app implementation; the backend is shared.
 */
import { Platform, PermissionsAndroid } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/api';

const FCM_TOKEN_KEY = '@passenger_fcm_token';

const requestAndroidPushPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android' || Platform.Version < 33) return true;
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch (err) {
    console.warn('[FCM] POST_NOTIFICATIONS request failed:', err);
    return false;
  }
};

const requestUserPermission = async (): Promise<boolean> => {
  const androidOk = await requestAndroidPushPermission();
  if (!androidOk) return false;
  const authStatus = await messaging().requestPermission();
  return (
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL
  );
};

const registerTokenWithBackend = async (token: string, authToken: string | null) => {
  if (!authToken) return;
  try {
    await axios.post(
      `${API_CONFIG.BASE_URL}/api/notifications/register-device`,
      { fcmToken: token, platform: Platform.OS },
      { headers: { Authorization: `Bearer ${authToken}` } },
    );
    console.log('[FCM] Token registered with backend');
  } catch (err: any) {
    console.warn('[FCM] Backend token-registration failed:', err?.message);
  }
};

export const initPushNotifications = async (authToken: string | null): Promise<string | null> => {
  try {
    const ok = await requestUserPermission();
    if (!ok) return null;

    const token = await messaging().getToken();
    if (!token) return null;

    const cached = await AsyncStorage.getItem(FCM_TOKEN_KEY);
    if (cached !== token) {
      await AsyncStorage.setItem(FCM_TOKEN_KEY, token);
      await registerTokenWithBackend(token, authToken);
    } else if (authToken) {
      await registerTokenWithBackend(token, authToken);
    }

    messaging().onTokenRefresh(async (newToken) => {
      await AsyncStorage.setItem(FCM_TOKEN_KEY, newToken);
      await registerTokenWithBackend(newToken, authToken);
    });

    return token;
  } catch (err: any) {
    console.warn('[FCM] init failed:', err?.message);
    return null;
  }
};

export const setupForegroundHandlers = (onMessage?: (m: any) => void) => {
  return messaging().onMessage(async (remoteMessage) => {
    console.log('[FCM] Foreground message:', remoteMessage?.notification?.title);
    if (onMessage) onMessage(remoteMessage);
  });
};

export const getInitialNotification = async () => {
  return messaging().getInitialNotification();
};

export const onNotificationOpenedApp = (handler: (msg: any) => void) => {
  return messaging().onNotificationOpenedApp(handler);
};

export const registerBackgroundHandler = () => {
  messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    console.log('[FCM] Background message:', remoteMessage?.notification?.title);
  });
};
