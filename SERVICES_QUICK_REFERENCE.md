# Backend Services Quick Reference

## 🔐 Authentication

```javascript
import authService from '../services/authService';

// Login
const { success, user, token } = await authService.login({ email, password });

// Register
const { success, user } = await authService.register({ name, email, password, phone });

// Logout
await authService.logout();

// Check if authenticated
const isAuth = await authService.isAuthenticated();

// Get current user
const user = await authService.getCurrentUser();
```

---

## 📍 Location

```javascript
import locationService from '../services/locationService';

// Get current location
const location = await locationService.getCurrentLocation();
// Returns: { latitude, longitude, accuracy, heading, speed, timestamp }

// Start tracking
const stopTracking = await locationService.startTracking((location, error) => {
  if (location) console.log('New location:', location);
});

// Stop tracking
locationService.stopTracking();

// Calculate distance
const km = locationService.calculateDistance(coord1, coord2);

// Get cached location
const cached = await locationService.getCachedLocation();
```

---

## 🔌 Real-Time (Socket.IO)

```javascript
import socketService from '../services/socketService';
import { SOCKET_EVENTS } from '../config/api';

// Connect
await socketService.connect();

// Join room
await socketService.joinRoom(`ride-${rideId}`);

// Subscribe to events
const unsubscribe = socketService.on(SOCKET_EVENTS.RIDE.ACCEPTED, (data) => {
  console.log('Ride accepted:', data);
});

// Emit event
await socketService.emit('custom:event', { data: 'value' });

// Update location
await socketService.updateLocation({ latitude, longitude, heading, speed });

// Disconnect
socketService.disconnect();

// Cleanup
unsubscribe();
await socketService.leaveRoom(`ride-${rideId}`);
```

---

## 🚗 Rides

```javascript
import { createRide, getRideHistory, cancelRide, rateRide, trackRide } from '../services/rideService';

// Create ride
const result = await createRide({
  pickup: { latitude, longitude, address },
  destination: { latitude, longitude, address },
  vehicleType: 'sedan',
  companyId: 'company-123',
  requirements: { passengers: 2, bags: 1, wheelchair: false, towService: false },
  paymentMethodId: 'wallet',
});

// Get ride history
const { rides, pagination } = await getRideHistory(page, limit, status);

// Cancel ride
const result = await cancelRide(rideId, 'Changed plans');

// Rate ride
const result = await rateRide(rideId, 5, 'Great driver!');

// Track ride
const { driver, status, eta } = await trackRide(rideId);
```

---

## 🏢 Companies & Pricing

```javascript
import { getCompaniesInZone, getMultiCompanyPricing } from '../services/companyService';

// Get companies in zone
const { companies } = await getCompaniesInZone({ latitude, longitude });

// Get multi-company pricing
const { pricing } = await getMultiCompanyPricing({
  pickup: { latitude, longitude, address },
  destination: { latitude, longitude, address },
  distance: 5.2,
  duration: 15,
  requirements: { passengers: 2, bags: 1 },
});
```

---

## 💰 Wallet & Payments

```javascript
import walletService from '../services/walletService';

// Get balance
const { balance, currency } = await walletService.getWalletBalance();

// Get transactions
const { transactions, pagination } = await walletService.getWalletTransactions(page, limit);

// Add money
const result = await walletService.addMoneyToWallet(50, paymentMethodId);

// Get payment methods
const { paymentMethods } = await walletService.getPaymentMethods();

// Apply promo code
const { discount } = await walletService.applyPromoCode('SAVE20');

// Process payment
const result = await walletService.processRidePayment(rideId, paymentMethodId, amount, tip);
```

---

## 👤 User Profile

```javascript
import userService from '../services/userService';

// Get profile
const { profile } = await userService.getUserProfile();

// Update profile
const result = await userService.updateUserProfile({ name, email, phone });

// Upload avatar
const result = await userService.uploadAvatar(imageFile, (progress) => {
  console.log(`Upload: ${progress}%`);
});

// Get saved locations
const { locations } = await userService.getSavedLocations();

// Add saved location
const result = await userService.addSavedLocation({
  name: 'Home',
  address: '123 Main St',
  latitude: 40.7128,
  longitude: -74.0060,
  type: 'home',
});

// Change password
const result = await userService.changePassword(currentPassword, newPassword);
```

---

## 🚕 Drivers

```javascript
import driverService from '../services/driverService';

// Get available drivers
const { drivers, count } = await driverService.getAvailableDrivers(location, vehicleType, radius);

// Get nearby drivers for map
const { drivers } = await driverService.getNearbyDrivers(location, bounds);

// Get driver details
const { driver } = await driverService.getDriverDetails(driverId);

// Get driver location
const { location } = await driverService.getDriverLocation(driverId);

// Check availability
const { available, count, estimatedWaitTime } = await driverService.checkDriverAvailability(
  { vehicleType: 'sedan', passengers: 2, wheelchair: false },
  location
);

// Get driver reviews
const { reviews, averageRating, totalReviews } = await driverService.getDriverReviews(driverId);
```

---

## 🔔 Notifications

```javascript
import notificationService from '../services/notificationService';

// Initialize
await notificationService.initialize();

// Subscribe to notifications
const unsubscribe = notificationService.subscribe((notification) => {
  console.log('New notification:', notification);
});

// Get notification history
const { notifications, pagination } = await notificationService.getHistory(page, limit);

// Mark as read
await notificationService.markAsRead(notificationId);

// Get unread count
const count = await notificationService.getUnreadCount();

// Update preferences
await notificationService.updatePreferences({
  rideUpdates: true,
  promotions: false,
  newsletter: false,
});
```

---

## 🎯 Common Patterns

### Error Handling
```javascript
try {
  const result = await someService.someMethod();
  
  if (result.success) {
    // Success case
    console.log('Data:', result.data);
  } else {
    // Service returned error
    Toast.show({ type: 'error', text1: result.message });
  }
} catch (error) {
  // Network or unexpected error
  Toast.show({ type: 'error', text1: 'Error', text2: error.message });
}
```

### Loading States
```javascript
const [isLoading, setIsLoading] = useState(false);

const loadData = async () => {
  setIsLoading(true);
  try {
    const result = await someService.getData();
    setData(result.data);
  } catch (error) {
    console.error(error);
  } finally {
    setIsLoading(false);
  }
};
```

### Socket Event Cleanup
```javascript
useEffect(() => {
  const unsubscribe = socketService.on('event', handler);
  return () => unsubscribe();
}, [dependencies]);
```

### Location Tracking Cleanup
```javascript
useEffect(() => {
  let stopTracking;
  
  const startTracking = async () => {
    stopTracking = await locationService.startTracking(handler);
  };
  
  startTracking();
  
  return () => {
    if (stopTracking) stopTracking();
  };
}, []);
```

---

## 📦 Response Structure

All services return consistent structure:

```javascript
{
  success: boolean,
  data: any,              // or specific property (user, ride, drivers, etc.)
  error: string,          // Only on failure
  message: string,        // User-friendly message
  isMock: boolean,        // True if using fallback mock data
  isCached: boolean,      // True if from cache
  pagination: {           // On paginated endpoints
    page: number,
    limit: number,
    total: number,
    totalPages: number,
  }
}
```

---

## 🔧 Configuration

### Change Backend URL
```javascript
// In src/config/api.js
export const API_CONFIG = {
  BASE_URL: 'http://127.0.0.1:3000',  // Change this
  SOCKET_URL: 'http://127.0.0.1:3000',
  // ...
};
```

### Change Timeout
```javascript
// In src/config/api.js
export const TIMEOUT_CONFIG = {
  DEFAULT: 30000,  // 30 seconds
  UPLOAD: 120000,  // 2 minutes
};
```

### Change Retry Config
```javascript
// In src/config/api.js
export const RETRY_CONFIG = {
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000,  // 1 second
};
```

---

## 🚀 Quick Start Checklist

- [ ] Backend server running on `http://127.0.0.1:3000`
- [ ] Packages installed: `axios`, `@react-native-async-storage/async-storage`, `socket.io-client`
- [ ] API_CONFIG.BASE_URL pointing to your backend
- [ ] Location permissions configured in iOS Info.plist and AndroidManifest.xml
- [ ] Import services in your screens
- [ ] Replace mock data calls with service calls
- [ ] Add error handling and loading states
- [ ] Test authentication flow first
- [ ] Test ride creation flow
- [ ] Test real-time tracking with Socket.IO

---

**See `BACKEND_INTEGRATION_COMPLETE.md` for detailed documentation**
**See `INTEGRATION_GUIDE.js` for complete examples**
