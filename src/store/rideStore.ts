import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Location {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface Driver {
  id: string;
  name: string;
  vehicle: {
    make: string;
    model: string;
    color: string;
    licensePlate: string;
  };
  rating: number;
  location: Location;
  distance?: number;
}

export interface Ride {
  id: string;
  status: 'pending' | 'accepted' | 'driver_assigned' | 'driver_arrived' | 'in_progress' | 'completed' | 'cancelled';
  pickup: Location;
  dropoff: Location;
  driver?: Driver;
  fare: {
    estimated: number;
    final?: number;
    breakdown: {
      base: number;
      distance: number;
      time: number;
      surge?: number;
    };
  };
  vehicleType: string;
  createdAt: Date;
  estimatedArrival?: Date;
  actualArrival?: Date;
}

interface RideState {
  currentRide: Ride | null;
  rideHistory: Ride[];
  nearbyDrivers: Driver[];
  isBooking: boolean;
  currentLocation: Location | null;
  
  // Actions
  setCurrentLocation: (location: Location) => void;
  setNearbyDrivers: (drivers: Driver[]) => void;
  startRide: (ride: Ride) => void;
  updateRide: (rideData: Partial<Ride>) => void;
  completeRide: () => void;
  cancelRide: () => void;
  setBooking: (booking: boolean) => void;
  addToHistory: (ride: Ride) => void;
}

export const useRideStore = create<RideState>()(
  persist(
    (set, get) => ({
      currentRide: null,
      rideHistory: [],
      nearbyDrivers: [],
      isBooking: false,
      currentLocation: null,

      setCurrentLocation: (location: Location) => {
        set({ currentLocation: location });
      },

      setNearbyDrivers: (drivers: Driver[]) => {
        set({ nearbyDrivers: drivers });
      },

      startRide: (ride: Ride) => {
        set({
          currentRide: ride,
          isBooking: false,
        });
      },

      updateRide: (rideData: Partial<Ride>) => {
        const currentRide = get().currentRide;
        if (currentRide) {
          set({
            currentRide: { ...currentRide, ...rideData },
          });
        }
      },

      completeRide: () => {
        const currentRide = get().currentRide;
        if (currentRide) {
          const completedRide = { ...currentRide, status: 'completed' as const };
          set({
            currentRide: null,
            rideHistory: [completedRide, ...get().rideHistory],
          });
        }
      },

      cancelRide: () => {
        const currentRide = get().currentRide;
        if (currentRide) {
          const cancelledRide = { ...currentRide, status: 'cancelled' as const };
          set({
            currentRide: null,
            rideHistory: [cancelledRide, ...get().rideHistory],
          });
        }
      },

      setBooking: (booking: boolean) => {
        set({ isBooking: booking });
      },

      addToHistory: (ride: Ride) => {
        set({
          rideHistory: [ride, ...get().rideHistory],
        });
      },
    }),
    {
      name: 'ride-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);