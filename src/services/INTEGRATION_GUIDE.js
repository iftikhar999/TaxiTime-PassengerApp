/**
 * Service Integration Examples
 * 
 * This file demonstrates how to integrate the backend services into your screens.
 * Copy and adapt these patterns to your actual screen components.
 */

// ============================================================================
// 1. LOCATION SERVICE INTEGRATION
// ============================================================================

// In BookRideScreen.js or any screen needing location:
import locationService from '../services/locationService';

// Replace Geolocation.getCurrentPosition with:
const getCurrentLocation = async () => {
  try {
    const location = await locationService.getCurrentLocation();
    setCurrentLocation(location);
    setPickup({ 
      latitude: location.latitude, 
      longitude: location.longitude, 
      address: 'Current Location' 
    });
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Location Error',
      text2: error.message,
    });
  }
};

// For continuous tracking (RideTrackingScreen):
const startLocationTracking = async () => {
  try {
    const stopTracking = await locationService.startTracking((location, error) => {
      if (error) {
        console.error('Location update error:', error);
        return;
      }
      
      if (location) {
        setCurrentLocation(location);
        // Update Socket.IO with location
        socketService.updateLocation(location);
      }
    });
    
    // Save stop function for cleanup
    setStopTrackingFunction(() => stopTracking);
  } catch (error) {
    console.error('Failed to start tracking:', error);
  }
};

// ============================================================================
// 2. SOCKET.IO REAL-TIME INTEGRATION
// ============================================================================

// In RideTrackingScreen.js or any screen needing real-time updates:
import socketService from '../services/socketService';
import { SOCKET_EVENTS } from '../config/api';

useEffect(() => {
  const setupSocketListeners = async () => {
    try {
      // Connect to Socket.IO
      await socketService.connect();
      
      // Join ride room for updates
      await socketService.joinRoom(`ride-${rideId}`);
      
      // Listen for ride accepted
      const unsubscribeAccepted = socketService.on(SOCKET_EVENTS.RIDE.ACCEPTED, (data) => {
        console.log('Ride accepted:', data);
        setRideStatus('accepted');
        setDriver(data.driver);
      });
      
      // Listen for driver location updates
      const unsubscribeLocation = socketService.on('driver:location:update', (data) => {
        console.log('Driver location:', data);
        setDriverLocation({
          latitude: data.latitude,
          longitude: data.longitude,
          heading: data.heading,
        });
      });
      
      // Listen for ride started
      const unsubscribeStarted = socketService.on(SOCKET_EVENTS.RIDE.STARTED, (data) => {
        console.log('Ride started:', data);
        setRideStatus('in_progress');
      });
      
      // Listen for ride completed
      const unsubscribeCompleted = socketService.on(SOCKET_EVENTS.RIDE.COMPLETED, (data) => {
        console.log('Ride completed:', data);
        setRideStatus('completed');
        navigation.navigate('RideRating', { rideId: data.rideId });
      });
      
      // Cleanup on unmount
      return () => {
        unsubscribeAccepted();
        unsubscribeLocation();
        unsubscribeStarted();
        unsubscribeCompleted();
        socketService.leaveRoom(`ride-${rideId}`);
      };
    } catch (error) {
      console.error('Socket setup error:', error);
    }
  };
  
  setupSocketListeners();
}, [rideId]);

// ============================================================================
// 3. RIDE SERVICE INTEGRATION
// ============================================================================

// In CompanyComparisonScreen.js or BookRideScreen.js:
import { createRide, getRideHistory, cancelRide, rateRide } from '../services/rideService';

// Create a ride
const handleBookRide = async () => {
  setIsBooking(true);
  try {
    const result = await createRide({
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
      vehicleType: selectedVehicle.type,
      companyId: selectedCompany.id,
      requirements: {
        passengers,
        bags,
        wheelchair,
        towService,
      },
      paymentMethodId: selectedPaymentMethod.id,
    });
    
    if (result.success) {
      Toast.show({
        type: 'success',
        text1: 'Ride Requested',
        text2: 'Finding a driver nearby...',
      });
      
      navigation.navigate('RideTracking', { 
        rideId: result.ride.id,
        ride: result.ride,
      });
    } else {
      Toast.show({
        type: 'error',
        text1: 'Booking Failed',
        text2: result.message || 'Unable to book ride',
      });
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: error.message,
    });
  } finally {
    setIsBooking(false);
  }
};

// In RideHistoryScreen.js:
const loadRideHistory = async (page = 1) => {
  setIsLoading(true);
  try {
    const result = await getRideHistory(page, 20, 'all');
    
    if (result.success) {
      if (page === 1) {
        setRides(result.rides);
      } else {
        setRides([...rides, ...result.rides]);
      }
      setPagination(result.pagination);
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to load ride history',
    });
  } finally {
    setIsLoading(false);
  }
};

// Cancel a ride
const handleCancelRide = async (rideId, reason) => {
  try {
    const result = await cancelRide(rideId, reason);
    
    if (result.success) {
      Toast.show({
        type: 'success',
        text1: 'Ride Cancelled',
        text2: 'Your ride has been cancelled',
      });
      navigation.goBack();
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to cancel ride',
    });
  }
};

// Rate a ride
const handleRateRide = async (rideId, rating, comment) => {
  try {
    const result = await rateRide(rideId, rating, comment);
    
    if (result.success) {
      Toast.show({
        type: 'success',
        text1: 'Thank You!',
        text2: 'Your rating has been submitted',
      });
      navigation.navigate('Home');
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to submit rating',
    });
  }
};

// ============================================================================
// 4. WALLET SERVICE INTEGRATION
// ============================================================================

// In WalletScreen.js:
import walletService from '../services/walletService';

const loadWalletData = async () => {
  setIsLoading(true);
  try {
    // Get balance
    const balanceResult = await walletService.getWalletBalance();
    if (balanceResult.success) {
      setBalance(balanceResult.balance);
      setCurrency(balanceResult.currency);
    }
    
    // Get recent transactions
    const transactionsResult = await walletService.getWalletTransactions(1, 20);
    if (transactionsResult.success) {
      setTransactions(transactionsResult.transactions);
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to load wallet data',
    });
  } finally {
    setIsLoading(false);
  }
};

// Add money to wallet
const handleAddMoney = async (amount, paymentMethodId) => {
  setIsProcessing(true);
  try {
    const result = await walletService.addMoneyToWallet(amount, paymentMethodId);
    
    if (result.success) {
      Toast.show({
        type: 'success',
        text1: 'Success',
        text2: `$${amount} added to your wallet`,
      });
      setBalance(result.newBalance);
      loadWalletData(); // Reload to show new transaction
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to add money',
    });
  } finally {
    setIsProcessing(false);
  }
};

// ============================================================================
// 5. USER PROFILE SERVICE INTEGRATION
// ============================================================================

// In ProfileScreen.js:
import userService from '../services/userService';

const loadProfile = async () => {
  setIsLoading(true);
  try {
    const result = await userService.getUserProfile();
    
    if (result.success) {
      setProfile(result.profile);
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to load profile',
    });
  } finally {
    setIsLoading(false);
  }
};

// Update profile
const handleUpdateProfile = async (profileData) => {
  setIsSaving(true);
  try {
    const result = await userService.updateUserProfile(profileData);
    
    if (result.success) {
      Toast.show({
        type: 'success',
        text1: 'Success',
        text2: 'Profile updated successfully',
      });
      setProfile(result.profile);
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to update profile',
    });
  } finally {
    setIsSaving(false);
  }
};

// Upload avatar
const handleUploadAvatar = async (imageFile) => {
  setIsUploading(true);
  try {
    const result = await userService.uploadAvatar(imageFile, (progress) => {
      setUploadProgress(progress);
    });
    
    if (result.success) {
      Toast.show({
        type: 'success',
        text1: 'Success',
        text2: 'Avatar updated successfully',
      });
      setProfile({ ...profile, avatar: result.avatarUrl });
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to upload avatar',
    });
  } finally {
    setIsUploading(false);
  }
};

// ============================================================================
// 6. AUTHENTICATION SERVICE INTEGRATION
// ============================================================================

// In LoginScreen.js:
import authService from '../services/authService';

const handleLogin = async (email, password) => {
  setIsLoggingIn(true);
  try {
    const result = await authService.login({ email, password });
    
    if (result.success) {
      Toast.show({
        type: 'success',
        text1: 'Welcome Back!',
        text2: `Hello ${result.user.name}`,
      });
      
      // Navigate to home
      navigation.replace('Home');
    } else {
      Toast.show({
        type: 'error',
        text1: 'Login Failed',
        text2: result.message || 'Invalid credentials',
      });
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: error.message,
    });
  } finally {
    setIsLoggingIn(false);
  }
};

// In any screen for logout:
const handleLogout = async () => {
  try {
    await authService.logout();
    
    // Disconnect socket
    socketService.disconnect();
    
    Toast.show({
      type: 'success',
      text1: 'Logged Out',
      text2: 'You have been logged out successfully',
    });
    
    navigation.replace('Login');
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to logout',
    });
  }
};

// ============================================================================
// 7. DRIVER SERVICE INTEGRATION
// ============================================================================

// In BookRideScreen.js or MapScreen.js:
import driverService from '../services/driverService';

// Show nearby drivers on map
const loadNearbyDrivers = async () => {
  try {
    const result = await driverService.getNearbyDrivers(currentLocation);
    
    if (result.success) {
      setNearbyDrivers(result.drivers);
    }
  } catch (error) {
    console.error('Failed to load nearby drivers:', error);
  }
};

// Check driver availability for requirements
const checkAvailability = async () => {
  try {
    const result = await driverService.checkDriverAvailability(
      { passengers, bags, wheelchair, towService, vehicleType },
      currentLocation
    );
    
    if (result.available) {
      setEstimatedWaitTime(result.estimatedWaitTime);
      setAvailableDriverCount(result.count);
    } else {
      Toast.show({
        type: 'info',
        text1: 'Limited Availability',
        text2: result.message || 'Few drivers available',
      });
    }
  } catch (error) {
    console.error('Availability check error:', error);
  }
};

// ============================================================================
// 8. NOTIFICATION SERVICE INTEGRATION
// ============================================================================

// In App.js or main navigation:
import notificationService from '../services/notificationService';

useEffect(() => {
  // Initialize notifications
  const initNotifications = async () => {
    const initialized = await notificationService.initialize();
    
    if (initialized) {
      // Subscribe to notification updates
      const unsubscribe = notificationService.subscribe((notification) => {
        console.log('New notification:', notification);
        
        // Show local notification or update UI
        Toast.show({
          type: 'info',
          text1: notification.title,
          text2: notification.body,
        });
      });
      
      return unsubscribe;
    }
  };
  
  const cleanup = initNotifications();
  
  return () => {
    if (cleanup) cleanup();
  };
}, []);

// ============================================================================
// 9. COMPANY SERVICE INTEGRATION
// ============================================================================

// In CompanyComparisonScreen.js:
import { getCompaniesInZone, getMultiCompanyPricing } from '../services/companyService';

const loadCompanyPricing = async () => {
  setIsLoading(true);
  try {
    // Get companies in zone
    const companiesResult = await getCompaniesInZone(pickup);
    
    if (companiesResult.success && companiesResult.companies.length > 0) {
      // Get pricing from all companies
      const pricingResult = await getMultiCompanyPricing({
        pickup,
        destination,
        distance: routeData.distance,
        duration: routeData.duration,
        requirements,
      });
      
      if (pricingResult.success) {
        setPricing(pricingResult.pricing);
      }
    } else {
      Toast.show({
        type: 'info',
        text1: 'No Companies Available',
        text2: 'No taxi companies service this area',
      });
    }
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Error',
      text2: 'Failed to load pricing',
    });
  } finally {
    setIsLoading(false);
  }
};

// ============================================================================
// COMPLETE RIDE BOOKING FLOW EXAMPLE
// ============================================================================

const completeBookingFlow = async () => {
  // 1. Get current location
  const location = await locationService.getCurrentLocation();
  
  // 2. Get route with Google Directions
  const directions = await getDirections(pickup, destination);
  
  // 3. Check driver availability
  const availability = await driverService.checkDriverAvailability(requirements, location);
  
  // 4. Get multi-company pricing
  const pricing = await getMultiCompanyPricing({ pickup, destination, distance, duration, requirements });
  
  // 5. User selects company and confirms
  const rideResult = await createRide({
    pickup,
    destination,
    vehicleType,
    companyId: selectedCompany.id,
    requirements,
    paymentMethodId: selectedPaymentMethod.id,
  });
  
  // 6. Connect to Socket.IO for real-time updates
  await socketService.connect();
  await socketService.joinRoom(`ride-${rideResult.ride.id}`);
  
  // 7. Start location tracking
  await locationService.startTracking((location) => {
    socketService.updateLocation(location);
  });
  
  // 8. Navigate to tracking screen
  navigation.navigate('RideTracking', { rideId: rideResult.ride.id });
};

export default {
  // This file is for documentation purposes only
  // Copy the relevant functions to your actual screens
};
