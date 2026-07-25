/**
 * API Client
 * Centralized HTTP client with interceptors, error handling, and token management
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  API_CONFIG,
  TIMEOUT_CONFIG,
  RETRY_CONFIG,
  CACHE_CONFIG,
  ERROR_CODES,
} from '../config/api';

// Create axios instance
const apiClient = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: TIMEOUT_CONFIG.DEFAULT,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor - Add auth token to requests
apiClient.interceptors.request.use(
  async (config) => {
    try {
      // Get token from AsyncStorage
      const token = await AsyncStorage.getItem(CACHE_CONFIG.AUTH_TOKEN);

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Log request in development
      if (__DEV__) {
        console.log('📤 API Request:', {
          method: config.method?.toUpperCase(),
          baseURL: config.baseURL,
          url: config.url,
          data: config.data,
        });
      }

      return config;
    } catch (error) {
      console.error('Request interceptor error:', error);
      return Promise.reject(error);
    }
  },
  (error) => {
    console.error('Request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor - Handle responses and errors
apiClient.interceptors.response.use(
  (response) => {
    // Log response in development
    if (__DEV__) {
      console.log('📥 API Response:', {
        url: response.config.url,
        status: response.status,
        data: response.data,
      });
    }

    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Log error in development. Callers who poll (SearchingDriverScreen /
    // DriverAssignedScreen) pass `config.silent = true` so expected 404s or
    // transient 5xx don't spam RN's LogBox — which surfaces every console.error
    // as a red/yellow banner toast on top of the UI.
    const isSilent = originalRequest?.silent === true;
    if (__DEV__ && !isSilent) {
      console.error('❌ API Error:', {
        url: error.config?.url,
        status: error.response?.status,
        message: error.message,
        data: error.response?.data,
      });
    }

    // Handle 401 Unauthorized - Token expired (skip for auth endpoints)
    const isAuthEndpoint = originalRequest?.url?.includes('/api/auth/');
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      try {
        // Try to refresh token
        const refreshToken = await AsyncStorage.getItem(CACHE_CONFIG.REFRESH_TOKEN);

        if (refreshToken) {
          const response = await axios.post(
            `${API_CONFIG.BASE_URL}/api/auth/refresh`,
            { refreshToken }
          );

          const { token: newToken, refreshToken: newRefreshToken } = response.data;

          // Save new tokens
          await AsyncStorage.setItem(CACHE_CONFIG.AUTH_TOKEN, newToken);
          await AsyncStorage.setItem(CACHE_CONFIG.REFRESH_TOKEN, newRefreshToken);

          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed - clear tokens and redirect to login
        await AsyncStorage.multiRemove([
          CACHE_CONFIG.AUTH_TOKEN,
          CACHE_CONFIG.REFRESH_TOKEN,
          CACHE_CONFIG.USER_PROFILE,
        ]);

        // Emit event for logout
        if (global.eventEmitter) {
          global.eventEmitter.emit('UNAUTHORIZED');
        }

        return Promise.reject(refreshError);
      }
    }

    // Handle network errors
    if (!error.response) {
      return Promise.reject({
        code: ERROR_CODES.NETWORK_ERROR,
        message: 'Network error. Please check your internet connection.',
        originalError: error,
      });
    }

    // Handle specific HTTP status codes
    const statusCode = error.response.status;
    let errorCode = ERROR_CODES.UNKNOWN;
    let errorMessage = error.response.data?.message || 'An error occurred';

    switch (statusCode) {
      case 400:
        errorCode = ERROR_CODES.VALIDATION_ERROR;
        break;
      case 401:
        errorCode = ERROR_CODES.UNAUTHORIZED;
        errorMessage = 'Unauthorized. Please login again.';
        break;
      case 403:
        errorCode = ERROR_CODES.FORBIDDEN;
        errorMessage = 'Access forbidden.';
        break;
      case 404:
        errorCode = ERROR_CODES.NOT_FOUND;
        errorMessage = 'Resource not found.';
        break;
      case 408:
        errorCode = ERROR_CODES.TIMEOUT;
        errorMessage = 'Request timeout.';
        break;
      case 500:
      case 502:
      case 503:
      case 504:
        errorCode = ERROR_CODES.SERVER_ERROR;
        errorMessage = 'Server error. Please try again later.';
        break;
      default:
        errorCode = ERROR_CODES.UNKNOWN;
    }

    // Implement retry logic for specific status codes
    if (
      RETRY_CONFIG.RETRY_STATUS_CODES.includes(statusCode) &&
      (!originalRequest._retryCount || originalRequest._retryCount < RETRY_CONFIG.MAX_RETRIES)
    ) {
      originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;

      // Wait before retrying
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_CONFIG.RETRY_DELAY * originalRequest._retryCount)
      );

      console.log(
        `🔄 Retrying request (${originalRequest._retryCount}/${RETRY_CONFIG.MAX_RETRIES}):`,
        originalRequest.url
      );

      return apiClient(originalRequest);
    }

    return Promise.reject({
      code: errorCode,
      message: errorMessage,
      status: statusCode,
      data: error.response.data,
      originalError: error,
    });
  }
);

// Helper methods
export const apiHelpers = {
  /**
   * Set authentication token
   */
  setAuthToken: async (token) => {
    try {
      await AsyncStorage.setItem(CACHE_CONFIG.AUTH_TOKEN, token);
    } catch (error) {
      console.error('Error setting auth token:', error);
    }
  },

  /**
   * Get authentication token
   */
  getAuthToken: async () => {
    try {
      return await AsyncStorage.getItem(CACHE_CONFIG.AUTH_TOKEN);
    } catch (error) {
      console.error('Error getting auth token:', error);
      return null;
    }
  },

  /**
   * Clear authentication tokens
   */
  clearAuthTokens: async () => {
    try {
      await AsyncStorage.multiRemove([
        CACHE_CONFIG.AUTH_TOKEN,
        CACHE_CONFIG.REFRESH_TOKEN,
      ]);
    } catch (error) {
      console.error('Error clearing auth tokens:', error);
    }
  },

  /**
   * Create form data for file uploads
   */
  createFormData: (data) => {
    const formData = new FormData();
    Object.keys(data).forEach((key) => {
      formData.append(key, data[key]);
    });
    return formData;
  },

  /**
   * Upload file with progress
   */
  uploadFile: (url, file, onProgress) => {
    const formData = new FormData();
    formData.append('file', file);

    return apiClient.post(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: TIMEOUT_CONFIG.UPLOAD,
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(percentCompleted);
        }
      },
    });
  },
};

// Standalone export for getAuthToken (used by socketService)
export const getAuthToken = async () => {
  try {
    return await AsyncStorage.getItem('auth_token');
  } catch (error) {
    return null;
  }
};

export default apiClient;
