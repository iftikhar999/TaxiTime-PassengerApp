import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  PermissionsAndroid,
  Dimensions,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import { darkMapStyle } from '../config/mapStyles';
import Card from '../components/Card';

const { width, height } = Dimensions.get('window');
const ASPECT_RATIO = width / height;
const LATITUDE_DELTA = 0.0922;
const LONGITUDE_DELTA = LATITUDE_DELTA * ASPECT_RATIO;

const HomeScreen = ({ navigation }) => {
  const [currentLocation, setCurrentLocation] = useState(null);
  const [nearbyDrivers, setNearbyDrivers] = useState([]);
  const mapRef = useRef(null);

  useEffect(() => {
    requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'A&B Taxi needs access to your location.',
            buttonPositive: 'OK',
          }
        );
        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          getCurrentLocation();
        } else {
          // Handle permission denied
        }
      } else {
        getCurrentLocation();
      }
    } catch (err) {
      console.warn(err);
    }
  };

  const getCurrentLocation = () => {
    Geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const region = {
          latitude,
          longitude,
          latitudeDelta: LATITUDE_DELTA,
          longitudeDelta: LONGITUDE_DELTA,
        };
        setCurrentLocation(region);
        mapRef.current?.animateToRegion(region, 1000);
        generateNearbyDrivers(latitude, longitude);
      },
      (error) => {
        console.log(error);
        // Set a default location
        const defaultRegion = {
          latitude: 51.5074,
          longitude: -0.1278,
          latitudeDelta: LATITUDE_DELTA,
          longitudeDelta: LONGITUDE_DELTA,
        };
        setCurrentLocation(defaultRegion);
        generateNearbyDrivers(defaultRegion.latitude, defaultRegion.longitude);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  };

  const generateNearbyDrivers = (lat, lng) => {
    const drivers = Array.from({ length: 8 }, (_, i) => ({
      id: i,
      latitude: lat + (Math.random() - 0.5) * 0.05,
      longitude: lng + (Math.random() - 0.5) * 0.05,
    }));
    setNearbyDrivers(drivers);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        initialRegion={currentLocation}
        showsUserLocation
        showsMyLocationButton={false}
        customMapStyle={darkMapStyle}
      >
        {nearbyDrivers.map((driver) => (
          <Marker key={driver.id} coordinate={driver}>
            <View style={styles.driverMarker}>
              <Icon name="local-taxi" size={24} color={colors.primary} />
            </View>
          </Marker>
        ))}
      </MapView>

      <View style={styles.header}>
        <TouchableOpacity style={styles.menuButton}>
          <Icon name="menu" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>AB Taxi</Text>
        <TouchableOpacity style={styles.profileButton}>
          <Icon name="person" size={28} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.bottomContainer}>
        <Card style={styles.rideCard}>
          <Text style={styles.rideCardTitle}>Where to?</Text>
          <TouchableOpacity
            style={styles.searchContainer}
            onPress={() => navigation.navigate('BookRide')}
          >
            <Icon
              name="search"
              size={24}
              color={colors.textSecondary}
              style={styles.searchIcon}
            />
            <Text style={styles.searchText}>Enter destination</Text>
          </TouchableOpacity>
          <View style={styles.savedPlacesContainer}>
            <TouchableOpacity style={styles.savedPlace}>
              <Icon name="home" size={24} color={colors.primary} />
              <Text style={styles.savedPlaceText}>Home</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.savedPlace}>
              <Icon name="work" size={24} color={colors.primary} />
              <Text style={styles.savedPlaceText}>Work</Text>
            </TouchableOpacity>
          </View>
        </Card>
      </View>
    </SafeAreaView>
  );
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
    top: Platform.OS === 'android' ? StatusBar.currentHeight + 10 : 50,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  menuButton: {
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: borderRadius.full,
    ...shadows.md,
  },
  profileButton: {
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: borderRadius.full,
    ...shadows.md,
  },
  headerTitle: {
    ...typography.h4,
    color: colors.text,
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.md,
  },
  rideCard: {
    padding: spacing.lg,
  },
  rideCardTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundDark,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  savedPlacesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  savedPlace: {
    alignItems: 'center',
  },
  savedPlaceText: {
    ...typography.caption,
    color: colors.text,
    marginTop: spacing.xs,
  },
  driverMarker: {
    backgroundColor: colors.surface,
    padding: 6,
    borderRadius: 18,
    ...shadows.sm,
  },
});

const mapStyle = [
  // Custom map style from https://snazzymaps.com/
];

export default HomeScreen;