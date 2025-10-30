import axios, { AxiosInstance, AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/authStore';

// Base URL for the API - update this to match your backend
const BASE_URL = __DEV__ 
  ? 'http://localhost:5000' // Development
  : 'https://your-production-api.com'; // Production

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor to add auth token
    this.api.interceptors.request.use(
      async (config) => {
        const token = await AsyncStorage.getItem('auth-token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor to handle common errors
    this.api.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token expired or invalid, logout user
          useAuthStore.getState().logout();
          await AsyncStorage.removeItem('auth-token');
        }
        return Promise.reject(error);
      }
    );
  }

  // Auth endpoints
  async login(email: string, password: string) {
    const response = await this.api.post('/api/passenger/auth/login', {
      email,
      password,
    });
    return response.data;
  }

  async register(userData: {
    name: string;
    email: string;
    password: string;
    phone: string;
  }) {
    const response = await this.api.post('/api/passenger/auth/register', userData);
    return response.data;
  }

  async logout() {
    const response = await this.api.post('/api/passenger/auth/logout');
    return response.data;
  }

  async refreshToken() {
    const response = await this.api.post('/api/passenger/auth/refresh');
    return response.data;
  }

  // Profile endpoints
  async getProfile() {
    const response = await this.api.get('/api/passenger/profile');
    return response.data;
  }

  async updateProfile(userData: any) {
    const response = await this.api.put('/api/passenger/profile', userData);
    return response.data;
  }

  // Ride endpoints
  async getNearbyDrivers(location: { latitude: number; longitude: number }) {
    const response = await this.api.get('/api/passenger/drivers/nearby', {
      params: location,
    });
    return response.data;
  }

  async estimateRide(pickup: any, dropoff: any, vehicleType: string) {
    const response = await this.api.post('/api/passenger/rides/estimate', {
      pickup,
      dropoff,
      vehicleType,
    });
    return response.data;
  }

  async bookRide(rideData: {
    pickup: any;
    dropoff: any;
    vehicleType: string;
    notes?: string;
  }) {
    const response = await this.api.post('/api/passenger/rides/book', rideData);
    return response.data;
  }

  async getRideStatus(rideId: string) {
    const response = await this.api.get(`/api/passenger/rides/${rideId}/status`);
    return response.data;
  }

  async cancelRide(rideId: string, reason?: string) {
    const response = await this.api.post(`/api/passenger/rides/${rideId}/cancel`, {
      reason,
    });
    return response.data;
  }

  async getRideHistory(page = 1, limit = 20) {
    const response = await this.api.get('/api/passenger/rides/history', {
      params: { page, limit },
    });
    return response.data;
  }

  async rateRide(rideId: string, rating: number, comment?: string) {
    const response = await this.api.post(`/api/passenger/rides/${rideId}/rate`, {
      rating,
      comment,
    });
    return response.data;
  }

  // Payment endpoints
  async getPaymentMethods() {
    const response = await this.api.get('/api/passenger/payment/methods');
    return response.data;
  }

  async addPaymentMethod(paymentData: any) {
    const response = await this.api.post('/api/passenger/payment/methods', paymentData);
    return response.data;
  }

  async removePaymentMethod(methodId: string) {
    const response = await this.api.delete(`/api/passenger/payment/methods/${methodId}`);
    return response.data;
  }

  // Geocoding and location services
  async reverseGeocode(latitude: number, longitude: number) {
    const response = await this.api.get('/api/passenger/location/reverse-geocode', {
      params: { latitude, longitude },
    });
    return response.data;
  }

  async searchLocation(query: string) {
    const response = await this.api.get('/api/passenger/location/search', {
      params: { query },
    });
    return response.data;
  }
}

export default new ApiService();