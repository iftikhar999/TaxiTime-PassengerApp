/**
 * Socket.IO Service
 * Manages real-time WebSocket connections for ride tracking and updates
 */

import io from 'socket.io-client';
import { API_CONFIG, SOCKET_NAMESPACES, SOCKET_EVENTS } from '../config/api';
import { getAuthToken } from './apiClient';

class SocketService {
  constructor() {
    this.socket = null;
    this.connectionAttempts = 0;
    this.maxConnectionAttempts = 5;
    this.reconnectDelay = 2000;
    this.isConnecting = false;
    this.listeners = new Map();
  }

  /**
   * Connect to Socket.IO server
   * @param {string} namespace - Socket namespace (customer/driver/dispatch)
   * @returns {Promise<Socket>}
   */
  async connect(namespace = SOCKET_NAMESPACES.CUSTOMER) {
    if (this.socket?.connected) {
      console.log('Socket already connected');
      return this.socket;
    }

    if (this.isConnecting) {
      console.log('Connection already in progress');
      return new Promise((resolve, reject) => {
        const checkConnection = setInterval(() => {
          if (this.socket?.connected) {
            clearInterval(checkConnection);
            resolve(this.socket);
          } else if (!this.isConnecting) {
            clearInterval(checkConnection);
            reject(new Error('Connection failed'));
          }
        }, 100);
      });
    }

    this.isConnecting = true;

    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Authentication required for socket connection');
      }

      const socketUrl = `${API_CONFIG.SOCKET_URL}${namespace}`;
      
      this.socket = io(socketUrl, {
        auth: { token },
        reconnection: true,
        reconnectionAttempts: this.maxConnectionAttempts,
        reconnectionDelay: this.reconnectDelay,
        timeout: 10000,
        transports: ['websocket', 'polling'],
      });

      // Setup event listeners
      this.setupConnectionHandlers();
      this.setupRideEventHandlers();

      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Socket connection timeout'));
        }, 15000);

        this.socket.once('connect', () => {
          clearTimeout(timeout);
          this.connectionAttempts = 0;
          this.isConnecting = false;
          console.log('Socket connected successfully:', this.socket.id);
          resolve(this.socket);
        });

        this.socket.once('connect_error', (error) => {
          clearTimeout(timeout);
          this.isConnecting = false;
          console.error('Socket connection error:', error);
          reject(error);
        });
      });
    } catch (error) {
      this.isConnecting = false;
      console.error('Failed to connect socket:', error);
      throw error;
    }
  }

  /**
   * Setup connection event handlers
   */
  setupConnectionHandlers() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket.id);
      this.connectionAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      if (reason === 'io server disconnect') {
        // Server forced disconnect, reconnect manually
        this.reconnect();
      }
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log(`Socket reconnection attempt ${attemptNumber}`);
      this.connectionAttempts = attemptNumber;
    });

    this.socket.on('reconnect_failed', () => {
      console.error('Socket reconnection failed after max attempts');
    });

    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  }

  /**
   * Setup ride-related event handlers
   */
  setupRideEventHandlers() {
    if (!this.socket) return;

    // Job lifecycle events (backend uses job:* naming)
    this.socket.on('job:accepted', (data) => {
      console.log('Job accepted event:', data);
      this.notifyListeners('job:accepted', data);
    });

    this.socket.on('job:data:updated', (data) => {
      console.log('Job data updated event:', data);
      this.notifyListeners('job:data:updated', data);
    });

    this.socket.on('job:progress:updated', (data) => {
      console.log('Job progress updated event:', data);
      this.notifyListeners('job:progress:updated', data);
    });

    this.socket.on('job_completed', (data) => {
      console.log('Job completed event:', data);
      this.notifyListeners('job_completed', data);
    });

    this.socket.on('job:cancelled', (data) => {
      console.log('Job cancelled event:', data);
      this.notifyListeners('job:cancelled', data);
    });

    this.socket.on('meter:telemetry:update', (data) => {
      this.notifyListeners('meter:telemetry:update', data);
    });

    this.socket.on('meter:stopped', (data) => {
      this.notifyListeners('meter:stopped', data);
    });

    this.socket.on('payment:verified', (data) => {
      this.notifyListeners('payment:verified', data);
    });

    // Driver location updates
    this.socket.on('driver:location:update', (data) => {
      console.log('Driver location update:', data);
      this.notifyListeners('driver:location:update', data);
    });

    // Driver arrived
    this.socket.on('driver:arrived', (data) => {
      console.log('Driver arrived:', data);
      this.notifyListeners('driver:arrived', data);
    });

    // Ride ETA updates
    this.socket.on('ride:eta:update', (data) => {
      console.log('ETA update:', data);
      this.notifyListeners('ride:eta:update', data);
    });
  }

  /**
   * Subscribe to socket events
   * @param {string} event - Event name
   * @param {Function} callback - Event handler
   * @returns {Function} Unsubscribe function
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);

    // Return unsubscribe function
    return () => {
      const eventListeners = this.listeners.get(event);
      if (eventListeners) {
        eventListeners.delete(callback);
        if (eventListeners.size === 0) {
          this.listeners.delete(event);
        }
      }
    };
  }

  /**
   * Notify all listeners for an event
   * @param {string} event - Event name
   * @param {any} data - Event data
   */
  notifyListeners(event, data) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach((callback) => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in listener for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Emit an event to the server
   * @param {string} event - Event name
   * @param {any} data - Event data
   * @returns {Promise<any>}
   */
  emit(event, data) {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Socket not connected'));
        return;
      }

      this.socket.emit(event, data, (response) => {
        if (response?.error) {
          reject(new Error(response.error));
        } else {
          resolve(response);
        }
      });
    });
  }

  /**
   * Join a room (e.g., ride room for tracking)
   * @param {string} room - Room name
   */
  async joinRoom(room) {
    try {
      await this.emit('room:join', { room });
      console.log(`Joined room: ${room}`);
    } catch (error) {
      console.error(`Failed to join room ${room}:`, error);
      throw error;
    }
  }

  /**
   * Leave a room
   * @param {string} room - Room name
   */
  async leaveRoom(room) {
    try {
      await this.emit('room:leave', { room });
      console.log(`Left room: ${room}`);
    } catch (error) {
      console.error(`Failed to leave room ${room}:`, error);
      throw error;
    }
  }

  /**
   * Update customer location
   * @param {Object} location - { latitude, longitude, heading, speed }
   */
  async updateLocation(location) {
    try {
      await this.emit('customer:location:update', {
        latitude: location.latitude,
        longitude: location.longitude,
        heading: location.heading,
        speed: location.speed,
        timestamp: Date.now(),
      });
    } catch (error) {
      console.error('Failed to update location:', error);
    }
  }

  /**
   * Request ride cancellation
   * @param {string} rideId - Ride ID
   * @param {string} reason - Cancellation reason
   */
  async requestCancellation(rideId, reason) {
    try {
      const response = await this.emit('cancelJob', {
        rideId,
        reason,
        timestamp: Date.now(),
      });
      return response;
    } catch (error) {
      console.error('Failed to request cancellation:', error);
      throw error;
    }
  }

  /**
   * Reconnect to socket server
   */
  reconnect() {
    if (this.connectionAttempts >= this.maxConnectionAttempts) {
      console.error('Max reconnection attempts reached');
      return;
    }

    setTimeout(() => {
      console.log('Attempting to reconnect...');
      this.socket?.connect();
    }, this.reconnectDelay);
  }

  /**
   * Disconnect from socket server
   */
  disconnect() {
    if (this.socket) {
      // Remove all custom listeners but keep internal handlers
      this.listeners.clear();
      this.socket.disconnect();
      this.socket = null;
      this.isConnecting = false;
      console.log('Socket disconnected');
    }
  }

  /**
   * Check if socket is connected
   * @returns {boolean}
   */
  isConnected() {
    return this.socket?.connected || false;
  }

  /**
   * Get socket ID
   * @returns {string|null}
   */
  getSocketId() {
    return this.socket?.id || null;
  }
}

// Export singleton instance
const socketService = new SocketService();

export default socketService;

// Export class for testing
export { SocketService };
