import React, { useEffect, useState, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  StatusBar,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import MapViewDirections from 'react-native-maps-directions';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import { useRideStore } from '../store/rideStore';
import socketService from '../services/socketService';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import { GOOGLE_MAPS_API_KEY } from '../config/maps';
import { SOCKET_EVENTS } from '../config/api';

const RideTrackingScreen = ({ navigation }) => {
  const { currentRide, updateRide } = useRideStore();
  const [driverLocation, setDriverLocation] = useState(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!currentRide) {
      navigation.goBack();
      return;
    }

    // Connect to socket
    socketService.connect();
    
    // Join ride room
    socketService.joinRideRoom(currentRide.id);

    // Subscribe to ride events
    const unsubscribeStatus = socketService.on(SOCKET_EVENTS.RIDE.STATUS_CHANGED, (data) => {
      console.log('Ride status changed:', data);
      if (data.rideId === currentRide.id) {
        updateRide({ ...currentRide, status: data.status });
        
        if (data.status === 'completed') {
          // Navigate to rating screen
          navigation.replace('RideRating', { rideId: currentRide.id });
        } else if (data.status === 'cancelled') {
          Alert.alert('Ride Cancelled', 'Your ride has been cancelled.');
          navigation.goBack();
        }
      }
    });

    const unsubscribeDriver = socketService.on(SOCKET_EVENTS.RIDE.DRIVER_ASSIGNED, (data) => {
      console.log('Driver assigned:', data);
      if (data.rideId === currentRide.id) {
        updateRide({ ...currentRide, driver: data.driver });
      }
    });

    const unsubscribeLocation = socketService.on('driver:location:update', (data) => {
      console.log('Driver location update:', data);
      if (data.rideId === currentRide.id) {
        setDriverLocation({
          latitude: data.location.latitude,
          longitude: data.location.longitude,
        });
      }
    });

    const unsubscribeStarted = socketService.on(SOCKET_EVENTS.RIDE.STARTED, (data) => {
      console.log('Ride started:', data);
      if (data.rideId === currentRide.id) {
        updateRide({ ...currentRide, status: 'in_progress' });
      }
    });

    const unsubscribeArrived = socketService.on(SOCKET_EVENTS.RIDE.DRIVER_ARRIVED, (data) => {
      console.log('Driver arrived:', data);
      if (data.rideId === currentRide.id) {
        updateRide({ ...currentRide, status: 'driver_arrived' });
        Alert.alert('Driver Arrived', 'Your driver has arrived at the pickup location!');
      }
    });

    // Cleanup on unmount
    return () => {
      unsubscribeStatus();
      unsubscribeDriver();
      unsubscribeLocation();
      unsubscribeStarted();
      unsubscribeArrived();
      socketService.leaveRideRoom(currentRide.id);
    };
  }, [currentRide, navigation, updateRide]);

  // Auto-fit map to show driver and pickup location
  useEffect(() => {
    if (mapRef.current && driverLocation && currentRide) {
      const coordinates = [driverLocation, currentRide.pickup];
      mapRef.current.fitToCoordinates(coordinates, {
        edgePadding: { top: 100, right: 50, bottom: 400, left: 50 },
        animated: true,
      });
    }
  }, [driverLocation, currentRide]);

  const handleCancelRide = () => {
    Alert.alert(
      'Cancel Ride',
      'Are you sure you want to cancel this ride? A cancellation fee may apply.',
      [
        { text: 'Keep Ride', style: 'cancel' },
        {
          text: 'Cancel Ride',
          style: 'destructive',
          onPress: () => {
            if (currentRide) {
              socketService.cancelRide(currentRide.id, 'Passenger cancelled');
              navigation.goBack();
            }
          },
        },
      ]
    );
  };

  const handleCallDriver = () => {
    if (currentRide?.driver) {
      Alert.alert('Call Driver', `Calling ${currentRide.driver.name}...`);
    }
  };

  const handleMessageDriver = () => {
    if (currentRide?.driver) {
      navigation.navigate('Chat', { driverId: currentRide.driver.id });
    }
  };

  if (!currentRide) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyState}>
          <Icon name="error-outline" size={64} color={colors.textSecondary} />
          <Text style={styles.emptyText}>No active ride found</Text>
          <TouchableOpacity
            style={styles.emptyButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.emptyButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const getStatusText = () => {
    switch (currentRide.status) {
      case 'pending':
        return 'Finding you a driver...';
      case 'accepted':
        return 'Driver accepted!';
      case 'driver_assigned':
        return 'Driver is on the way';
      case 'driver_arrived':
        return 'Driver has arrived!';
      case 'in_progress':
        return 'En route to destination';
      case 'completed':
        return 'Ride completed';
      default:
        return 'Processing...';
    }
  };

  const getETA = () => {
    if (currentRide.eta) {
      return currentRide.eta;
    }
    return '5 min';
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" />
      
      {/* Map */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        showsUserLocation
        showsMyLocationButton={false}
        initialRegion={{
          latitude: currentRide.pickup.latitude,
          longitude: currentRide.pickup.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
      >
        {/* Pickup Marker */}
        <Marker
          coordinate={currentRide.pickup}
          title="Pickup"
          pinColor={colors.success}
        />

        {/* Dropoff Marker */}
        <Marker
          coordinate={currentRide.dropoff}
          title="Destination"
          pinColor={colors.danger}
        />

        {/* Driver Marker */}
        {driverLocation && (
          <Marker coordinate={driverLocation}>
            <View style={styles.driverMarker}>
              <Icon name="local-taxi" size={24} color={colors.surface} />
            </View>
          </Marker>
        )}

        {/* Route */}
        {driverLocation && (
          <MapViewDirections
            origin={driverLocation}
            destination={currentRide.pickup}
            apikey={GOOGLE_MAPS_API_KEY}
            strokeWidth={4}
            strokeColor={colors.primary}
            optimizeWaypoints
          />
        )}
      </MapView>

      {/* Bottom Sheet */}
      <Animatable.View
        animation="slideInUp"
        duration={600}
        style={styles.bottomSheet}
      >
        <View style={styles.handle} />
        
        {/* ETA */}
        <Text style={styles.etaText}>Arriving in {getETA()}</Text>
        <Text style={styles.statusText}>{getStatusText()}</Text>

        {/* Driver Info */}
        {currentRide.driver && (
          <View style={styles.driverSection}>
            <Image
              source={{ uri: currentRide.driver.avatar || 'https://i.pravatar.cc/150?u=driver' }}
              style={styles.driverAvatar}
            />
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{currentRide.driver.name}</Text>
              <View style={styles.ratingRow}>
                <Icon name="star" size={16} color={colors.warning} />
                <Text style={styles.driverRating}>
                  {currentRide.driver.rating?.toFixed(1) || '5.0'}
                </Text>
              </View>
              <Text style={styles.vehicleText}>
                {currentRide.driver.vehicle?.make} {currentRide.driver.vehicle?.model}
              </Text>
              <Text style={styles.licensePlate}>
                {currentRide.driver.vehicle?.licensePlate || 'ABC 123'}
              </Text>
            </View>
            
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={handleCallDriver}
              >
                <Icon name="call" size={24} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={handleMessageDriver}
              >
                <Icon name="message" size={24} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Cancel Button */}
        {['pending', 'accepted', 'driver_assigned'].includes(currentRide.status) && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancelRide}
          >
            <Text style={styles.cancelButtonText}>Cancel Ride</Text>
          </TouchableOpacity>
        )}
      </Animatable.View>
    </SafeAreaView>
  );
};

RideTrackingScreen.propTypes = {
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  driverMarker: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
    padding: spacing.sm,
    borderWidth: 3,
    borderColor: colors.surface,
    ...shadows.md,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
    ...shadows.xl,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: borderRadius.sm,
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  etaText: {
    ...typography.h1,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  statusText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  driverSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
  },
  driverAvatar: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.full,
    marginRight: spacing.md,
  },
  driverInfo: {
    flex: 1,
  },
  driverName: {
    ...typography.h3,
    marginBottom: spacing.xs,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  driverRating: {
    ...typography.body,
    marginLeft: spacing.xs,
    fontWeight: '600',
  },
  vehicleText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  licensePlate: {
    ...typography.caption,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconButton: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.full,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelButton: {
    backgroundColor: colors.danger,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  cancelButtonText: {
    ...typography.button,
    color: colors.surface,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    ...typography.h3,
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
    color: colors.textSecondary,
  },
  emptyButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.md,
  },
  emptyButtonText: {
    ...typography.button,
    color: colors.surface,
  },
});

export default RideTrackingScreen;