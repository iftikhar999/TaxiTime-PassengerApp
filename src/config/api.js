/**
 * API Configuration
 * Centralized configuration for all backend API endpoints
 */
import Config from 'react-native-config';

// DEV: 10.0.2.2 = Android emulator loopback to host machine
// PROD: AWS Lightsail Sydney (EC2 public DNS -> 54.252.241.150)
// Cleartext is permitted for this host via android/app/src/main/res/xml/network_security_config.xml
// NOTE: left as prod temporarily so debug builds can smoke-test without
// needing the local backend on :3010 (our laptop's :3000 is squatted by an
// unrelated auth-server). Flip back to 'http://10.0.2.2:3010' when you want
// a real local dev loop.
const LIVE_BASE_URL = 'http://54.252.241.150';

const normalizeUrl = (value) =>
  typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';

// `.env` source of truth. Example values:
// - Live:  http://54.252.241.150
// - Android emulator localhost backend: http://10.0.2.2:3010
// - iOS simulator localhost backend:    http://localhost:3010
// - Physical device localhost backend:  http://<your-lan-ip>:3010
const ENV_BASE_URL = normalizeUrl(Config.API_BASE_URL);

const DEV_BASE_URL = ENV_BASE_URL || LIVE_BASE_URL;
// PROD: AWS Lightsail origin over HTTP (port 80 → nginx → backend on :3000).
// Cleartext for 54.252.241.150 is whitelisted in
// android/app/src/main/res/xml/network_security_config.xml.
const PROD_BASE_URL = ENV_BASE_URL || LIVE_BASE_URL;
const BASE_URL = __DEV__ ? DEV_BASE_URL : PROD_BASE_URL;

if (__DEV__) {
  console.log('[API_CONFIG] baseURL =', BASE_URL, '| API_BASE_URL =', ENV_BASE_URL || '(unset)');
  if (/(^|:)3000$/.test(ENV_BASE_URL)) {
    console.warn('[API_CONFIG] API_BASE_URL is set to :3000. This workspace backend currently serves taxi APIs on :3010.');
  }
}

export const API_CONFIG = {
  BASE_URL,
  SOCKET_URL: BASE_URL,
  GOOGLE_MAPS_KEY: 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA',
};

// API Endpoints
export const API_ENDPOINTS = {
  // Authentication
  AUTH: {
    LOGIN: '/api/auth/login',
    REGISTER: '/api/auth/register',
    LOGOUT: '/api/auth/logout',
    ME: '/api/auth/me',
    REFRESH_TOKEN: '/api/auth/refresh',
    VERIFY_PHONE: '/api/auth/verify-phone',
    FORGOT_PASSWORD: '/api/auth/forgot-password',
    RESET_PASSWORD: '/api/auth/reset-password',
  },

  // User/Profile
  USERS: {
    PROFILE: '/api/auth/me',
    UPDATE_PROFILE: '/api/auth/profile',
    AVATAR: '/api/users/avatar',
    PREFERENCES: '/api/users/preferences',
  },

  // Passenger Rides (maps to jobs table via /api/passenger)
  RIDES: {
    CREATE: '/api/passenger/rides',
    ACTIVE: '/api/passenger/rides/active',
    HISTORY: '/api/passenger/rides/history',
    DETAIL: (id) => `/api/passenger/rides/${id}`,
    CANCEL: (id) => `/api/passenger/rides/${id}/cancel`,
    TRACK: (id) => `/api/passenger/rides/${id}/track`,
    ESTIMATE: '/api/passenger/estimate',
  },

  // Public endpoints (no auth required)
  PUBLIC: {
    ESTIMATE: '/api/public/dispatch/estimate',
    CREATE_JOB: '/api/public/dispatch/jobs',
    JOB_STATUS: (id) => `/api/public/jobs/${id}/status`,
  },

  // Companies & Pricing
  COMPANIES: {
    IN_ZONE: '/api/dispatch/zones/detect',
    LIST: '/api/companies',
    DETAIL: (id) => `/api/companies/${id}`,
  },
  PRICING: {
    ESTIMATE: '/api/dispatch/zones/calculate-fare',
  },

  // Payments
  PAYMENTS: {
    CREATE_INTENT: '/api/payments/create-intent',
    RECORD: '/api/payments/record',
    METHODS: '/api/payments/methods',
    HISTORY: '/api/payments/history',
  },

  // Ratings
  RATINGS: {
    CREATE: '/api/ratings',
    USER: (userId) => `/api/ratings/user/${userId}`,
    MY: '/api/ratings/my',
  },

  // Promo Codes
  PROMO: {
    VALIDATE: '/api/promo-codes/validate',
    APPLY: '/api/promo-codes/apply',
  },

  // Notifications
  NOTIFICATIONS: {
    LIST: '/api/notifications',
    READ: (id) => `/api/notifications/${id}/read`,
    READ_ALL: '/api/notifications/read-all',
    DELETE: (id) => `/api/notifications/${id}`,
    REGISTER_DEVICE: '/api/notifications/register-device',
  },

  // Messages
  MESSAGES: {
    SEND: '/api/messages',
    CONVERSATION: (userId) => `/api/messages/conversation/${userId}`,
    JOB_MESSAGES: (jobId) => `/api/messages/job/${jobId}`,
    CONVERSATIONS: '/api/messages/conversations',
    READ: (id) => `/api/messages/${id}/read`,
  },

  // Saved Places
  SAVED_PLACES: {
    LIST: '/api/passenger/saved-places',
    CREATE: '/api/passenger/saved-places',
    DELETE: (id) => `/api/passenger/saved-places/${id}`,
  },

  // Google Maps (external)
  GOOGLE: {
    DIRECTIONS: 'https://maps.googleapis.com/maps/api/directions/json',
    PLACES_AUTOCOMPLETE: 'https://maps.googleapis.com/maps/api/place/autocomplete/json',
    GEOCODE: 'https://maps.googleapis.com/maps/api/geocode/json',
  },
};

// Socket.IO namespaces
export const SOCKET_NAMESPACES = {
  CUSTOMER: '/customer',
  DRIVER: '/driver',
  DISPATCH: '/dispatch',
};

// Socket.IO events — matched to actual backend emissions
export const SOCKET_EVENTS = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  ERROR: 'error',

  // Customer authentication
  AUTHENTICATE: 'authenticate',
  TRACK_JOB: 'trackJob',
  CANCEL_JOB: 'cancelJob',

  // Job lifecycle (emitted by backend to /customer namespace)
  JOB_ACCEPTED: 'job:accepted',
  JOB_DATA_UPDATED: 'job:data:updated',
  JOB_PROGRESS_UPDATED: 'job:progress:updated',
  JOB_COMPLETED: 'job_completed',
  JOB_CANCELLED: 'job:cancelled',

  // Driver location (real-time)
  DRIVER_LOCATION_UPDATE: 'driver:location:update',

  // Meter (fare tracking)
  METER_TELEMETRY: 'meter:telemetry:update',
  METER_STOPPED: 'meter:stopped',

  // Payment
  PAYMENT_VERIFIED: 'payment:verified',

  // ETA
  ETA_UPDATE: 'ride:eta:update',
};

// Timeouts
export const TIMEOUT_CONFIG = {
  DEFAULT: 30000,
  UPLOAD: 120000,
};

// Retry
export const RETRY_CONFIG = {
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000,
  RETRY_STATUS_CODES: [408, 429, 500, 502, 503, 504],
};

// Cache keys
export const CACHE_CONFIG = {
  KEYS: {
    USER_PROFILE: 'user_profile',
    AUTH_TOKEN: 'auth_token',
    REFRESH_TOKEN: 'refresh_token',
    LAST_LOCATION: 'last_location',
    RECENT_LOCATIONS: 'recent_locations',
    PAYMENT_METHODS: 'payment_methods',
    APP_SETTINGS: 'app_settings',
    FCM_TOKEN: 'fcm_token',
  },
  USER_PROFILE: 'user_profile',
  AUTH_TOKEN: 'auth_token',
  REFRESH_TOKEN: 'refresh_token',
};

// Error codes
export const ERROR_CODES = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  SERVER_ERROR: 'SERVER_ERROR',
  TIMEOUT: 'TIMEOUT',
};

export default {
  API_CONFIG,
  API_ENDPOINTS,
  SOCKET_NAMESPACES,
  SOCKET_EVENTS,
  TIMEOUT_CONFIG,
  RETRY_CONFIG,
  CACHE_CONFIG,
  ERROR_CODES,
};
