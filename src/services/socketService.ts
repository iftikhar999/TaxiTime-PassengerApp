import io, { Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import { useRideStore } from '../store/rideStore';

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  connect() {
    if (this.socket?.connected) {
      return;
    }

    const token = useAuthStore.getState().token;
    if (!token) {
      console.warn('No auth token available for socket connection');
      return;
    }

    const baseURL = __DEV__ 
      ? 'http://localhost:5000' 
      : 'https://your-production-api.com';

    this.socket = io(baseURL, {
      auth: {
        token,
      },
      transports: ['websocket'],
      timeout: 10000,
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    if (!this.socket) return;

    // Connection events
    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id);
      this.reconnectAttempts = 0;
      this.joinPassengerRoom();
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      this.handleReconnection();
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.handleReconnection();
    });

    // Passenger-specific events
    this.socket.on('ride:driver_assigned', (data) => {
      console.log('Driver assigned:', data);
      useRideStore.getState().updateRide({
        driver: data.driver,
        status: 'driver_assigned',
        estimatedArrival: new Date(data.estimatedArrival),
      });
    });

    this.socket.on('ride:driver_location_update', (data) => {
      const currentRide = useRideStore.getState().currentRide;
      if (currentRide?.driver) {
        useRideStore.getState().updateRide({
          driver: {
            ...currentRide.driver,
            location: data.location,
          },
        });
      }
    });

    this.socket.on('ride:status_update', (data) => {
      console.log('Ride status update:', data);
      useRideStore.getState().updateRide({
        status: data.status,
        actualArrival: data.actualArrival ? new Date(data.actualArrival) : undefined,
      });
    });

    this.socket.on('ride:cancelled', (data) => {
      console.log('Ride cancelled:', data);
      useRideStore.getState().cancelRide();
    });

    this.socket.on('ride:completed', (data) => {
      console.log('Ride completed:', data);
      useRideStore.getState().updateRide({
        status: 'completed',
        fare: {
          ...useRideStore.getState().currentRide?.fare,
          final: data.finalFare,
        },
      });
    });

    // Driver location updates
    this.socket.on('drivers:nearby_update', (data) => {
      useRideStore.getState().setNearbyDrivers(data.drivers);
    });
  }

  private joinPassengerRoom() {
    const user = useAuthStore.getState().user;
    if (user && this.socket) {
      this.socket.emit('passenger:join', { passengerId: user.id });
    }
  }

  private handleReconnection() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      
      setTimeout(() => {
        console.log(`Attempting reconnection ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
        this.connect();
      }, delay);
    } else {
      console.error('Max reconnection attempts reached');
    }
  }

  // Passenger actions
  requestRide(rideData: any) {
    if (this.socket?.connected) {
      this.socket.emit('passenger:request_ride', rideData);
    }
  }

  cancelRide(rideId: string, reason?: string) {
    if (this.socket?.connected) {
      this.socket.emit('passenger:cancel_ride', { rideId, reason });
    }
  }

  updateLocation(location: { latitude: number; longitude: number }) {
    if (this.socket?.connected) {
      this.socket.emit('passenger:location_update', location);
    }
  }

  sendMessage(rideId: string, message: string) {
    if (this.socket?.connected) {
      this.socket.emit('passenger:message', { rideId, message });
    }
  }

  rateDriver(rideId: string, rating: number, comment?: string) {
    if (this.socket?.connected) {
      this.socket.emit('passenger:rate_driver', { rideId, rating, comment });
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.reconnectAttempts = 0;
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }
}

export default new SocketService();