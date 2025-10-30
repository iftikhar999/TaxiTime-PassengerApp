/**
 * API Configuration
 * Centralized configuration for all backend API endpoints
 */

// Environment-specific base URLs
const API_ENVIRONMENTS = {
  development: {
    BASE_URL: 'http://127.0.0.1:3000',
    SOCKET_URL: 'http://127.0.0.1:3000',
    GOOGLE_MAPS_KEY: 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA',
  },
  staging: {
    BASE_URL: 'https://staging-api.abtaxi.com',
    SOCKET_URL: 'https://staging-api.abtaxi.com',
    GOOGLE_MAPS_KEY: 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA',
  },
  production: {
    BASE_URL: 'https://api.abtaxi.com',
    SOCKET_URL: 'https://api.abtaxi.com',
    GOOGLE_MAPS_KEY: 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA',
  },
};

// Current environment (you can change this based on build config)
const CURRENT_ENV = __DEV__ ? 'development' : 'production';

// Export current configuration
export const API_CONFIG = API_ENVIRONMENTS[CURRENT_ENV];

// API Endpoints
export const API_ENDPOINTS = {
  // Authentication
  AUTH: {
    LOGIN: '/api/auth/login',
    REGISTER: '/api/auth/register',
    LOGOUT: '/api/auth/logout',
    REFRESH_TOKEN: '/api/auth/refresh',
    VERIFY_PHONE: '/api/auth/verify-phone',
    FORGOT_PASSWORD: '/api/auth/forgot-password',
    RESET_PASSWORD: '/api/auth/reset-password',
  },

  // User/Profile
  USERS: {
    PROFILE: '/api/users/profile',
    UPDATE_PROFILE: '/api/users/profile',
    AVATAR: '/api/users/avatar',
    PHONE: '/api/users/phone',
    EMAIL: '/api/users/email',
    PASSWORD: '/api/users/password',
    PREFERENCES: '/api/users/preferences',
    SAVED_LOCATIONS: '/api/users/saved-locations',
  },

  // Legacy alias for backward compatibility
  USER: {
    PROFILE: '/api/users/profile',
    UPDATE_PROFILE: '/api/users/profile',
    UPLOAD_AVATAR: '/api/users/avatar',
    UPDATE_PHONE: '/api/users/phone',
    UPDATE_EMAIL: '/api/users/email',
  },

  // Rides
  RIDES: {
    CREATE: '/api/rides',
    MY_RIDES: '/api/rides/my-rides',
    RIDE_DETAIL: (id) => `/api/rides/${id}`,
    CANCEL: (id) => `/api/rides/${id}/cancel`,
    RATE: (id) => `/api/rides/${id}/rate`,
    HISTORY: '/api/rides/my-rides',
    ACTIVE: '/api/rides/active',
    TRACK: (id) => `/api/rides/${id}/track`,
  },

  // Companies
  COMPANIES: {
    IN_ZONE: '/api/dispatch/zones/detect',
    LIST: '/api/companies',
    DETAIL: (id) => `/api/companies/${id}`,
    AVAILABLE: '/api/companies/available',
  },

  // Pricing
  PRICING: {
    ESTIMATE: '/api/dispatch/zones/calculate-fare',
    CALCULATE: '/api/pricing/calculate',
    MULTI_COMPANY: '/api/pricing/compare',
  },

  // Vehicles
  VEHICLES: {
    AVAILABLE: '/api/vehicles/available',
    TYPES: '/api/vehicles/types',
  },

  // Drivers
  DRIVERS: {
    BASE: '/api/drivers',
    AVAILABLE: '/api/drivers/available',
    NEARBY: '/api/drivers/nearby',
    DETAIL: (id) => `/api/drivers/${id}`,
    LOCATION: (id) => `/api/drivers/${id}/location`,
    CHECK_AVAILABILITY: '/api/drivers/check-availability',
  },

  // Zones
  ZONES: {
    DETECT: '/api/dispatch/zones/detect',
    LIST: '/api/zones',
    DETAIL: (id) => `/api/zones/${id}`,
  },

  // Payments
  PAYMENTS: {
    METHODS: '/api/payments/methods',
    ADD_CARD: '/api/payments/add-card',
    REMOVE_CARD: (id) => `/api/payments/cards/${id}`,
    WALLET: {
      BALANCE: '/api/payments/wallet/balance',
      TRANSACTIONS: '/api/payments/wallet/transactions',
      ADD: '/api/payments/wallet/topup',
      WITHDRAW: '/api/payments/wallet/withdraw',
    },
    PROCESS: '/api/payments/charge',
    HISTORY: '/api/payments/history',
    PROMO: '/api/payments/promo',
    REFUND: '/api/payments/refund',
  },

  // Notifications
  NOTIFICATIONS: {
    BASE: '/api/notifications',
    LIST: '/api/notifications',
    HISTORY: '/api/notifications/history',
    READ: (id) => `/api/notifications/${id}/read`,
    MARK_ALL_READ: '/api/notifications/read-all',
    PREFERENCES: '/api/notifications/preferences',
    REGISTER: '/api/notifications/register-token',
    UNREGISTER: '/api/notifications/unregister-token',
  },

  // Location
  LOCATION: {
    SEARCH: '/api/location/search',
    GEOCODE: '/api/location/geocode',
    REVERSE_GEOCODE: '/api/location/reverse-geocode',
    AUTOCOMPLETE: '/api/location/autocomplete',
  },

  // Google Maps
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

// Socket.IO events
export const SOCKET_EVENTS = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  ERROR: 'error',
  
  // Authentication
  AUTHENTICATE: 'authenticate',
  
  // Ride events
  RIDE_REQUESTED: 'ride:requested',
  RIDE_ACCEPTED: 'ride:accepted',
  RIDE_STARTED: 'ride:started',
  RIDE_ARRIVED: 'ride:arrived',
  RIDE_COMPLETED: 'ride:completed',
  RIDE_CANCELLED: 'ride:cancelled',
  
  // Location events
  DRIVER_LOCATION_UPDATE: 'driver:location:update',
  LOCATION_UPDATE: 'location:update',
  
  // Status events
  RIDE_STATUS_UPDATE: 'ride:status:update',
  DRIVER_STATUS_UPDATE: 'driver:status:update',
  
  // Notification events
  NOTIFICATION: 'notification',
  
  // Messaging
  MESSAGE_RECEIVED: 'message:received',
  MESSAGE_SENT: 'message:sent',
};

// Request timeout configurations
export const TIMEOUT_CONFIG = {
  DEFAULT: 30000, // 30 seconds
  UPLOAD: 120000, // 2 minutes for file uploads
  LONG_POLLING: 300000, // 5 minutes for long polling
};

// Retry configurations
export const RETRY_CONFIG = {
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000, // 1 second
  RETRY_STATUS_CODES: [408, 429, 500, 502, 503, 504],
};

// Cache configurations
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
  RECENT_LOCATIONS: 'recent_locations',
  PAYMENT_METHODS: 'payment_methods',
  APP_SETTINGS: 'app_settings',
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
  UNKNOWN: 'UNKNOWN',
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
