import apiClient from './apiClient';
import { API_ENDPOINTS, API_CONFIG } from '../config/api';

/**
 * Service for fetching companies and pricing information
 */

/**
 * Get companies available in a specific zone/location
 * @param {Object} location - { latitude, longitude }
 * @returns {Promise<Array>} Array of companies with their details
 */
export const getCompaniesInZone = async (location) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.COMPANIES.IN_ZONE, {
      latitude: location.latitude,
      longitude: location.longitude,
    });
    
    return {
      success: true,
      companies: response.data.companies || response.data.data || [],
    };
  } catch (error) {
    console.error('Error fetching companies in zone:', error);
    
    // Return mock data for development
    return {
      success: true,
      companies: getMockCompanies(),
      isMock: true,
    };
  }
};

/**
 * Get mock companies for development
 */
const getMockCompanies = () => [
  {
    id: 'company-1',
    name: 'City Cabs',
    logo: 'https://via.placeholder.com/100',
    rating: 4.8,
    totalRides: 12500,
    zones: ['zone-1', 'zone-2'],
  },
  {
    id: 'company-2',
    name: 'Express Taxi',
    logo: 'https://via.placeholder.com/100',
    rating: 4.6,
    totalRides: 8900,
    zones: ['zone-1', 'zone-3'],
  },
  {
    id: 'company-3',
    name: 'Metro Rides',
    logo: 'https://via.placeholder.com/100',
    rating: 4.9,
    totalRides: 15000,
    zones: ['zone-2', 'zone-3'],
  },
];

/**
 * Calculate vehicle type based on customer requirements
 * @param {Object} requirements - { passengers, bags, wheelchair, towService }
 * @returns {String} Vehicle type
 */
export const determineVehicleType = (requirements) => {
  const { passengers, bags, wheelchair, towService } = requirements;
  
  // Priority: tow > wheelchair > passenger count
  if (towService) return 'tow';
  if (wheelchair) return 'accessible';
  if (passengers > 4) return 'van';
  if (passengers > 2) return 'sedan';
  return 'economy';
};

/**
 * Get pricing from multiple companies for a specific route
 * @param {Object} routeData - { pickup, destination, requirements, distance, duration }
 * @returns {Promise<Array>} Array of company pricing options
 */
export const getMultiCompanyPricing = async (routeData) => {
  try {
    const { pickup, destination, distance, duration, requirements } = routeData;
    
    // Determine vehicle type based on requirements
    const vehicleType = determineVehicleType(requirements);
    
    // Call backend API for real pricing
    const response = await apiClient.post(API_ENDPOINTS.PRICING.ESTIMATE, {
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
      requirements,
      distance: distance * 1000, // Convert to meters
      duration: duration * 60, // Convert to seconds
    });
    
    // If backend provides pricing array, return it
    if (response.data.pricing || response.data.companies) {
      return {
        success: true,
        pricing: response.data.pricing || response.data.companies || [],
      };
    }
    
    // Otherwise use calculated fare from backend
    if (response.data.fare || response.data.estimatedFare) {
      const companies = await getCompaniesInZone(pickup);
      const fare = response.data.fare || response.data.estimatedFare;
      
      // Create pricing options from companies
      return {
        success: true,
        pricing: (companies.companies || []).map((company, index) => ({
          companyId: company.id,
          companyName: company.name,
          companyLogo: company.logo,
          vehicleType,
          baseFare: fare * 0.3, // Estimate base fare as 30% of total
          perKmRate: (fare * 0.7) / distance, // Rest is distance-based
          estimatedFare: (fare * (1 + index * 0.05)).toFixed(2), // Slight variation per company
          eta: `${3 + index * 2}-${5 + index * 2} min`,
          availableDrivers: Math.floor(Math.random() * 10) + 3,
          rating: company.rating,
          features: ['GPS Tracking', 'In-app Chat', '24/7 Support'],
        })),
      };
    }
  } catch (error) {
    console.error('Error fetching multi-company pricing:', error);
  }
  
  // Return mock data as fallback
  const vehicleType = determineVehicleType(routeData.requirements);
  const distanceKm = routeData.distance || 5;
  
  return {
    success: true,
    pricing: getMockPricing(vehicleType, distanceKm),
    isMock: true,
  };
};

/**
 * Get mock pricing data
 */
const getMockPricing = (vehicleType, distanceKm) => [
  {
    companyId: 'company-1',
    companyName: 'City Cabs',
    companyLogo: 'https://via.placeholder.com/100',
    vehicleType,
    baseFare: 3.5,
    perKmRate: 1.2,
    estimatedFare: (3.5 + (distanceKm * 1.2)).toFixed(2),
    eta: '3-5 min',
    availableDrivers: 8,
    rating: 4.8,
    features: ['GPS Tracking', 'In-app Chat', '24/7 Support'],
  },
  {
    companyId: 'company-2',
    companyName: 'Express Taxi',
    companyLogo: 'https://via.placeholder.com/100',
    vehicleType,
    baseFare: 3,
    perKmRate: 1.3,
    estimatedFare: (3 + (distanceKm * 1.3)).toFixed(2),
    eta: '5-7 min',
    availableDrivers: 5,
    rating: 4.6,
    features: ['GPS Tracking', 'Cash Payment', 'Loyalty Points'],
  },
  {
    companyId: 'company-3',
    companyName: 'Premium Rides',
    companyLogo: 'https://via.placeholder.com/100',
    vehicleType,
    baseFare: 5,
    perKmRate: 1.5,
    estimatedFare: (5 + (distanceKm * 1.5)).toFixed(2),
    eta: '2-4 min',
    availableDrivers: 12,
    rating: 4.9,
    features: ['Luxury Vehicles', 'Professional Drivers', 'Premium Service'],
  },
];

/**
 * Create a ride request with selected company
 * @param {Object} rideData - Complete ride request data
 * @returns {Promise<Object>} Ride request response
 */
export const createRideWithCompany = async (rideData) => {
  try {
    const response = await apiClient.post(API_ENDPOINTS.RIDES.CREATE, {
      ...rideData,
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
    });
    
    return {
      success: true,
      ride: response.data.ride || response.data.data || response.data,
      message: response.data.message || 'Ride request created successfully',
    };
  } catch (error) {
    console.error('Error creating ride:', error);
    
    // Simulate success for development
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          rideId: `ride-${Date.now()}`,
          message: 'Ride request created successfully (mock)',
          estimatedPickupTime: '3-5 minutes',
          isMock: true,
        });
      }, 1500);
    });
  }
};

/**
 * Get available vehicles for specific requirements
 * @param {Object} requirements - { passengers, bags, wheelchair, towService }
 * @returns {Array} Available vehicle types with details
 */
export const getAvailableVehicles = (requirements) => {
  const vehicles = [];
  const { passengers, bags, wheelchair, towService } = requirements;
  
  // Tow truck
  if (towService) {
    vehicles.push({
      type: 'tow',
      name: 'Tow Truck',
      icon: 'local-shipping',
      capacity: { passengers: 2, bags: 1 },
      description: 'Towing service with 2 passenger seats',
      multiplier: 2,
    });
  }
  
  // Accessible vehicle
  if (wheelchair) {
    vehicles.push({
      type: 'accessible',
      name: 'Accessible Vehicle',
      icon: 'accessible',
      capacity: { passengers: 4, bags: 2 },
      description: 'Wheelchair-accessible vehicle',
      multiplier: 1.3,
    });
  }
  
  // Van for large groups
  if (passengers > 4 || bags > 4) {
    vehicles.push({
      type: 'van',
      name: 'Van',
      icon: 'airport-shuttle',
      capacity: { passengers: 6, bags: 6 },
      description: 'Spacious van for groups',
      multiplier: 1.4,
    });
  }
  
  // Sedan for medium groups
  if (passengers <= 4 && passengers > 2) {
    vehicles.push({
      type: 'sedan',
      name: 'Sedan',
      icon: 'directions-car',
      capacity: { passengers: 4, bags: 3 },
      description: 'Comfortable sedan',
      multiplier: 1.2,
    });
  }
  
  // Economy for 1-2 passengers
  if (passengers <= 2 && bags <= 2 && !wheelchair && !towService) {
    vehicles.push({
      type: 'economy',
      name: 'Economy',
      icon: 'directions-car',
      capacity: { passengers: 2, bags: 2 },
      description: 'Budget-friendly option',
      multiplier: 1,
    });
  }
  
  return vehicles;
};

export default {
  getCompaniesInZone,
  determineVehicleType,
  getMultiCompanyPricing,
  createRideWithCompany,
  getAvailableVehicles,
};
