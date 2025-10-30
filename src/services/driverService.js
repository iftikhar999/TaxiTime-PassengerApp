/**
 * Driver Availability Service
 * Handles driver availability queries, nearby drivers, and real-time driver tracking
 */

import apiClient from './apiClient';
import { API_ENDPOINTS } from '../config/api';

/**
 * Get available drivers in a zone
 * @param {Object} location - { latitude, longitude }
 * @param {string} vehicleType - Vehicle type filter (optional)
 * @param {number} radius - Search radius in kilometers (optional)
 * @returns {Promise<Object>}
 */
export const getAvailableDrivers = async (location, vehicleType = null, radius = 10) => {
  try {
    const params = {
      latitude: location.latitude,
      longitude: location.longitude,
      radius,
    };

    if (vehicleType) {
      params.vehicleType = vehicleType;
    }

    const response = await apiClient.get(API_ENDPOINTS.DRIVERS.AVAILABLE, { params });
    
    return {
      success: true,
      drivers: response.data.drivers || response.data.data || [],
      count: response.data.count || response.data.drivers?.length || 0,
    };
  } catch (error) {
    console.error('Error fetching available drivers:', error);
    return {
      success: false,
      drivers: [],
      count: 0,
      error: error.message,
    };
  }
};

/**
 * Get nearby drivers for map display
 * @param {Object} location - { latitude, longitude }
 * @param {Object} bounds - Map bounds { northeast, southwest }
 * @returns {Promise<Object>}
 */
export const getNearbyDrivers = async (location, bounds = null) => {
  try {
    const params = {
      latitude: location.latitude,
      longitude: location.longitude,
    };

    if (bounds) {
      params.bounds = JSON.stringify(bounds);
    }

    const response = await apiClient.get(API_ENDPOINTS.DRIVERS.NEARBY, { params });
    
    return {
      success: true,
      drivers: response.data.drivers || response.data.data || [],
    };
  } catch (error) {
    console.error('Error fetching nearby drivers:', error);
    return {
      success: false,
      drivers: [],
      error: error.message,
    };
  }
};

/**
 * Get specific driver details
 * @param {string} driverId - Driver ID
 * @returns {Promise<Object>}
 */
export const getDriverDetails = async (driverId) => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.DRIVERS.BASE}/${driverId}`);
    
    return {
      success: true,
      driver: response.data.driver || response.data.data || response.data,
    };
  } catch (error) {
    console.error('Error fetching driver details:', error);
    return {
      success: false,
      driver: null,
      error: error.message,
    };
  }
};

/**
 * Get driver's current location
 * @param {string} driverId - Driver ID
 * @returns {Promise<Object>}
 */
export const getDriverLocation = async (driverId) => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.DRIVERS.BASE}/${driverId}/location`);
    
    return {
      success: true,
      location: response.data.location || response.data.data || {
        latitude: response.data.latitude,
        longitude: response.data.longitude,
        heading: response.data.heading,
        speed: response.data.speed,
      },
    };
  } catch (error) {
    console.error('Error fetching driver location:', error);
    return {
      success: false,
      location: null,
      error: error.message,
    };
  }
};

/**
 * Get driver ratings and reviews
 * @param {string} driverId - Driver ID
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @returns {Promise<Object>}
 */
export const getDriverReviews = async (driverId, page = 1, limit = 10) => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.DRIVERS.BASE}/${driverId}/reviews`, {
      params: { page, limit },
    });
    
    return {
      success: true,
      reviews: response.data.reviews || response.data.data || [],
      averageRating: response.data.averageRating || response.data.rating || 0,
      totalReviews: response.data.totalReviews || response.data.total || 0,
      pagination: {
        page: response.data.page || page,
        limit: response.data.limit || limit,
        total: response.data.total || 0,
        totalPages: response.data.totalPages || 1,
      },
    };
  } catch (error) {
    console.error('Error fetching driver reviews:', error);
    return {
      success: false,
      reviews: [],
      averageRating: 0,
      totalReviews: 0,
      pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      error: error.message,
    };
  }
};

/**
 * Get estimated time of arrival for driver
 * @param {string} driverId - Driver ID
 * @param {Object} destination - { latitude, longitude }
 * @returns {Promise<Object>}
 */
export const getDriverETA = async (driverId, destination) => {
  try {
    const response = await apiClient.post(`${API_ENDPOINTS.DRIVERS.BASE}/${driverId}/eta`, {
      destination: {
        latitude: destination.latitude,
        longitude: destination.longitude,
      },
    });
    
    return {
      success: true,
      eta: response.data.eta || response.data.data?.eta,
      distance: response.data.distance,
      duration: response.data.duration,
    };
  } catch (error) {
    console.error('Error fetching driver ETA:', error);
    return {
      success: false,
      eta: null,
      error: error.message,
    };
  }
};

/**
 * Check driver availability for specific requirements
 * @param {Object} requirements - { vehicleType, passengers, bags, wheelchair, tow }
 * @param {Object} location - { latitude, longitude }
 * @returns {Promise<Object>}
 */
export const checkDriverAvailability = async (requirements, location) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.DRIVERS.CHECK_AVAILABILITY, {
      requirements,
      location: {
        latitude: location.latitude,
        longitude: location.longitude,
      },
    });
    
    return {
      success: true,
      available: response.data.available || false,
      count: response.data.count || 0,
      estimatedWaitTime: response.data.estimatedWaitTime || response.data.eta,
      message: response.data.message,
    };
  } catch (error) {
    console.error('Error checking driver availability:', error);
    return {
      success: false,
      available: false,
      count: 0,
      error: error.message,
    };
  }
};

/**
 * Get driver statistics (for customer transparency)
 * @param {string} driverId - Driver ID
 * @returns {Promise<Object>}
 */
export const getDriverStats = async (driverId) => {
  try {
    const response = await apiClient.get(`${API_ENDPOINTS.DRIVERS.BASE}/${driverId}/stats`);
    
    return {
      success: true,
      stats: response.data.stats || response.data.data || {
        totalRides: response.data.totalRides || 0,
        rating: response.data.rating || 0,
        acceptanceRate: response.data.acceptanceRate || 0,
        cancellationRate: response.data.cancellationRate || 0,
        yearsOfExperience: response.data.yearsOfExperience || 0,
      },
    };
  } catch (error) {
    console.error('Error fetching driver stats:', error);
    return {
      success: false,
      stats: null,
      error: error.message,
    };
  }
};

/**
 * Report driver issue
 * @param {string} driverId - Driver ID
 * @param {string} rideId - Ride ID (optional)
 * @param {string} issue - Issue description
 * @param {string} category - Issue category
 * @returns {Promise<Object>}
 */
export const reportDriverIssue = async (driverId, issue, category, rideId = null) => {
  try {
    const response = await apiClient.post(`${API_ENDPOINTS.DRIVERS.BASE}/${driverId}/report`, {
      issue,
      category,
      rideId,
    });
    
    return {
      success: true,
      message: response.data.message || 'Issue reported successfully',
    };
  } catch (error) {
    console.error('Error reporting driver issue:', error);
    return {
      success: false,
      error: error.message,
      message: 'Failed to report issue',
    };
  }
};

export default {
  getAvailableDrivers,
  getNearbyDrivers,
  getDriverDetails,
  getDriverLocation,
  getDriverReviews,
  getDriverETA,
  checkDriverAvailability,
  getDriverStats,
  reportDriverIssue,
};
