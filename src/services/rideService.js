import axios from 'axios';
import apiClient from './apiClient';
import { API_CONFIG, API_ENDPOINTS } from '../config/api';

const GOOGLE_MAPS_API_KEY = API_CONFIG.GOOGLE_MAPS_KEY;

/**
 * Get route details between two points using Google Directions API
 */
export const getDirections = async (origin, destination) => {
  try {
    const response = await axios.get(API_ENDPOINTS.GOOGLE.DIRECTIONS, {
      params: {
        origin: `${origin.latitude},${origin.longitude}`,
        destination: `${destination.latitude},${destination.longitude}`,
        key: GOOGLE_MAPS_API_KEY,
        mode: 'driving',
        alternatives: true,
        traffic_model: 'best_guess',
      },
    });

    if (response.data.status === 'OK' && response.data.routes.length > 0) {
      const route = response.data.routes[0];
      const leg = route.legs[0];
      
      return {
        distance: leg.distance.text,
        distanceValue: leg.distance.value, // in meters
        duration: leg.duration.text,
        durationValue: leg.duration.value, // in seconds
        polyline: route.overview_polyline.points,
        steps: leg.steps,
        startAddress: leg.start_address,
        endAddress: leg.end_address,
        bounds: route.bounds,
      };
    }
    
    throw new Error(response.data.status || 'Unable to get directions');
  } catch (error) {
    console.error('Directions API error:', error);
    throw error;
  }
};

/**
 * Calculate fare estimate based on distance and vehicle type
 */
export const calculateFareEstimate = (distanceInMeters, vehicleType, rideType = 'economy') => {
  const distanceInKm = distanceInMeters / 1000;
  
  // Base fare structure
  const baseFare = 3.5;
  const perKmRate = 1.2;
  const minFare = 5;
  
  // Vehicle type multipliers
  const vehicleMultipliers = {
    car: 1,
    van: 1.3,
    accessible: 1.2,
    tow: 2,
  };
  
  // Ride type multipliers
  const rideMultipliers = {
    economy: 1,
    comfort: 1.2,
    premium: 1.5,
  };
  
  const vehicleMultiplier = vehicleMultipliers[vehicleType] || 1;
  const rideMultiplier = rideMultipliers[rideType] || 1;
  
  const calculatedFare = baseFare + (distanceInKm * perKmRate);
  const fareWithMultipliers = calculatedFare * vehicleMultiplier * rideMultiplier;
  const finalFare = Math.max(fareWithMultipliers, minFare);
  
  return {
    baseFare: baseFare.toFixed(2),
    perKmRate: perKmRate.toFixed(2),
    distance: distanceInKm.toFixed(2),
    estimatedFare: finalFare.toFixed(2),
    currency: '$',
  };
};

/**
 * Create a ride request
 */
export const createRideRequest = async (rideData) => {
  try {
    // In production, this would call your backend API
    // For now, we'll simulate the request
    const payload = {
      pickup: {
        latitude: rideData.pickup.latitude,
        longitude: rideData.pickup.longitude,
        address: rideData.pickup.address,
      },
      destination: {
        latitude: rideData.destination.latitude,
        longitude: rideData.destination.longitude,
        address: rideData.destination.address,
      },
      requirements: {
        passengers: rideData.passengers,
        bags: rideData.bags,
        wheelchair: rideData.wheelchair,
        towService: rideData.towService,
      },
      vehicleType: rideData.vehicleType,
      rideType: rideData.rideType,
      estimatedFare: rideData.estimatedFare,
      distance: rideData.distance,
      duration: rideData.duration,
    };

    // Simulate API call
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          rideId: `RIDE-${Date.now()}`,
          message: 'Ride request created successfully',
          data: payload,
        });
      }, 1500);
    });

    // Uncomment for actual backend integration:
    // const response = await apiService.post('/rides/request', payload);
    // return response.data;
  } catch (error) {
    console.error('Create ride request error:', error);
    throw error;
  }
};

/**
 * Decode polyline string to coordinates array
 */
export const decodePolyline = (encoded) => {
  if (!encoded) {
    return [];
  }
  
  const poly = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let shift = 0;
    let result = 0;

    while (true) {
      const point = encoded.codePointAt(index++) ?? 63;
      const value = point - 63;
      result |= (value & 0x1f) << shift;
      shift += 5;
      if (value < 0x20) {
        break;
      }
    }

    const dlat = (result & 1) === 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;

    while (true) {
      const point = encoded.codePointAt(index++) ?? 63;
      const value = point - 63;
      result |= (value & 0x1f) << shift;
      shift += 5;
      if (value < 0x20) {
        break;
      }
    }

    const dlng = (result & 1) === 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    poly.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }

  return poly;
};

/**
 * Create a new ride request with backend
 */
export const createRide = async (rideData) => {
  try {
    const {
      pickup,
      destination,
      vehicleType,
      requirements,
      companyId,
      estimatedFare,
      // 🎯 jobType — TAXI | DELIVERY | COURIER. Backend uses this to set both
      // the legacy `type` and the canonical `serviceType` column so the
      // service-type gate routes the job to the right driver pool.
      jobType,
      instructions,
      paymentMethod,
      stops, // 🆕 Courier multi-stop — array of {type, address, latitude, longitude, ...}
    } = rideData;

    const response = await apiClient.post(API_ENDPOINTS.RIDES.CREATE, {
      // Backend POST /api/passenger/rides expects flat pickup/dropoff fields,
      // not nested objects. Send both shapes for back-compat with any
      // older server revision.
      pickupAddress: pickup.address,
      pickupLatitude: pickup.latitude,
      pickupLongitude: pickup.longitude,
      dropoffAddress: destination.address,
      dropoffLatitude: destination.latitude,
      dropoffLongitude: destination.longitude,
      pickup: {
        latitude: pickup.latitude,
        longitude: pickup.longitude,
        address: pickup.address,
      },
      destination: {
        latitude: destination.latitude,
        longitude: destination.longitude,
        address: destination.address,
      },
      vehicleType,
      requirements: {
        passengers: requirements?.passengers || 1,
        bags: requirements?.bags || 0,
        wheelchair: requirements?.wheelchair || false,
        towService: requirements?.towService || false,
      },
      companyId,
      estimatedFare,
      jobType: (jobType || 'TAXI').toUpperCase(),
      instructions,
      paymentMethod,
      ...(Array.isArray(stops) && stops.length ? { stops } : {}),
    });

    return {
      success: true,
      data: response.data.data,
      rideId: response.data.data.id || response.data.data.rideId,
    };
  } catch (error) {
    console.error('Create ride error:', error);
    return {
      success: false,
      message: error.message || 'Failed to create ride',
      error,
    };
  }
};

/**
 * Get ride history with pagination
 */
export const getRideHistory = async (page = 1, limit = 10, status = null) => {
  try {
    const params = { page, limit };
    if (status) {
      params.status = status;
    }

    const response = await apiClient.get(API_ENDPOINTS.RIDES.HISTORY, { params });

    return {
      success: true,
      rides: response.data.data || [],
      pagination: response.data.pagination,
    };
  } catch (error) {
    console.error('Get ride history error:', error);
    return {
      success: false,
      message: error.message || 'Failed to get ride history',
      rides: [],
      error,
    };
  }
};

/**
 * Get active rides
 */
export const getActiveRides = async () => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.RIDES.ACTIVE);

    return {
      success: true,
      rides: response.data.data || [],
    };
  } catch (error) {
    console.error('Get active rides error:', error);
    return {
      success: false,
      message: error.message || 'Failed to get active rides',
      rides: [],
      error,
    };
  }
};

/**
 * Get ride details by ID
 */
export const getRideDetail = async (rideId) => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.RIDES.RIDE_DETAIL(rideId));

    return {
      success: true,
      ride: response.data.data,
    };
  } catch (error) {
    console.error('Get ride detail error:', error);
    return {
      success: false,
      message: error.message || 'Failed to get ride details',
      error,
    };
  }
};

/**
 * Cancel a ride
 */
export const cancelRide = async (rideId, reason = null) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.RIDES.CANCEL(rideId), {
      reason,
    });

    return {
      success: true,
      data: response.data.data,
    };
  } catch (error) {
    console.error('Cancel ride error:', error);
    return {
      success: false,
      message: error.message || 'Failed to cancel ride',
      error,
    };
  }
};

/**
 * Rate a completed ride
 */
export const rateRide = async (rideId, rating, comment = null) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.RIDES.RATE(rideId), {
      rating,
      comment,
    });

    return {
      success: true,
      data: response.data.data,
    };
  } catch (error) {
    console.error('Rate ride error:', error);
    return {
      success: false,
      message: error.message || 'Failed to rate ride',
      error,
    };
  }
};

/**
 * Track ride in real-time
 */
export const trackRide = async (rideId) => {
  try {
    const response = await apiClient.get(API_ENDPOINTS.RIDES.TRACK(rideId));

    return {
      success: true,
      data: response.data.data,
    };
  } catch (error) {
    console.error('Track ride error:', error);
    return {
      success: false,
      message: error.message || 'Failed to track ride',
      error,
    };
  }
};

export default {
  getDirections,
  calculateFareEstimate,
  createRideRequest,
  createRide,
  getRideHistory,
  getActiveRides,
  getRideDetail,
  cancelRide,
  rateRide,
  trackRide,
  decodePolyline,
};
