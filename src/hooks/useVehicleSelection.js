import { useMemo } from 'react';

/**
 * Vehicle type definitions
 */
export const VEHICLE_TYPES = {
  CAR: 'car',
  VAN: 'van',
  ACCESSIBLE: 'accessible',
  TOW: 'tow',
};

/**
 * Ride type multipliers (for pricing)
 */
export const RIDE_TYPES = {
  economy: {
    id: 'economy',
    title: 'Economy',
    multiplier: 1.0,
    icon: 'local-taxi',
    description: 'Affordable rides',
  },
  comfort: {
    id: 'comfort',
    title: 'Comfort',
    multiplier: 1.2,
    icon: 'directions-car',
    description: 'Extra space & comfort',
  },
  premium: {
    id: 'premium',
    title: 'Premium',
    multiplier: 1.5,
    icon: 'star',
    description: 'Top-tier experience',
  },
};

/**
 * Custom hook to automatically determine the appropriate vehicle type
 * based on passenger requirements
 * 
 * Priority order:
 * 1. Tow service (highest priority)
 * 2. Wheelchair accessibility
 * 3. Passenger count (van for >4)
 * 4. Standard car for <=4 passengers
 */
export const useVehicleSelection = ({
  passengers = 1,
  bags = 0,
  wheelchair = false,
  towService = false,
}) => {
  const vehicleType = useMemo(() => {
    // Priority 1: Tow service
    if (towService) {
      return VEHICLE_TYPES.TOW;
    }
    
    // Priority 2: Wheelchair accessibility
    if (wheelchair) {
      return VEHICLE_TYPES.ACCESSIBLE;
    }
    
    // Priority 3: Passenger count
    if (passengers > 4) {
      return VEHICLE_TYPES.VAN;
    }
    
    // Default: Standard car
    return VEHICLE_TYPES.CAR;
  }, [passengers, bags, wheelchair, towService]);

  const vehicleInfo = useMemo(() => {
    const baseInfo = {
      type: vehicleType,
      passengers,
      bags,
      wheelchair,
      towService,
    };

    switch (vehicleType) {
      case VEHICLE_TYPES.TOW:
        return {
          ...baseInfo,
          title: 'Tow Truck',
          icon: 'local-shipping',
          description: 'Vehicle towing service',
          capacity: { passengers: 2, bags: 0 },
          color: '#FF9800',
        };
      
      case VEHICLE_TYPES.ACCESSIBLE:
        return {
          ...baseInfo,
          title: 'Accessible Vehicle',
          icon: 'accessible',
          description: 'Wheelchair accessible',
          capacity: { passengers: 4, bags: 2 },
          color: '#2196F3',
        };
      
      case VEHICLE_TYPES.VAN:
        return {
          ...baseInfo,
          title: 'Van',
          icon: 'airport-shuttle',
          description: 'Up to 6 passengers',
          capacity: { passengers: 6, bags: 6 },
          color: '#4CAF50',
        };
      
      case VEHICLE_TYPES.CAR:
      default:
        return {
          ...baseInfo,
          title: 'Standard Car',
          icon: 'directions-car',
          description: 'Up to 4 passengers',
          capacity: { passengers: 4, bags: 3 },
          color: '#000000',
        };
    }
  }, [vehicleType, passengers, bags, wheelchair, towService]);

  // Check if requirements exceed vehicle capacity
  const isOverCapacity = useMemo(() => {
    if (!vehicleInfo.capacity) return false;
    return passengers > vehicleInfo.capacity.passengers || 
           bags > vehicleInfo.capacity.bags;
  }, [vehicleInfo, passengers, bags]);

  // Warning messages
  const warnings = useMemo(() => {
    const msgs = [];
    
    if (isOverCapacity) {
      if (passengers > vehicleInfo.capacity.passengers) {
        msgs.push(`Maximum ${vehicleInfo.capacity.passengers} passengers for ${vehicleInfo.title}`);
      }
      if (bags > vehicleInfo.capacity.bags) {
        msgs.push(`Maximum ${vehicleInfo.capacity.bags} bags for ${vehicleInfo.title}`);
      }
    }
    
    if (wheelchair && passengers > 4) {
      msgs.push('Accessible vehicles are limited to 4 passengers');
    }
    
    return msgs;
  }, [isOverCapacity, vehicleInfo, passengers, bags, wheelchair]);

  return {
    vehicleType,
    vehicleInfo,
    isOverCapacity,
    warnings,
    isValid: !isOverCapacity,
  };
};

export default useVehicleSelection;
