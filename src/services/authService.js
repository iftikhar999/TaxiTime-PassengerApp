/**
 * Authentication Service
 * Handles user authentication, registration, and session management
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient, { apiHelpers } from './apiClient';
import { API_ENDPOINTS, CACHE_CONFIG } from '../config/api';

/**
 * Login with email/phone and password
 */
export const login = async (credentials) => {
  try {
    const { email, phone, password } = credentials;

    const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, {
      email: email || undefined,
      phone: phone || undefined,
      password,
    });

    const data = response.data;
    const user = data.user;
    const token = data.token;
    const refreshToken = data.refreshToken || '';

    // Save tokens and user data to AsyncStorage
    const pairs = [
      ['auth_token', token],
      ['refresh_token', refreshToken],
      ['user_profile', JSON.stringify(user)],
    ];
    await AsyncStorage.multiSet(pairs);

    console.log('✅ Login successful, tokens saved');
    return { success: true, user, token };
  } catch (error) {
    console.error('Login error:', error);
    const msg = error?.data?.message || error?.message || 'Login failed';
    return {
      success: false,
      message: msg,
      error,
    };
  }
};

/**
 * Register new user
 */
export const register = async (userData) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.REGISTER, userData);

    const data = response.data;
    const user = data.user;
    const token = data.token;
    const refreshToken = data.refreshToken || '';

    await AsyncStorage.multiSet([
      ['auth_token', token],
      ['refresh_token', refreshToken],
      ['user_profile', JSON.stringify(user)],
    ]);

    console.log('✅ Registration successful, tokens saved');
    return { success: true, user, token };
  } catch (error) {
    console.error('Registration error:', error);
    const msg = error?.data?.message || error?.message || 'Registration failed';
    return {
      success: false,
      message: msg,
      error,
    };
  }
};

/**
 * Logout user
 */
export const logout = async () => {
  try {
    // Call logout endpoint (optional - backend can handle token invalidation)
    try {
      await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
    } catch (error) {
      console.warn('Logout API call failed:', error);
      // Continue with local logout even if API call fails
    }

    // Clear all local data
    await AsyncStorage.multiRemove([
      CACHE_CONFIG.AUTH_TOKEN,
      CACHE_CONFIG.REFRESH_TOKEN,
      CACHE_CONFIG.USER_PROFILE,
      CACHE_CONFIG.RECENT_LOCATIONS,
      CACHE_CONFIG.PAYMENT_METHODS,
    ]);

    return { success: true };
  } catch (error) {
    console.error('Logout error:', error);
    return {
      success: false,
      message: error.message || 'Logout failed',
      error,
    };
  }
};

/**
 * Check if user is authenticated
 */
export const isAuthenticated = async () => {
  try {
    const token = await AsyncStorage.getItem(CACHE_CONFIG.AUTH_TOKEN);
    return !!token;
  } catch (error) {
    console.error('Auth check error:', error);
    return false;
  }
};

/**
 * Get current user from local storage
 */
export const getCurrentUser = async () => {
  try {
    const userJson = await AsyncStorage.getItem(CACHE_CONFIG.USER_PROFILE);
    return userJson ? JSON.parse(userJson) : null;
  } catch (error) {
    console.error('Get current user error:', error);
    return null;
  }
};

/**
 * Update cached user data
 */
export const updateCachedUser = async (userData) => {
  try {
    await AsyncStorage.setItem(CACHE_CONFIG.USER_PROFILE, JSON.stringify(userData));
    return { success: true };
  } catch (error) {
    console.error('Update cached user error:', error);
    return { success: false, error };
  }
};

/**
 * Refresh authentication token
 */
export const refreshAuthToken = async () => {
  try {
    const refreshToken = await AsyncStorage.getItem(CACHE_CONFIG.REFRESH_TOKEN);

    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await apiClient.post(API_ENDPOINTS.AUTH.REFRESH_TOKEN, {
      refreshToken,
    });

    const { token: newToken, refreshToken: newRefreshToken } = response.data;

    // Save new tokens
    await AsyncStorage.multiSet([
      [CACHE_CONFIG.AUTH_TOKEN, newToken],
      [CACHE_CONFIG.REFRESH_TOKEN, newRefreshToken],
    ]);

    return { success: true, token: newToken };
  } catch (error) {
    console.error('Refresh token error:', error);
    
    // Clear tokens on refresh failure
    await apiHelpers.clearAuthTokens();
    
    return {
      success: false,
      message: error.message || 'Token refresh failed',
      error,
    };
  }
};

/**
 * Verify phone number with OTP
 */
export const verifyPhone = async (phone, otp) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.VERIFY_PHONE, {
      phone,
      otp,
    });

    return { success: true, data: response.data };
  } catch (error) {
    console.error('Phone verification error:', error);
    return {
      success: false,
      message: error.message || 'Phone verification failed',
      error,
    };
  }
};

/**
 * Request password reset
 */
export const forgotPassword = async (email) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, {
      email,
    });

    return { success: true, data: response.data };
  } catch (error) {
    console.error('Forgot password error:', error);
    return {
      success: false,
      message: error.message || 'Password reset request failed',
      error,
    };
  }
};

/**
 * Reset password with token
 */
export const resetPassword = async (token, newPassword) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
      token,
      newPassword,
    });

    return { success: true, data: response.data };
  } catch (error) {
    console.error('Reset password error:', error);
    return {
      success: false,
      message: error.message || 'Password reset failed',
      error,
    };
  }
};

/**
 * Get auth token
 */
export const getAuthToken = async () => {
  return await apiHelpers.getAuthToken();
};

export default {
  login,
  register,
  logout,
  isAuthenticated,
  getCurrentUser,
  updateCachedUser,
  refreshAuthToken,
  verifyPhone,
  forgotPassword,
  resetPassword,
  getAuthToken,
};
