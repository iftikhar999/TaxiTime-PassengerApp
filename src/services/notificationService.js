/**
 * Notification Service
 * Handles push notifications, local notifications, and notification preferences
 */

import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from './apiClient';
import { API_ENDPOINTS, CACHE_CONFIG } from '../config/api';

class NotificationService {
  constructor() {
    this.fcmToken = null;
    this.notificationListeners = new Set();
  }

  /**
   * Initialize notification service
   * @returns {Promise<boolean>}
   */
  async initialize() {
    try {
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        console.log('Notification permission denied');
        return false;
      }

      // Get cached FCM token
      this.fcmToken = await AsyncStorage.getItem(CACHE_CONFIG.KEYS.FCM_TOKEN);
      
      return true;
    } catch (error) {
      console.error('Error initializing notifications:', error);
      return false;
    }
  }

  /**
   * Request notification permissions
   * @returns {Promise<boolean>}
   */
  async requestPermissions() {
    try {
      if (Platform.OS === 'android') {
        if (Platform.Version >= 33) {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          );
          return granted === PermissionsAndroid.RESULTS.GRANTED;
        }
        return true; // Android < 13 doesn't need explicit permission
      }

      // iOS - would use @react-native-firebase/messaging or similar
      // For now, return true as placeholder
      return true;
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  /**
   * Register device token with backend
   * @param {string} token - FCM/APNS token
   * @returns {Promise<boolean>}
   */
  async registerToken(token) {
    try {
      await apiClient.post(API_ENDPOINTS.NOTIFICATIONS.REGISTER, {
        token,
        platform: Platform.OS,
        deviceInfo: {
          os: Platform.OS,
          osVersion: Platform.Version,
        },
      });

      this.fcmToken = token;
      await AsyncStorage.setItem(CACHE_CONFIG.KEYS.FCM_TOKEN, token);
      
      return true;
    } catch (error) {
      console.error('Error registering notification token:', error);
      return false;
    }
  }

  /**
   * Unregister device token
   * @returns {Promise<boolean>}
   */
  async unregisterToken() {
    try {
      if (!this.fcmToken) return true;

      await apiClient.post(API_ENDPOINTS.NOTIFICATIONS.UNREGISTER, {
        token: this.fcmToken,
      });

      this.fcmToken = null;
      await AsyncStorage.removeItem(CACHE_CONFIG.KEYS.FCM_TOKEN);
      
      return true;
    } catch (error) {
      console.error('Error unregistering notification token:', error);
      return false;
    }
  }

  /**
   * Get notification preferences
   * @returns {Promise<Object>}
   */
  async getPreferences() {
    try {
      const response = await apiClient.get(API_ENDPOINTS.NOTIFICATIONS.PREFERENCES);
      
      return {
        success: true,
        preferences: response.data.preferences || response.data.data || {},
      };
    } catch (error) {
      console.error('Error fetching notification preferences:', error);
      return {
        success: false,
        preferences: {},
        error: error.message,
      };
    }
  }

  /**
   * Update notification preferences
   * @param {Object} preferences - Notification preferences
   * @returns {Promise<Object>}
   */
  async updatePreferences(preferences) {
    try {
      const response = await apiClient.put(API_ENDPOINTS.NOTIFICATIONS.PREFERENCES, preferences);
      
      return {
        success: true,
        preferences: response.data.preferences || response.data.data,
        message: response.data.message || 'Preferences updated successfully',
      };
    } catch (error) {
      console.error('Error updating notification preferences:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to update preferences',
      };
    }
  }

  /**
   * Get notification history
   * @param {number} page - Page number
   * @param {number} limit - Items per page
   * @returns {Promise<Object>}
   */
  async getHistory(page = 1, limit = 20) {
    try {
      const response = await apiClient.get(API_ENDPOINTS.NOTIFICATIONS.HISTORY, {
        params: { page, limit },
      });
      
      return {
        success: true,
        notifications: response.data.notifications || response.data.data || [],
        pagination: {
          page: response.data.page || page,
          limit: response.data.limit || limit,
          total: response.data.total || 0,
          totalPages: response.data.totalPages || 1,
        },
      };
    } catch (error) {
      console.error('Error fetching notification history:', error);
      return {
        success: false,
        notifications: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        error: error.message,
      };
    }
  }

  /**
   * Mark notification as read
   * @param {string} notificationId - Notification ID
   * @returns {Promise<boolean>}
   */
  async markAsRead(notificationId) {
    try {
      await apiClient.put(`${API_ENDPOINTS.NOTIFICATIONS.BASE}/${notificationId}/read`);
      return true;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      return false;
    }
  }

  /**
   * Mark all notifications as read
   * @returns {Promise<boolean>}
   */
  async markAllAsRead() {
    try {
      await apiClient.put(`${API_ENDPOINTS.NOTIFICATIONS.BASE}/read-all`);
      return true;
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      return false;
    }
  }

  /**
   * Delete notification
   * @param {string} notificationId - Notification ID
   * @returns {Promise<boolean>}
   */
  async deleteNotification(notificationId) {
    try {
      await apiClient.delete(`${API_ENDPOINTS.NOTIFICATIONS.BASE}/${notificationId}`);
      return true;
    } catch (error) {
      console.error('Error deleting notification:', error);
      return false;
    }
  }

  /**
   * Get unread notification count
   * @returns {Promise<number>}
   */
  async getUnreadCount() {
    try {
      const response = await apiClient.get(`${API_ENDPOINTS.NOTIFICATIONS.BASE}/unread-count`);
      return response.data.count || 0;
    } catch (error) {
      console.error('Error fetching unread count:', error);
      return 0;
    }
  }

  /**
   * Subscribe to notification updates
   * @param {Function} callback - Callback function
   * @returns {Function} Unsubscribe function
   */
  subscribe(callback) {
    this.notificationListeners.add(callback);
    
    return () => {
      this.notificationListeners.delete(callback);
    };
  }

  /**
   * Handle incoming notification
   * @param {Object} notification - Notification data
   */
  handleNotification(notification) {
    // Notify all listeners
    for (const callback of this.notificationListeners) {
      try {
        callback(notification);
      } catch (error) {
        console.error('Error in notification listener:', error);
      }
    }
  }

  /**
   * Show local notification
   * @param {Object} notification - { title, body, data }
   */
  showLocalNotification(notification) {
    // Placeholder for local notification display
    // Would use react-native-push-notification or similar
    console.log('Local notification:', notification);
  }

  /**
   * Send test notification
   * @returns {Promise<Object>}
   */
  async sendTestNotification() {
    try {
      const response = await apiClient.post(`${API_ENDPOINTS.NOTIFICATIONS.BASE}/test`);
      
      return {
        success: true,
        message: response.data.message || 'Test notification sent',
      };
    } catch (error) {
      console.error('Error sending test notification:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

// Export singleton instance
const notificationService = new NotificationService();

export default notificationService;

// Export class for testing
export { NotificationService };
