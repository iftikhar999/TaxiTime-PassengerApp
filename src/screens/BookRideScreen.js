import React, { useState, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Keyboard,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import MapViewDirections from 'react-native-maps-directions';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as Animatable from 'react-native-animatable';
import Toast from 'react-native-toast-message';

import { colors, typography } from '../theme';
import { darkMapStyle } from '../config/mapStyles';
import { premiumSpacing, premiumBorderRadius, premiumColors } from '../theme/premium';
import AnimatedButton from '../components/AnimatedButton';
import RideOptionsSelector from '../components/RideOptionsSelector';
import LocationInput from '../components/LocationInput';
import PremiumBottomSheet from '../components/PremiumBottomSheet';
import RouteInfoCard from '../components/RouteInfoCard';
import GlassCard from '../components/GlassCard';
import SectionHeader from '../components/SectionHeader';
import { getDirections } from '../services/rideService';
import { determineVehicleType } from '../services/companyService';
import locationService from '../services/locationService';

const GOOGLE_MAPS_API_KEY = 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA';
const { height } = Dimensions.get('window');

const BookRideScreen = ({ navigation }) => {
  const [pickup, setPickup] = useState(null);
  const [destination, setDestination] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [passengers, setPassengers] = useState(1);
  const [bags, setBags] = useState(0);
  const [wheelchair, setWheelchair] = useState(false);
  const [towService, setTowService] = useState(false);
  const [routeInfo, setRouteInfo] = useState(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [bottomSheetHeight, setBottomSheetHeight] = useState(height * 0.5);
  const mapRef = useRef(null);

  useEffect(() => {
    getCurrentLocation();
  }, []);

  useEffect(() => {
    if (pickup && destination) {
      fetchRoute();
    } else {
      setRouteInfo(null);
    }
  }, [pickup, destination]);

  const getCurrentLocation = async () => {
    setIsLoadingLocation(true);
    try {
      const location = await locationService.getCurrentLocation();
      setCurrentLocation(location);
      setPickup({ ...location, address: 'Current Location' });
      
      if (mapRef.current) {
        mapRef.current.animateToRegion({
          ...location,
          latitudeDelta: 0.0922,
          longitudeDelta: 0.0421,
        }, 1000);
      }
    } catch (error) {
      console.log('Location error:', error);
      Toast.show({
        type: 'error',
        text1: 'Location Error',
        text2: error.message || 'Unable to get your current location',
      });
    } finally {
      setIsLoadingLocation(false);
    }
  };

  const fetchRoute = async () => {
    if (!pickup || !destination) return;
    setIsLoadingRoute(true);
    try {
      const directions = await getDirections(pickup, destination);
      setRouteInfo(directions);
      if (mapRef.current) {
        mapRef.current.fitToCoordinates([pickup, destination], {
          edgePadding: {
            top: 100,
            right: 50,
            bottom: bottomSheetHeight + 50,
            left: 50,
          },
          animated: true,
        });
      }
    } catch (error) {
      console.error('Route fetch error:', error);
      Toast.show({
        type: 'error',
        text1: 'Route Error',
        text2: 'Unable to calculate route.',
      });
    } finally {
      setIsLoadingRoute(false);
    }
  };

  const handleRecenter = () => {
    if (currentLocation && mapRef.current) {
      mapRef.current.animateToRegion({
        ...currentLocation,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      }, 1000);
    }
  };

  const handleViewCompanies = () => {
    if (!pickup || !destination || !routeInfo) {
      Toast.show({
        type: 'error',
        text1: 'Missing Information',
        text2: 'Please complete all fields',
      });
      return;
    }

    navigation.navigate('CompanyComparison', {
      routeData: {
        pickup,
        destination,
        distance: routeInfo.distanceValue / 1000,
        duration: Math.ceil(routeInfo.durationValue / 60),
        requirements: {
          passengers,
          bags,
          wheelchair,
          towService,
        },
      },
    });
  };

  const getVehicleTypeDisplay = () => {
    const vehicleType = determineVehicleType({
      passengers,
      bags,
      wheelchair,
      towService,
    });
    const names = {
      tow: 'Tow Truck',
      accessible: 'Accessible Vehicle',
      van: 'Van',
      sedan: 'Sedan',
      economy: 'Economy',
    };
    return names[vehicleType] || 'Standard';
  };

  const getVehicleIcon = () => {
    const vehicleType = determineVehicleType({
      passengers,
      bags,
      wheelchair,
      towService,
    });
    const icons = {
      tow: 'local-shipping',
      accessible: 'accessible',
      van: 'airport-shuttle',
      sedan: 'directions-car',
      economy: 'directions-car',
    };
    return icons[vehicleType] || 'directions-car';
  };

  const canProceed = pickup && destination && routeInfo && !isLoadingRoute;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        customMapStyle={darkMapStyle}
        initialRegion={{
          latitude: currentLocation?.latitude || 51.5074,
          longitude: currentLocation?.longitude || -0.1278,
          latitudeDelta: 0.0922,
          longitudeDelta: 0.0421,
        }}
        showsUserLocation
        showsMyLocationButton={false}
        onPress={Keyboard.dismiss}
      >
        {pickup && (
          <Marker coordinate={pickup}>
            <View style={styles.markerContainer}>
              <View style={[styles.marker, styles.pickupMarker]}>
                <Icon name="my-location" size={18} color="#fff" />
              </View>
            </View>
          </Marker>
        )}
        {destination && (
          <Marker coordinate={destination}>
            <View style={styles.markerContainer}>
              <View style={[styles.marker, styles.destinationMarker]}>
                <Icon name="place" size={20} color="#fff" />
              </View>
            </View>
          </Marker>
        )}
        {pickup && destination && (
          <MapViewDirections
            origin={pickup}
            destination={destination}
            apikey={GOOGLE_MAPS_API_KEY}
            strokeWidth={4}
            strokeColor={colors.secondary}
            optimizeWaypoints
            onError={(error) => console.log('Directions error:', error)}
          />
        )}
      </MapView>

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Book a Ride</Text>
        <TouchableOpacity
          style={styles.recenterButton}
          onPress={handleRecenter}
        >
          <Icon name="my-location" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <PremiumBottomSheet
        initialHeight={height * 0.5}
        maxHeight={height * 0.85}
        minHeight={200}
        onHeightChange={setBottomSheetHeight}
        blur
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animatable.View animation="fadeInUp" duration={600} delay={100}>
            <SectionHeader title="Trip Details" icon="place" />
            <View style={styles.locationInputsContainer}>
              <LocationInput
                icon="my-location"
                placeholder="Pickup Location"
                value={pickup?.address}
                onLocationSelect={(data) => setPickup({
                  latitude: data.latitude,
                  longitude: data.longitude,
                  address: data.address,
                })}
                apiKey={GOOGLE_MAPS_API_KEY}
              />
              <View style={styles.locationDivider}>
                <View style={styles.dividerLine} />
              </View>
              <LocationInput
                icon="place"
                placeholder="Where to?"
                value={destination?.address}
                onLocationSelect={(data) => setDestination({
                  latitude: data.latitude,
                  longitude: data.longitude,
                  address: data.address,
                })}
                apiKey={GOOGLE_MAPS_API_KEY}
              />
            </View>
          </Animatable.View>

          {routeInfo && (
            <Animatable.View animation="fadeInUp" duration={600} delay={200}>
              <RouteInfoCard
                distance={routeInfo.distance}
                duration={routeInfo.duration}
                loading={isLoadingRoute}
              />
            </Animatable.View>
          )}

          <Animatable.View animation="fadeInUp" duration={600} delay={300}>
            <SectionHeader
              title="Ride Requirements"
              subtitle="Tell us what you need"
              icon="tune"
            />
            <RideOptionsSelector
              passengers={passengers}
              bags={bags}
              wheelchair={wheelchair}
              towService={towService}
              onPassengersChange={setPassengers}
              onBagsChange={setBags}
              onWheelchairChange={setWheelchair}
              onTowServiceChange={setTowService}
            />
          </Animatable.View>

          <Animatable.View animation="fadeInUp" duration={600} delay={400}>
            <GlassCard elevation="md" style={styles.vehicleTypeCard}>
              <View style={styles.vehicleTypeContent}>
                <View style={styles.vehicleIconContainer}>
                  <Icon
                    name={getVehicleIcon()}
                    size={28}
                    color={colors.secondary}
                  />
                </View>
                <View style={styles.vehicleTypeInfo}>
                  <Text style={styles.vehicleTypeLabel}>
                    Recommended Vehicle
                  </Text>
                  <Text style={styles.vehicleTypeName}>
                    {getVehicleTypeDisplay()}
                  </Text>
                </View>
                <Icon name="check-circle" size={24} color={colors.secondary} />
              </View>
            </GlassCard>
          </Animatable.View>

          <Animatable.View animation="fadeInUp" duration={600} delay={500}>
            <AnimatedButton
              title="View Available Companies"
              onPress={handleViewCompanies}
              variant="primary"
              size="large"
              icon="store"
              disabled={!canProceed}
              style={styles.viewCompaniesButton}
            />
          </Animatable.View>

          <Animatable.View animation="fadeIn" duration={600} delay={600}>
            <View style={styles.infoContainer}>
              <Icon
                name="info-outline"
                size={16}
                color={colors.text.secondary}
              />
              <Text style={styles.infoText}>
                We'll show you pricing from all available companies in your area
              </Text>
            </View>
          </Animatable.View>
        </ScrollView>
      </PremiumBottomSheet>

      <Toast />
    </SafeAreaView>
  );
};

BookRideScreen.propTypes = {
  navigation: PropTypes.shape({
    navigate: PropTypes.func.isRequired,
    goBack: PropTypes.func.isRequired,
  }).isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: premiumSpacing.md,
    paddingTop: premiumSpacing.md,
    paddingBottom: premiumSpacing.sm,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.h2,
    color: '#fff',
    fontWeight: '700',
  },
  recenterButton: {
    width: 44,
    height: 44,
    borderRadius: premiumBorderRadius.full,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerContainer: {
    alignItems: 'center',
  },
  marker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  pickupMarker: {
    backgroundColor: colors.secondary,
  },
  destinationMarker: {
    backgroundColor: colors.error,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: premiumSpacing.md,
    paddingBottom: premiumSpacing.xl,
  },
  locationInputsContainer: {
    marginTop: premiumSpacing.sm,
    marginBottom: premiumSpacing.md,
  },
  locationDivider: {
    height: 32,
    marginLeft: 42,
    justifyContent: 'center',
  },
  dividerLine: {
    width: 2,
    height: 24,
    backgroundColor: premiumColors.glassDark.border,
    marginLeft: 9,
  },
  vehicleTypeCard: {
    marginTop: premiumSpacing.sm,
    marginBottom: premiumSpacing.md,
  },
  vehicleTypeContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vehicleIconContainer: {
    width: 56,
    height: 56,
    borderRadius: premiumBorderRadius.lg,
    backgroundColor: premiumColors.glassDark.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: premiumSpacing.md,
  },
  vehicleTypeInfo: {
    flex: 1,
  },
  vehicleTypeLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  vehicleTypeName: {
    ...typography.h3,
    color: colors.text.primary,
    fontWeight: '700',
  },
  viewCompaniesButton: {
    marginTop: premiumSpacing.md,
  },
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: premiumColors.glassDark.background,
    padding: premiumSpacing.sm,
    borderRadius: premiumBorderRadius.md,
    marginTop: premiumSpacing.md,
  },
  infoText: {
    ...typography.caption,
    color: colors.text.secondary,
    marginLeft: premiumSpacing.xs,
    flex: 1,
  },
});

export default BookRideScreen;
