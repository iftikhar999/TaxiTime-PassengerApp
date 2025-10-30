/**
 * User Profile Service
 * Handles user profile data, preferences, and profile management
 */

import apiClient from './apiClient';
import { API_ENDPOINTS, CACHE_CONFIG } from '../config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Get user profile
 * @param {boolean} forceRefresh - Force fetch from server
 * @returns {Promise<Object>}
 */
export const getUserProfile = async (forceRefresh = false) => {
  try {
    // Try to get cached profile first
    if (!forceRefresh) {
      const cached = await AsyncStorage.getItem(CACHE_CONFIG.KEYS.USER_PROFILE);
      if (cached) {
        const profile = JSON.parse(cached);
        return {
          success: true,
          profile,
          isCached: true,
        };
      }
    }

    const response = await apiClient.get(API_ENDPOINTS.USERS.PROFILE);
    const profile = response.data.user || response.data.data || response.data;

    // Cache the profile
    await AsyncStorage.setItem(CACHE_CONFIG.KEYS.USER_PROFILE, JSON.stringify(profile));

    return {
      success: true,
      profile,
      isCached: false,
    };
  } catch (error) {
    console.error('Error fetching user profile:', error);
    
    // Try to return cached profile on error
    const cached = await AsyncStorage.getItem(CACHE_CONFIG.KEYS.USER_PROFILE);
    if (cached) {
      return {
        success: false,
        profile: JSON.parse(cached),
        isCached: true,
        error: error.message,
      };
    }

    return {
      success: false,
      profile: null,
      error: error.message,
    };
  }
};

/**
 * Update user profile
 * @param {Object} profileData - Profile data to update
 * @returns {Promise<Object>}
 */
export const updateUserProfile = async (profileData) => {
  try {
    const response = await apiClient.put(API_ENDPOINTS.USERS.PROFILE, profileData);
    const profile = response.data.user || response.data.data || response.data;

    // Update cached profile
    await AsyncStorage.setItem(CACHE_CONFIG.KEYS.USER_PROFILE, JSON.stringify(profile));

    return {
      success: true,
      profile,
      message: response.data.message || 'Profile updated successfully',
    };
  } catch (error) {
    console.error('Error updating user profile:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to update profile',
    };
  }
};

/**
 * Upload profile avatar
 * @param {Object} imageFile - Image file object { uri, type, name }
 * @param {Function} onProgress - Progress callback
 * @returns {Promise<Object>}
 */
export const uploadAvatar = async (imageFile, onProgress) => {
  try {
    const formData = new FormData();
    formData.append('avatar', {
      uri: imageFile.uri,
      type: imageFile.type || 'image/jpeg',
      name: imageFile.name || 'avatar.jpg',
    });

    const response = await apiClient.post(API_ENDPOINTS.USERS.AVATAR, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percentCompleted);
        }
      },
    });

    const avatarUrl = response.data.avatarUrl || response.data.data?.avatarUrl;

    // Update cached profile with new avatar
    const cached = await AsyncStorage.getItem(CACHE_CONFIG.KEYS.USER_PROFILE);
    if (cached) {
      const profile = JSON.parse(cached);
      profile.avatar = avatarUrl;
      await AsyncStorage.setItem(CACHE_CONFIG.KEYS.USER_PROFILE, JSON.stringify(profile));
    }

    return {
      success: true,
      avatarUrl,
      message: response.data.message || 'Avatar uploaded successfully',
    };
  } catch (error) {
    console.error('Error uploading avatar:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to upload avatar',
    };
  }
};

/**
 * Delete profile avatar
 * @returns {Promise<Object>}
 */
export const deleteAvatar = async () => {
  try {
    const response = await apiClient.delete(API_ENDPOINTS.USERS.AVATAR);

    // Update cached profile to remove avatar
    const cached = await AsyncStorage.getItem(CACHE_CONFIG.KEYS.USER_PROFILE);
    if (cached) {
      const profile = JSON.parse(cached);
      profile.avatar = null;
      await AsyncStorage.setItem(CACHE_CONFIG.KEYS.USER_PROFILE, JSON.stringify(profile));
    }

    return {
      success: true,
      message: response.data.message || 'Avatar deleted successfully',
    };
  } catch (error) {
    console.error('Error deleting avatar:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to delete avatar',
    };
  }
};

/**
 * Update user preferences
 * @param {Object} preferences - User preferences
 * @returns {Promise<Object>}
 */
export const updatePreferences = async (preferences) => {
  try {
    const response = await apiClient.put(API_ENDPOINTS.USERS.PREFERENCES, preferences);

    return {
      success: true,
      preferences: response.data.preferences || response.data.data,
      message: response.data.message || 'Preferences updated successfully',
    };
  } catch (error) {
    console.error('Error updating preferences:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to update preferences',
    };
  }
};

/**
 * Get user preferences
 * @returns {Promise<Object>}
 */
export const getPreferences = async () => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.USERS.PREFERENCES);

    return {
      success: true,
      preferences: response.data.preferences || response.data.data || {},
    };
  } catch (error) {
    console.error('Error fetching preferences:', error);
    return {
      success: false,
      preferences: {},
      error: error.message,
    };
  }
};

/**
 * Add saved location (home, work, etc.)
 * @param {Object} locationData - { name, address, latitude, longitude, type }
 * @returns {Promise<Object>}
 */
export const addSavedLocation = async (locationData) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.USERS.SAVED_LOCATIONS, locationData);

    return {
      success: true,
      location: response.data.location || response.data.data,
      message: response.data.message || 'Location saved successfully',
    };
  } catch (error) {
    console.error('Error adding saved location:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to save location',
    };
  }
};

/**
 * Get saved locations
 * @returns {Promise<Object>}
 */
export const getSavedLocations = async () => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.USERS.SAVED_LOCATIONS);

    return {
      success: true,
      locations: response.data.locations || response.data.data || [],
    };
  } catch (error) {
    console.error('Error fetching saved locations:', error);
    return {
      success: false,
      locations: [],
      error: error.message,
    };
  }
};

/**
 * Update saved location
 * @param {string} locationId - Location ID
 * @param {Object} locationData - Updated location data
 * @returns {Promise<Object>}
 */
export const updateSavedLocation = async (locationId, locationData) => {
  try {
    const response = await apiClient.put(`${API_ENDPOINTS.USERS.SAVED_LOCATIONS}/${locationId}`, locationData);

    return {
      success: true,
      location: response.data.location || response.data.data,
      message: response.data.message || 'Location updated successfully',
    };
  } catch (error) {
    console.error('Error updating saved location:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to update location',
    };
  }
};

/**
 * Delete saved location
 * @param {string} locationId - Location ID
 * @returns {Promise<Object>}
 */
export const deleteSavedLocation = async (locationId) => {
  try {
    const response = await apiClient.delete(`${API_ENDPOINTS.USERS.SAVED_LOCATIONS}/${locationId}`);

    return {
      success: true,
      message: response.data.message || 'Location deleted successfully',
    };
  } catch (error) {
    console.error('Error deleting saved location:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to delete location',
    };
  }
};

/**
 * Change password
 * @param {string} currentPassword - Current password
 * @param {string} newPassword - New password
 * @returns {Promise<Object>}
 */
export const changePassword = async (currentPassword, newPassword) => {
  try {
    const response = await apiClient.put(API_ENDPOINTS.USERS.PASSWORD, {
      currentPassword,
      newPassword,
    });

    return {
      success: true,
      message: response.data.message || 'Password changed successfully',
    };
  } catch (error) {
    console.error('Error changing password:', error);
    return {
      success: false,
      error: error.message,
      message: error.message || 'Failed to change password',
    };
  }
};

/**
 * Update phone number
 * @param {string} phoneNumber - New phone number
 * @param {string} otp - OTP for verification
 * @returns {Promise<Object>}
 */
export const updatePhoneNumber = async (phoneNumber, otp) => {
  try {
    const response = await apiClient.put(API_ENDPOINTS.USERS.PHONE, {
      phoneNumber,
      otp,
    });

    // Update cached profile with new phone number
    const cached = await AsyncStorage.getItem(CACHE_CONFIG.KEYS.USER_PROFILE);
    if (cached) {
      const profile = JSON.parse(cached);
      profile.phoneNumber = phoneNumber;
      await AsyncStorage.setItem(CACHE_CONFIG.KEYS.USER_PROFILE, JSON.stringify(profile));
    }

    return {
      success: true,
      message: response.data.message || 'Phone number updated successfully',
    };
  } catch (error) {
    console.error('Error updating phone number:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to update phone number',
    };
  }
};

/**
 * Delete user account
 * @param {string} password - User password for confirmation
 * @param {string} reason - Deletion reason
 * @returns {Promise<Object>}
 */
export const deleteAccount = async (password, reason) => {
  try {
    const response = await apiClient.delete(API_ENDPOINTS.USERS.PROFILE, {
      data: { password, reason },
    });

    // Clear all cached data
    await AsyncStorage.multiRemove([
      CACHE_CONFIG.KEYS.AUTH_TOKEN,
      CACHE_CONFIG.KEYS.REFRESH_TOKEN,
      CACHE_CONFIG.KEYS.USER_PROFILE,
      CACHE_CONFIG.KEYS.LAST_LOCATION,
    ]);

    return {
      success: true,
      message: response.data.message || 'Account deleted successfully',
    };
  } catch (error) {
    console.error('Error deleting account:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to delete account',
    };
  }
};

/**
 * Clear cached profile data
 */
export const clearProfileCache = async () => {
  try {
    await AsyncStorage.removeItem(CACHE_CONFIG.KEYS.USER_PROFILE);
  } catch (error) {
    console.error('Error clearing profile cache:', error);
  }
};

export default {
  getUserProfile,
  updateUserProfile,
  uploadAvatar,
  deleteAvatar,
  updatePreferences,
  getPreferences,
  addSavedLocation,
  getSavedLocations,
  updateSavedLocation,
  deleteSavedLocation,
  changePassword,
  updatePhoneNumber,
  deleteAccount,
  clearProfileCache,
};
