/**
 * Location Service
 * Handles geolocation, permissions, and location tracking
 */

import { Platform, PermissionsAndroid, Alert } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CACHE_CONFIG } from '../config/api';

class LocationService {
  constructor() {
    this.watchId = null;
    this.currentLocation = null;
    this.locationListeners = new Set();
    this.isTracking = false;
    
    // Configure geolocation
    Geolocation.setRNConfiguration({
      skipPermissionRequests: false,
      authorizationLevel: 'whenInUse',
      enableBackgroundLocationUpdates: false,
      locationProvider: 'auto',
    });
  }

  /**
   * Request location permissions
   * @returns {Promise<boolean>}
   */
  async requestPermissions() {
    try {
      if (Platform.OS === 'ios') {
        // iOS permissions are handled through Info.plist
        // Try to get location to trigger permission prompt
        const hasPermission = await new Promise((resolve) => {
          Geolocation.requestAuthorization(
            () => resolve(true),
            () => resolve(false),
          );
        });
        
        return hasPermission;
      }

      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'A&B Taxi needs access to your location to show nearby drivers and estimate fares.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );

        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          return true;
        }

        if (granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
          Alert.alert(
            'Location Permission Required',
            'Please enable location permission in your device settings to use this feature.',
            [{ text: 'OK' }],
          );
        }

        return false;
      }

      return false;
    } catch (error) {
      console.error('Error requesting location permissions:', error);
      return false;
    }
  }

  /**
   * Check if location permissions are granted
   * @returns {Promise<boolean>}
   */
  async checkPermissions() {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        return granted;
      }

      // For iOS, try to get current position to check permission
      return new Promise((resolve) => {
        Geolocation.getCurrentPosition(
          () => resolve(true),
          () => resolve(false),
          { timeout: 5000 },
        );
      });
    } catch (error) {
      console.error('Error checking location permissions:', error);
      return false;
    }
  }

  /**
   * Get current location
   * @param {Object} options - Geolocation options
   * @returns {Promise<Object>}
   */
  async getCurrentLocation(options = {}) {
    const hasPermission = await this.checkPermissions();
    if (!hasPermission) {
      const granted = await this.requestPermissions();
      if (!granted) {
        throw new Error('Location permission denied');
      }
    }

    return new Promise((resolve, reject) => {
      const defaultOptions = {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000,
        ...options,
      };

      Geolocation.getCurrentPosition(
        (position) => {
          const location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude,
            heading: position.coords.heading,
            speed: position.coords.speed,
            timestamp: position.timestamp,
          };

          this.currentLocation = location;
          this.cacheLocation(location);
          resolve(location);
        },
        (error) => {
          console.error('Error getting current location:', error);
          
          // Try to return cached location if available
          if (this.currentLocation) {
            console.log('Returning cached location due to error');
            resolve(this.currentLocation);
          } else {
            reject(this.getLocationError(error));
          }
        },
        defaultOptions,
      );
    });
  }

  /**
   * Start watching location changes
   * @param {Function} callback - Called on location updates
   * @param {Object} options - Geolocation options
   * @returns {Function} Stop function
   */
  async startTracking(callback, options = {}) {
    if (this.isTracking) {
      console.log('Location tracking already active');
      return () => this.stopTracking();
    }

    const hasPermission = await this.checkPermissions();
    if (!hasPermission) {
      const granted = await this.requestPermissions();
      if (!granted) {
        throw new Error('Location permission denied');
      }
    }

    const defaultOptions = {
      enableHighAccuracy: true,
      distanceFilter: 10, // Update every 10 meters
      interval: 5000, // Android only
      fastestInterval: 2000, // Android only
      ...options,
    };

    this.isTracking = true;
    this.locationListeners.add(callback);

    this.watchId = Geolocation.watchPosition(
      (position) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          altitude: position.coords.altitude,
          heading: position.coords.heading,
          speed: position.coords.speed,
          timestamp: position.timestamp,
        };

        this.currentLocation = location;
        this.cacheLocation(location);
        this.notifyLocationListeners(location);
      },
      (error) => {
        console.error('Error watching location:', error);
        const errorMessage = this.getLocationError(error);
        this.notifyLocationListeners(null, errorMessage);
      },
      defaultOptions,
    );

    return () => this.stopTracking();
  }

  /**
   * Stop watching location changes
   */
  stopTracking() {
    if (this.watchId !== null) {
      Geolocation.clearWatch(this.watchId);
      this.watchId = null;
      this.isTracking = false;
      this.locationListeners.clear();
      console.log('Stopped location tracking');
    }
  }

  /**
   * Subscribe to location updates
   * @param {Function} callback - Called on location updates
   * @returns {Function} Unsubscribe function
   */
  subscribe(callback) {
    this.locationListeners.add(callback);

    // Return unsubscribe function
    return () => {
      this.locationListeners.delete(callback);
    };
  }

  /**
   * Notify all location listeners
   * @param {Object|null} location - Location data or null on error
   * @param {Error|null} error - Error if location update failed
   */
  notifyLocationListeners(location, error = null) {
    for (const callback of this.locationListeners) {
      try {
        callback(location, error);
      } catch (err) {
        console.error('Error in location listener:', err);
      }
    }
  }

  /**
   * Get user-friendly location error message
   * @param {Object} error - Geolocation error
   * @returns {Error}
   */
  getLocationError(error) {
    switch (error.code) {
      case 1: // PERMISSION_DENIED
        return new Error('Location permission denied. Please enable location services.');
      case 2: // POSITION_UNAVAILABLE
        return new Error('Location unavailable. Please check your GPS settings.');
      case 3: // TIMEOUT
        return new Error('Location request timed out. Please try again.');
      default:
        return new Error('Unable to get your location. Please try again.');
    }
  }

  /**
   * Calculate distance between two coordinates (Haversine formula)
   * @param {Object} coord1 - { latitude, longitude }
   * @param {Object} coord2 - { latitude, longitude }
   * @returns {number} Distance in kilometers
   */
  calculateDistance(coord1, coord2) {
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(coord2.latitude - coord1.latitude);
    const dLon = this.toRad(coord2.longitude - coord1.longitude);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRad(coord1.latitude)) * Math.cos(this.toRad(coord2.latitude)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return distance;
  }

  /**
   * Convert degrees to radians
   * @param {number} degrees
   * @returns {number}
   */
  toRad(degrees) {
    return degrees * (Math.PI / 180);
  }

  /**
   * Get cached location from AsyncStorage
   * @returns {Promise<Object|null>}
   */
  async getCachedLocation() {
    try {
      const cached = await AsyncStorage.getItem(CACHE_CONFIG.KEYS.LAST_LOCATION);
      if (cached) {
        const location = JSON.parse(cached);
        // Check if location is less than 1 hour old
        const age = Date.now() - location.timestamp;
        if (age < 3600000) { // 1 hour
          return location;
        }
      }
      return null;
    } catch (error) {
      console.error('Error reading cached location:', error);
      return null;
    }
  }

  /**
   * Cache location to AsyncStorage
   * @param {Object} location
   */
  async cacheLocation(location) {
    try {
      await AsyncStorage.setItem(
        CACHE_CONFIG.KEYS.LAST_LOCATION,
        JSON.stringify({
          ...location,
          timestamp: Date.now(),
        }),
      );
    } catch (error) {
      console.error('Error caching location:', error);
    }
  }

  /**
   * Get current location or cached if unavailable
   * @returns {Promise<Object>}
   */
  async getLocationWithFallback() {
    try {
      return await this.getCurrentLocation();
    } catch (error) {
      console.log('Falling back to cached location');
      const cached = await this.getCachedLocation();
      if (cached) {
        return cached;
      }
      throw error;
    }
  }

  /**
   * Clear cached location
   */
  async clearCache() {
    try {
      await AsyncStorage.removeItem(CACHE_CONFIG.KEYS.LAST_LOCATION);
      this.currentLocation = null;
    } catch (error) {
      console.error('Error clearing location cache:', error);
    }
  }

  /**
   * Get current location snapshot
   * @returns {Object|null}
   */
  getSnapshot() {
    return this.currentLocation;
  }

  /**
   * Check if tracking is active
   * @returns {boolean}
   */
  isTrackingActive() {
    return this.isTracking;
  }
}

// Export singleton instance
const locationService = new LocationService();

export default locationService;

// Export class for testing
export { LocationService };
