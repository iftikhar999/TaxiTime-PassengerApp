import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  PermissionsAndroid,
  ActivityIndicator,
  ScrollView,
  StatusBar,
  Animated,
  AppState,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {SafeAreaView} from 'react-native-safe-area-context';
import Geolocation from '@react-native-community/geolocation';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../../theme';
import {useAuthStore} from '../../store/authStore';
import apiClient from '../../services/apiClient';
import {API_ENDPOINTS} from '../../config/api';
import {cacheGet, cacheSet, cacheKey} from '../../services/geocodeCache';
import {setPickerCallback} from '../../services/pickerBridge';
import {getRecentLocations, RecentLocation} from '../../services/recentLocations';

type SavedPlace = {id: string; name?: string; label: string; address: string; latitude?: number; longitude?: number};
type RecentPlace = {address: string; detail: string; lat: number; lng: number};

// Great-circle distance in km — used only to sanity-filter recent places so
// legacy test data from other markets doesn't show up as a "recent" destination.
const roughKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Qatar / Doha default — only used as a visual placeholder while we wait for
// the real GPS fix. Replaced by the user's actual position as soon as it lands.
const DEFAULT_REGION = {
  latitude: 25.2854,
  longitude: 51.5310,
  latitudeDelta: 0.025,
  longitudeDelta: 0.025,
};

export const HomeScreen = ({navigation, route}: any) => {
  const user = useAuthStore(s => s.user);
  const [activeRide, setActiveRide] = useState<any>(null);
  // Active food orders banner — pulled from /food-orders/active so the
  // user can jump back into the tracking screen from anywhere on Home.
  const [activeFoodOrders, setActiveFoodOrders] = useState<any[]>([]);
  // Pull-to-refresh state. Triggers a parallel refresh of every data
  // source the home screen renders so the user can yank fresh data
  // without backgrounding the app.
  const [refreshing, setRefreshing] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<{latitude: number; longitude: number} | null>(null);
  const [currentAddress, setCurrentAddress] = useState<string>('');
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [recentPlaces, setRecentPlaces] = useState<RecentPlace[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mapReady, setMapReady] = useState(false);
  const [locating, setLocating] = useState(true);
  const [locationDenied, setLocationDenied] = useState(false);
  // Schedule-for-later flow now collects the pickup time HERE, before the
  // user even picks pickup/dropoff. This was previously deferred to the
  // BookingConfirmation screen at the very end, which surprised passengers
  // who expected to commit to a time first and then plan the trip around
  // it. Selected time is forwarded through LocationPicker → RideRequirements
  // → BookingConfirmation as `scheduledAt`.
  //
  // Two-step picker: the bottom sheet shows a date pill + a time pill that
  // each open the platform-native @react-native-community/datetimepicker
  // when tapped. Internal state tracks the in-progress selection until the
  // user hits Confirm.
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState<Date>(() => {
    // Default to ~30 minutes from now, rounded down to the next 5 minutes.
    const d = new Date(Date.now() + 30 * 60 * 1000);
    d.setSeconds(0, 0);
    d.setMinutes(Math.floor(d.getMinutes() / 5) * 5);
    return d;
  });
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);

  // `pickupLocation` / `pickupAddress` drive the PICKUP row. They start out
  // tracking GPS (`currentLocation`) but decouple as soon as the user either
  // drags the map or picks a different pickup via LocationPicker. The blue
  // dot on the map still shows the real GPS position.
  const [pickupLocation, setPickupLocation] = useState<{latitude: number; longitude: number} | null>(null);
  const [pickupAddress, setPickupAddress] = useState<string>('');
  const [pickupGeocoding, setPickupGeocoding] = useState(false);

  // Actual measured height of the bottom sheet. Drives both mapPadding.bottom
  // (so the map's reported center = visible center) AND the pin wrap's bottom
  // inset (so the pin is drawn at that same visible center). Defaults to a
  // best-guess height until onLayout fires.
  const [sheetHeight, setSheetHeight] = useState(340);

  // Platform-wide service kill-switches set by super-admin. Default to
  // all-on so a network blip doesn't accidentally hide every pill. Only
  // services explicitly returned as `false` get hidden.
  const [enabledServices, setEnabledServices] = useState<{TAXI:boolean;FOOD:boolean;DELIVERY:boolean;COURIER:boolean}>({
    TAXI: true, FOOD: true, DELIVERY: true, COURIER: true,
  });

  // Stub ref kept for the handful of legacy `mapRef.current?.animateToRegion`
  // calls that still fire in onPick callbacks. With the map removed these
  // become no-ops — a future pass can rip them out entirely.
  const mapRef = useRef<{animateToRegion: (r: any, d?: number) => void} | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const hasInitialFixRef = useRef(false);
  const hasAnimatedInitialRef = useRef(false);
  const skipNextRegionChangeRef = useRef(true); // swallow the very first onRegionChangeComplete that fires on mount
  const pickupGeocodeDebounceRef = useRef<any>(null);
  const userOverrodePickupRef = useRef(false); // once true, GPS updates no longer yank the pickup
  const headerFade = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const pinLift = useRef(new Animated.Value(0)).current;

  const greeting =
    new Date().getHours() < 12 ? 'Good morning'
      : new Date().getHours() < 18 ? 'Good afternoon'
      : 'Good evening';
  const firstName = user?.firstName || 'there';
  const firstInitial = (firstName[0] || 'R').toUpperCase();

  useEffect(() => {
    requestLocationPermission();
    checkActiveRide();
    loadActiveFoodOrders();
    loadSavedPlaces();
    // loadRecentRides runs in its own effect so it re-filters against
    // currentLocation once GPS settles.
    loadNotifications();
    loadEnabledServices();
    // Re-poll active food orders every 20s while Home is mounted —
    // cheap query and keeps the banner status fresh as the merchant
    // accepts / driver picks up. Cleanup runs alongside the existing
    // AppState + watchPosition cleanup further down.
    const foodPoll = setInterval(loadActiveFoodOrders, 20_000);
    // Fade the header in after mount so it doesn't feel jumpy
    Animated.timing(headerFade, {toValue: 1, duration: 350, useNativeDriver: true}).start();

    // Infinite pulse on the pin's ground ring — subtle attention magnet
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {toValue: 1, duration: 1600, useNativeDriver: true}),
        Animated.timing(pulseAnim, {toValue: 0, duration: 0, useNativeDriver: true}),
      ]),
    ).start();

    // Re-check permission when app returns from background (user may have
    // flipped location on in Settings without restarting the app). Also
    // re-fetch the platform service kill-switches + active food orders
    // so the home screen reflects any super-admin changes that landed
    // while the app was backgrounded — closes the "I disabled food but
    // it still shows" gap when the user returns to the app.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        if (locationDenied) requestLocationPermission();
        loadEnabledServices();
        loadActiveFoodOrders();
      }
    });
    return () => {
      sub.remove();
      clearInterval(foodPoll);
      if (watchIdRef.current !== null) {
        Geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reload recent rides whenever currentLocation changes so we can filter
  // legacy test data from other markets (see bug in loadRecentRides).
  useEffect(() => {
    loadRecentRides();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLocation?.latitude, currentLocation?.longitude]);

  // Refetch saved places and recents every time the user lands back on Home
  // — not just on the first mount. Without this, adding a new saved place
  // in SavedPlacesScreen wouldn't show up in the home chip strip until the
  // user closed and reopened the app. Same goes for the recents list, which
  // grows whenever the user confirms a pickup or dropoff on the picker.
  useFocusEffect(
    useCallback(() => {
      loadSavedPlaces();
      loadRecentRides();
      // Also re-fetch the platform service kill-switch state every
      // time Home gains focus — the user may have come back from a
      // checkout failure caused by a service that was just disabled,
      // or simply reopened the app after the super-admin made a
      // change. Cheap GET, no auth required.
      loadEnabledServices();
      loadActiveFoodOrders();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // ScheduledRidesScreen → "Book a scheduled ride" button hops here with
  // {openSchedule:true} so we pop the date/time sheet immediately. Clear
  // the param once consumed so navigating back later doesn't re-open it.
  useEffect(() => {
    if (route?.params?.openSchedule) {
      setScheduleModalOpen(true);
      navigation.setParams({openSchedule: undefined});
    }
  }, [route?.params?.openSchedule, navigation]);

  // Force the camera to our intended region. `initialRegion` is flaky on
  // Android Google Maps (often lost on first render), so we animate explicitly
  // with retries. We try 3 times at 300ms intervals so even if mapRef isn't
  // wired yet on the first tick we'll catch it.
  const forceCameraToTarget = (target: {latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number}) => {
    let attempts = 0;
    const tryAnimate = () => {
      attempts++;
      if (mapRef.current) {
        skipNextRegionChangeRef.current = true;
        mapRef.current.animateToRegion(target, 500);
        return;
      }
      if (attempts < 5) setTimeout(tryAnimate, 300);
    };
    tryAnimate();
  };

  useEffect(() => {
    if (!mapReady) return;
    // Only force the camera ONCE — on initial layout. Re-firing on every
    // GPS update would (a) yank the camera away from wherever the user has
    // panned to, and (b) swallow their drag gesture because each
    // programmatic move sets skipNextRegionChange=true.
    if (hasAnimatedInitialRef.current) return;
    const target = currentLocation
      ? {...currentLocation, latitudeDelta: 0.012, longitudeDelta: 0.012}
      : DEFAULT_REGION;
    forceCameraToTarget(target);
    if (currentLocation) hasAnimatedInitialRef.current = true;
  }, [mapReady, currentLocation]);

  const loadSavedPlaces = async () => {
    try {
      const res = await apiClient.get('/api/passenger/saved-places');
      const raw: SavedPlace[] = Array.isArray(res.data?.data) ? res.data.data : [];
      // Backend now filters malformed rows, but we belt-and-suspenders here
      // so an older backend version (without that filter) doesn't render
      // empty chips on the home screen. A usable saved place needs at
      // least a label/address AND coordinates we can navigate to on tap.
      const places = raw.filter(p =>
        p &&
        (p.label || p.address) &&
        Number.isFinite(Number(p.latitude)) &&
        Number.isFinite(Number(p.longitude))
      );
      setSavedPlaces(places);
    } catch (_err) {
      setSavedPlaces([]);
    }
  };

  const loadRecentRides = async () => {
    // Two sources flow into the home Recent strip:
    //   1. AsyncStorage list of locations the user has just confirmed in the
    //      LocationPicker (pickup OR dropoff). Newest-first, populated by
    //      services/recentLocations#addRecentLocation. Survives app restarts.
    //   2. Server-side ride history dropoffs — older trips that didn't go
    //      through the new local cache.
    // Local cache takes priority; ride history fills in below it.
    const refLat = currentLocation?.latitude;
    const refLng = currentLocation?.longitude;
    const inRange = (lat: number, lng: number) =>
      typeof refLat !== 'number' ||
      typeof refLng !== 'number' ||
      roughKm(refLat, refLng, lat, lng) <= 200;

    const seen = new Set<string>();
    const dedupKey = (lat: number, lng: number) =>
      `${lat.toFixed(4)}:${lng.toFixed(4)}`;
    const recents: RecentPlace[] = [];

    // 1. local recents
    let localRecents: RecentLocation[] = [];
    try {
      localRecents = await getRecentLocations();
    } catch (_err) { /* fall through */ }
    for (const r of localRecents) {
      if (!inRange(r.latitude, r.longitude)) continue;
      const k = dedupKey(r.latitude, r.longitude);
      if (seen.has(k)) continue;
      seen.add(k);
      recents.push({
        address: r.address.split(',')[0] || r.address,
        detail: r.address,
        lat: r.latitude,
        lng: r.longitude,
      });
      if (recents.length >= 5) break;
    }

    // 2. ride history — same 200km filter to keep legacy test data
    //    (Sydney / Auckland) out of a Doha user's recent strip.
    if (recents.length < 5) {
      try {
        const res = await apiClient.get('/api/passenger/rides/history', {params: {limit: 25}});
        const rides = Array.isArray(res.data?.data) ? res.data.data : [];
        for (const r of rides) {
          if (recents.length >= 5) break;
          const addr = r.dropoffAddress;
          const lat = r.dropoffLatitude;
          const lng = r.dropoffLongitude;
          if (!addr || typeof lat !== 'number' || typeof lng !== 'number') continue;
          if (!inRange(lat, lng)) continue;
          const k = dedupKey(lat, lng);
          if (seen.has(k)) continue;
          seen.add(k);
          recents.push({
            address: addr.split(',')[0] || addr,
            detail: addr,
            lat,
            lng,
          });
        }
      } catch (_err) { /* fall through */ }
    }

    setRecentPlaces(recents);
  };

  const loadNotifications = async () => {
    try {
      const res = await apiClient.get('/api/notifications', {params: {unreadOnly: 'true', limit: 1}});
      setUnreadCount(Number(res.data?.unreadCount || 0));
    } catch (_err) {
      setUnreadCount(0);
    }
  };

  /** Fetch active food orders so the home banner can deep-link the
   *  user back into the tracking screen. Failures are silent — the
   *  banner just doesn't render. */
  const loadActiveFoodOrders = async () => {
    try {
      const res = await apiClient.get('/api/passenger/food-orders/active');
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setActiveFoodOrders(list);
    } catch (_err) { /* silent */ }
  };

  /** Fetch the super-admin platform-wide service kill-switch state.
   *  On any failure leave the optimistic all-enabled default in place
   *  so a backend blip doesn't make the app look broken. */
  const loadEnabledServices = async () => {
    try {
      const res = await apiClient.get('/api/public/platform-services');
      const data = res.data?.data;
      if (data && typeof data === 'object') {
        setEnabledServices((prev) => ({
          TAXI:     data.TAXI     !== false,
          FOOD:     data.FOOD     !== false,
          DELIVERY: data.DELIVERY !== false,
          COURIER:  data.COURIER  !== false,
        }));
      }
    } catch (_err) { /* keep default all-enabled */ }
  };

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const ck = cacheKey.reverseGeocode(lat, lng);
      const hit = await cacheGet(ck);
      if (hit?.address) { setCurrentAddress(hit.address); return; }
      const res = await apiClient.get('/api/public/dispatch/reverse-geocode', {params: {lat, lng}});
      const addr = res.data?.data?.address || res.data?.address || '';
      if (addr) {
        setCurrentAddress(addr);
        cacheSet(ck, {address: addr}).catch(() => {});
      }
    } catch (_err) {
      /* fall through */
    }
  };

  /**
   * Reverse-geocode the PICKUP (which may be different from the GPS-reported
   * currentLocation once the user has dragged the map). Uses the same public
   * endpoint but writes to `pickupAddress`. Debounced from onRegionChangeComplete
   * so panning doesn't spam the API. Also hits the local cache first to avoid
   * re-hitting the backend for coords we've already resolved this session.
   */
  const reverseGeocodePickup = async (lat: number, lng: number) => {
    setPickupGeocoding(true);
    try {
      const ck = cacheKey.reverseGeocode(lat, lng);
      const hit = await cacheGet(ck);
      if (hit?.address) {
        setPickupAddress(hit.address);
        if (!userOverrodePickupRef.current) setCurrentAddress(hit.address);
        return;
      }
      const res = await apiClient.get('/api/public/dispatch/reverse-geocode', {params: {lat, lng}});
      const addr = res.data?.data?.address || res.data?.address || '';
      setPickupAddress(addr || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      if (!userOverrodePickupRef.current) setCurrentAddress(addr);
      if (addr) cacheSet(ck, {address: addr}).catch(() => {});
    } catch (_err) {
      setPickupAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    } finally {
      setPickupGeocoding(false);
    }
  };

  const handleRegionChangeComplete = (region: any) => {
    // Programmatic camera moves (forceCameraToTarget, resetPickupToGps, picked
    // location from LocationPicker) flip this flag so we don't misinterpret
    // them as a user drag. Without this guard the very first onRegionChangeComplete
    // on mount would mark userOverrodePickupRef=true and permanently disable
    // GPS->pickup sync.
    if (skipNextRegionChangeRef.current) {
      skipNextRegionChangeRef.current = false;
      const newLoc = {latitude: region.latitude, longitude: region.longitude};
      setPickupLocation(newLoc);
      if (pickupGeocodeDebounceRef.current) clearTimeout(pickupGeocodeDebounceRef.current);
      pickupGeocodeDebounceRef.current = setTimeout(() => {
        reverseGeocodePickup(newLoc.latitude, newLoc.longitude);
      }, 300);
      return;
    }

    // Ignore events that aren't meaningful movement (same lat/lng as last).
    const newLoc = {latitude: region.latitude, longitude: region.longitude};
    if (
      pickupLocation &&
      Math.abs(pickupLocation.latitude - newLoc.latitude) < 0.00001 &&
      Math.abs(pickupLocation.longitude - newLoc.longitude) < 0.00001
    ) {
      return;
    }
    userOverrodePickupRef.current = true;
    setPickupLocation(newLoc);
    if (pickupGeocodeDebounceRef.current) clearTimeout(pickupGeocodeDebounceRef.current);
    pickupGeocodeDebounceRef.current = setTimeout(() => {
      reverseGeocodePickup(newLoc.latitude, newLoc.longitude);
    }, 300);
  };

  /** Reset pickup back to the live GPS position (called when user taps the
   *  locate-me FAB or the "use current location" action). */
  const resetPickupToGps = () => {
    userOverrodePickupRef.current = false;
    if (currentLocation) {
      setPickupLocation(currentLocation);
      skipNextRegionChangeRef.current = true;
      mapRef.current?.animateToRegion(
        {...currentLocation, latitudeDelta: 0.012, longitudeDelta: 0.012},
        500,
      );
      reverseGeocodePickup(currentLocation.latitude, currentLocation.longitude);
    }
  };

  const requestLocationPermission = async () => {
    try {
      setLocating(true);
      if (Platform.OS === 'android') {
        // Ask for FINE first (precise). FINE implicitly grants COARSE on modern OS.
        const fine = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        if (fine !== PermissionsAndroid.RESULTS.GRANTED) {
          // Fall back to COARSE so we can at least show a rough area
          const coarse = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          );
          if (coarse !== PermissionsAndroid.RESULTS.GRANTED) {
            setLocating(false);
            setLocationDenied(true);
            return;
          }
        }
      }
      setLocationDenied(false);
      getCurrentLocation();
    } catch (err) {
      setLocating(false);
    }
  };

  const onLocationUpdate = (position: any) => {
    if (!position?.coords) return;
    const loc = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
    setCurrentLocation(loc);
    setLocating(false);

    // Until the user explicitly overrides the pickup (by dragging the map
    // or choosing one in LocationPicker), keep pickup in sync with GPS.
    if (!userOverrodePickupRef.current) {
      setPickupLocation(loc);
      if (!hasInitialFixRef.current) {
        hasInitialFixRef.current = true;
        setCurrentAddress('');
        setPickupAddress('');
        reverseGeocodePickup(loc.latitude, loc.longitude);
      }
    }
  };

  /**
   * Two-stage location strategy:
   *   1. Fast cached fix — max 5s, accepts a cached value up to 60s old so
   *      the map zooms in immediately instead of sitting on the placeholder.
   *   2. High-accuracy watch — continuous updates from GPS so the blue dot
   *      tracks the passenger as they move.
   * Previously we used a single getCurrentPosition() with enableHighAccuracy,
   * which can take 15-20s on a cold start and makes the app look broken.
   */
  const getCurrentLocation = () => {
    // Stage 1: fast + cached
    Geolocation.getCurrentPosition(
      onLocationUpdate,
      _error => {
        // If cached-fast fails we'll fall back to the watch below
      },
      {enableHighAccuracy: false, timeout: 5000, maximumAge: 60000},
    );

    // Stage 2: high-accuracy + continuous. Kick this off right away; whichever
    // returns first wins the first render. After that the watch keeps updating.
    if (watchIdRef.current !== null) {
      Geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = Geolocation.watchPosition(
      onLocationUpdate,
      _error => {
        // If everything fails, just give up gracefully
        setLocating(false);
      },
      {
        enableHighAccuracy: true,
        distanceFilter: 10, // only fire on 10m+ movement — saves battery
        interval: 5000,
        fastestInterval: 2000,
      },
    );
  };

  /** Open the OS settings page so the user can enable location. */
  const openLocationSettings = () => {
    try {
      Linking.openSettings();
    } catch (_) {
      Toast.show({type: 'info', text1: 'Open Settings → Apps → A&B Taxi → Permissions'});
    }
  };

  const checkActiveRide = async () => {
    try {
      const res = await apiClient.get(API_ENDPOINTS.RIDES.ACTIVE);
      if (res.data?.data) setActiveRide(res.data.data);
    } catch (_err) {
      setActiveRide(null);
    }
  };

  const recenterOnMe = () => {
    if (currentLocation && mapRef.current) {
      // Also reset pickup back to GPS (user tapped locate-me → they want to
      // pick up from wherever they're standing again)
      resetPickupToGps();
    } else if (locationDenied) {
      Toast.show({
        type: 'info',
        text1: 'Location needed',
        text2: 'Enable location in Settings to see your position',
      });
      openLocationSettings();
    } else {
      requestLocationPermission();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom','left','right']}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* ─── Header (no map behind it anymore — users pick pickup/dropoff via
           the LocationPicker screen where the live map lives) ─── */}
      <Animated.View style={[styles.topBar, {opacity: headerFade}]}>
        <View style={styles.greetingRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarInitial}>{firstInitial}</Text>
          </View>
          <View>
            <Text style={styles.greeting}>{greeting}</Text>
            <Text style={styles.userName} numberOfLines={1}>
              {firstName}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => navigation.navigate('Notifications')}
          activeOpacity={0.8}>
          <Icon name="notifications-none" size={22} color="#FFF" />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </Animated.View>

      {/* Location disabled banner — visible prompt to turn it on */}
      {locationDenied && (
        <TouchableOpacity
          style={styles.denyBanner}
          onPress={openLocationSettings}
          activeOpacity={0.8}>
          <Icon name="location-off" size={18} color={Colors.dark.error} />
          <Text style={styles.denyBannerText}>
            Location is off — tap to enable so we can show your position
          </Text>
          <Icon name="chevron-right" size={18} color={Colors.dark.textMuted} />
        </TouchableOpacity>
      )}

      {/* ─── Main content — scrolls if the saved-places / recent list grows
           past the viewport. Pull-to-refresh refetches every data source
           in parallel so the user can yank fresh data without leaving. ─── */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentInner}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              // Fire-and-forget the loaders — each one updates state on
              // its own as soon as it resolves. Awaiting Promise.all
              // here meant a single slow endpoint kept the spinner up
              // for seconds; users don't need to wait for everything.
              setRefreshing(true);
              loadEnabledServices();
              loadActiveFoodOrders();
              loadSavedPlaces();
              loadRecentRides();
              loadNotifications();
              checkActiveRide();
              // Hide the spinner quickly so the gesture feels snappy;
              // any data still mid-flight will surface as state updates
              // a moment later.
              setTimeout(() => setRefreshing(false), 350);
            }}
            tintColor={Colors.dark.primary}
            colors={[Colors.dark.primary]}
            progressBackgroundColor={Colors.dark.surface}
          />
        }>
        {/* Drag handle */}
        <View style={styles.grabber} />

        {/* Active food order banner(s) — most-recent first. Tap to
            jump straight back into FoodOrderTracking. Status copy
            mirrors the FoodOrderTrackingScreen step labels so the
            customer sees a continuous narrative across screens. */}
        {activeFoodOrders.map((o) => {
          const m = o.merchantStatus;
          const j = o.jobStatus;
          let label = 'Order placed';
          let sub = 'We’ve got it from here.';
          if (m === 'DELIVERED' || j === 'COMPLETED') { label = 'Delivered'; sub = 'Enjoy your meal!'; }
          else if (j === 'DRIVER_ARRIVED')            { label = 'Driver arrived 🛎️'; sub = 'Head out to meet them.'; }
          else if (m === 'PICKED' || j === 'PICKED_UP' || j === 'IN_PROGRESS') { label = 'On the way to you'; sub = 'Hot and fresh, coming your way.'; }
          else if (m === 'READY')      { label = 'Order ready, finding rider'; sub = 'Dispatching the closest driver.'; }
          else if (m === 'PREPARING')  { label = 'Preparing your order'; sub = 'The kitchen is on it.'; }
          else if (m === 'ACCEPTED')   { label = 'Restaurant confirmed'; sub = 'Cooking starts now.'; }
          return (
            <TouchableOpacity
              key={o.id}
              style={styles.foodOrderBanner}
              activeOpacity={0.9}
              onPress={() => navigation.navigate('FoodOrderTracking', {deliveryOrderId: o.id})}>
              <View style={styles.foodOrderIcon}>
                <Icon name="restaurant" size={20} color="#FFF" />
              </View>
              <View style={{flex: 1, minWidth: 0}}>
                <Text style={styles.foodOrderTitle} numberOfLines={1}>{label} · {o.merchant?.name || 'Order'}</Text>
                <Text style={styles.foodOrderSub} numberOfLines={1}>{sub}</Text>
              </View>
              <Icon name="chevron-right" size={22} color="rgba(255,255,255,0.85)" />
            </TouchableOpacity>
          );
        })}

        {/* Active ride banner */}
        {activeRide && (
          <TouchableOpacity
            style={styles.activeRideBanner}
            activeOpacity={0.85}
            onPress={() =>
              navigation.navigate('DriverAssigned', {
                job: activeRide,
                driver: activeRide.driver,
              })
            }>
            <View style={styles.activeRideIcon}>
              <Icon name="local-taxi" size={20} color={Colors.dark.primary} />
            </View>
            <View style={styles.activeRideCopy}>
              <Text style={styles.activeRideTitle}>You have an active ride</Text>
              <Text style={styles.activeRideSubtitle}>Tap to view driver & status</Text>
            </View>
            <Icon name="chevron-right" size={22} color="#FFF" />
          </TouchableOpacity>
        )}

        {/* Service pills — filtered by the platform-wide kill-switch the
            super-admin controls. The Ride pill maps to TAXI, Delivery to
            COURIER (current screen), Food to FOOD. Hidden services drop
            out entirely; if every service is off we render a single
            "no services available" banner instead. */}
        {(() => {
          const allPills = [
            {icon: 'local-taxi',  label: 'Ride',     screen: null,             active: true,  gate: 'TAXI'    as const},
            {icon: 'inventory-2', label: 'Delivery', screen: 'CourierBooking', active: false, gate: 'COURIER' as const},
            {icon: 'restaurant',  label: 'Food',     screen: 'FoodMerchants',  active: false, gate: 'FOOD'    as const},
          ];
          const visible = allPills.filter(p => enabledServices[p.gate] !== false);
          if (visible.length === 0) {
            return (
              <View style={styles.noServicesBanner}>
                <Icon name="info-outline" size={18} color={Colors.dark.textMuted} />
                <Text style={styles.noServicesText}>
                  No services are currently available. Please check back soon.
                </Text>
              </View>
            );
          }
          return (
            <View style={styles.pillRow}>
              {visible.map(pill => (
                <TouchableOpacity
                  key={pill.label}
                  style={[styles.pill, pill.active && styles.pillActive]}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (pill.screen) navigation.navigate(pill.screen);
                  }}>
                  <Icon
                    name={pill.icon}
                    size={18}
                    color={pill.active ? '#FFF' : Colors.dark.textSecondary}
                  />
                  <Text style={[styles.pillText, pill.active && styles.pillTextActive]}>
                    {pill.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          );
        })()}

        {/* Schedule-for-later row — parallel option to "Book now". Takes the
            passenger to LocationPicker with mode='dropoff' and carries a
            schedule hint forward; BookingConfirmation shows the time picker.
            Hidden when TAXI is disabled platform-wide (no rides to schedule). */}
        {enabledServices.TAXI && (
        <>
        <View style={styles.scheduleRow}>
          <TouchableOpacity
            style={styles.scheduleChip}
            activeOpacity={0.85}
            onPress={() => setScheduleModalOpen(true)}>
            <Icon name="schedule" size={16} color={Colors.dark.primary} />
            <Text style={styles.scheduleChipText}>Schedule for later</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.scheduleChip, {borderColor: 'rgba(59,130,246,0.25)'}]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('ScheduledRides')}>
            <Icon name="event-note" size={16} color={Colors.dark.textSecondary} />
            <Text style={[styles.scheduleChipText, {color: Colors.dark.textSecondary}]}>
              My scheduled rides
            </Text>
          </TouchableOpacity>
        </View>

        {/* Pickup + destination card — both rows tappable. Pickup auto-follows
            GPS until the user either drags the map OR opens LocationPicker
            and picks a different spot. Dragging the map above updates this
            card live. */}
        <View style={styles.tripCard}>
          {/* Pickup row */}
          <TouchableOpacity
            style={styles.tripRow}
            activeOpacity={0.85}
            onPress={() => {
              const effectivePickup = pickupLocation || currentLocation;
              const effectiveAddress = pickupAddress || currentAddress;
              setPickerCallback((picked) => {
                userOverrodePickupRef.current = true;
                setPickupAddress(picked.address);
                setPickupLocation({latitude: picked.latitude, longitude: picked.longitude});
                setCurrentAddress(picked.address);
                skipNextRegionChangeRef.current = true;
                mapRef.current?.animateToRegion(
                  {
                    latitude: picked.latitude,
                    longitude: picked.longitude,
                    latitudeDelta: 0.012,
                    longitudeDelta: 0.012,
                  },
                  500,
                );
              });
              navigation.navigate('LocationPicker', {
                mode: 'pickup',
                currentLocation,
                // Service-type tag travels with the booking flow so the
                // downstream picker only shows vehicles a company has
                // licensed for it (TAXI = passenger-licensed only,
                // etc.). Today we hard-code 'TAXI' from the Ride pill;
                // when the Delivery / Food pills become first-class
                // (vs jumping into separate flows) they'll set the
                // appropriate value here.
                serviceType: 'TAXI',
                initial: effectivePickup
                  ? {
                      address: effectiveAddress,
                      latitude: effectivePickup.latitude,
                      longitude: effectivePickup.longitude,
                    }
                  : undefined,
                useBridgeCallback: true,
              });
            }}>
            <View style={[styles.tripDot, {backgroundColor: Colors.dark.success}]} />
            <View style={{flex: 1}}>
              <Text style={styles.tripLabel}>PICKUP</Text>
              <View style={styles.tripAddressRow}>
                <Text style={styles.tripAddress} numberOfLines={1}>
                  {pickupAddress ||
                    currentAddress ||
                    (locating ? 'Getting your location…' : 'Tap to set pickup')}
                </Text>
                {pickupGeocoding ? (
                  <ActivityIndicator size="small" color={Colors.dark.textMuted} />
                ) : null}
              </View>
            </View>
            <Icon name="edit" size={16} color={Colors.dark.textMuted} />
          </TouchableOpacity>

          <View style={styles.tripDivider} />

          {/* Destination row */}
          <TouchableOpacity
            style={styles.tripRow}
            activeOpacity={0.85}
            onPress={() => {
              const effectivePickup = pickupLocation || currentLocation;
              const effectiveAddress = pickupAddress || currentAddress;
              navigation.navigate('LocationPicker', {
                mode: 'dropoff',
                currentLocation,
                // See pickup-row note above — propagates the active
                // service tag end-to-end.
                serviceType: 'TAXI',
                otherField: effectivePickup
                  ? {
                      address: effectiveAddress || 'Current location',
                      latitude: effectivePickup.latitude,
                      longitude: effectivePickup.longitude,
                    }
                  : undefined,
              });
            }}>
            <View style={[styles.tripDot, {backgroundColor: Colors.dark.error}]} />
            <View style={{flex: 1}}>
              <Text style={styles.tripLabel}>DESTINATION</Text>
              <Text
                style={[styles.tripAddress, styles.tripAddressEmpty]}
                numberOfLines={1}>
                Where are you going?
              </Text>
            </View>
            <Icon name="search" size={18} color={Colors.dark.textMuted} />
          </TouchableOpacity>
        </View>
        </>
        )}

        {/* Saved places */}
        <View style={styles.savedRow}>
          {savedPlaces.slice(0, 3).map(place => (
            <TouchableOpacity
              key={place.id}
              style={styles.savedChip}
              activeOpacity={0.85}
              onPress={() =>
                // Tapping a saved place sets the *destination*, then sends the
                // user through pickup confirmation. The previous behaviour
                // jumped straight to RideRequirements with current-location as
                // an implicit pickup — which felt like the app "skipped a
                // step" and silently used a guessed pickup. Going via the
                // LocationPicker keeps the user in control and matches the
                // normal book-a-ride flow.
                navigation.navigate('LocationPicker', {
                  mode: 'pickup',
                  initial: currentLocation?.latitude && currentLocation?.longitude
                    ? {
                        address: currentAddress || 'Current Location',
                        latitude: currentLocation.latitude,
                        longitude: currentLocation.longitude,
                      }
                    : undefined,
                  otherField: {
                    address: place.address,
                    latitude: place.latitude,
                    longitude: place.longitude,
                  },
                })
              }>
              <Icon
                name={place.label === 'HOME' ? 'home' : place.label === 'WORK' ? 'work' : 'place'}
                size={16}
                color={Colors.dark.primary}
              />
              <Text style={styles.savedText} numberOfLines={1}>
                {/*
                  For HOME / WORK (preset labels), title-case the label.
                  For CUSTOM (or anything else the user has named), the
                  user-given title sits in `name` — that's the line they
                  want to see, not the geocoded street address. Fall back
                  to the address only if name is missing.
                */}
                {place.label === 'HOME' || place.label === 'WORK'
                  ? place.label.charAt(0) + place.label.slice(1).toLowerCase()
                  : place.name ||
                    (place.address || 'Saved').split(',')[0] ||
                    'Saved'}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.savedChip, styles.savedChipAdd]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('SavedPlaces')}>
            <Icon name="add" size={16} color={Colors.dark.primary} />
            <Text style={[styles.savedText, {color: Colors.dark.primary}]}>
              {savedPlaces.length === 0 ? 'Save a place' : 'Add'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Recent destinations */}
        {recentPlaces.length > 0 && (
          <View style={styles.recentSection}>
            <Text style={styles.sectionTitle}>Recent</Text>
            {recentPlaces.map((place, i) => (
              <TouchableOpacity
                key={i}
                style={styles.recentItem}
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate('RideRequirements', {
                    pickup: {
                      address: currentAddress || 'Current Location',
                      latitude: currentLocation?.latitude,
                      longitude: currentLocation?.longitude,
                    },
                    dropoff: {
                      address: place.detail,
                      latitude: place.lat,
                      longitude: place.lng,
                    },
                  })
                }>
                <View style={styles.recentIconWrap}>
                  <Icon name="history" size={18} color={Colors.dark.textMuted} />
                </View>
                <View style={{flex: 1}}>
                  <Text style={styles.recentAddress} numberOfLines={1}>
                    {place.address}
                  </Text>
                  <Text style={styles.recentDetail} numberOfLines={1}>
                    {place.detail}
                  </Text>
                </View>
                <Icon name="chevron-right" size={20} color={Colors.dark.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Schedule modal — picks date + time *first*, then proceeds to the
          location picker. Uses the platform-native date / time pickers
          (@react-native-community/datetimepicker) so users get the OS
          spinner / wheel rather than a constrained preset list. */}
      <Modal
        visible={scheduleModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setScheduleModalOpen(false)}>
        <Pressable style={styles.scheduleBackdrop} onPress={() => setScheduleModalOpen(false)}>
          <Pressable onPress={(e: any) => e.stopPropagation()} style={styles.scheduleSheet}>
            <View style={styles.scheduleHandle} />
            <Text style={styles.scheduleTitle}>When should we pick you up?</Text>
            <Text style={styles.scheduleSubtitle}>
              Pick a date and time. Driver is dispatched a few minutes before pickup so they're not waiting.
            </Text>

            {/* Selected pill summary */}
            <View style={styles.schedulePreviewRow}>
              <View style={styles.schedulePreviewItem}>
                <Icon name="event" size={16} color={Colors.dark.primary} />
                <Text style={styles.schedulePreviewText}>
                  {scheduleDate.toLocaleDateString(undefined, {weekday: 'short', month: 'short', day: 'numeric'})}
                </Text>
              </View>
              <View style={styles.schedulePreviewItem}>
                <Icon name="schedule" size={16} color={Colors.dark.primary} />
                <Text style={styles.schedulePreviewText}>
                  {scheduleDate.toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'})}
                </Text>
              </View>
            </View>

            <View style={styles.schedulePickerRow}>
              <TouchableOpacity
                style={styles.schedulePickerBtn}
                activeOpacity={0.8}
                onPress={() => setDatePickerOpen(true)}>
                <Icon name="event" size={18} color={Colors.dark.primary} />
                <Text style={styles.schedulePickerBtnText}>Change date</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.schedulePickerBtn}
                activeOpacity={0.8}
                onPress={() => setTimePickerOpen(true)}>
                <Icon name="schedule" size={18} color={Colors.dark.primary} />
                <Text style={styles.schedulePickerBtnText}>Change time</Text>
              </TouchableOpacity>
            </View>

            {/* Native date picker */}
            {datePickerOpen && (
              <DateTimePicker
                value={scheduleDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                minimumDate={new Date()}
                maximumDate={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)}
                onChange={(event, picked) => {
                  // Android emits a single onChange with type 'set' or 'dismissed'.
                  // We close the picker on either to mirror the native UX.
                  setDatePickerOpen(false);
                  if (event.type === 'set' && picked) {
                    // Preserve the time-of-day the user already picked.
                    const next = new Date(picked);
                    next.setHours(scheduleDate.getHours(), scheduleDate.getMinutes(), 0, 0);
                    setScheduleDate(next);
                  }
                }}
              />
            )}

            {/* Native time picker */}
            {timePickerOpen && (
              <DateTimePicker
                value={scheduleDate}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                is24Hour={false}
                minuteInterval={5 as any}
                onChange={(event, picked) => {
                  setTimePickerOpen(false);
                  if (event.type === 'set' && picked) {
                    // Preserve the chosen date.
                    const next = new Date(scheduleDate);
                    next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
                    setScheduleDate(next);
                  }
                }}
              />
            )}

            <View style={styles.scheduleActionsRow}>
              <TouchableOpacity
                style={styles.scheduleCancelBtn}
                onPress={() => setScheduleModalOpen(false)}>
                <Text style={styles.scheduleCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.scheduleConfirmBtn,
                  scheduleDate.getTime() <= Date.now() && {opacity: 0.5},
                ]}
                disabled={scheduleDate.getTime() <= Date.now()}
                onPress={() => {
                  if (scheduleDate.getTime() <= Date.now()) {
                    Toast.show({type: 'error', text1: 'Pick a future time'});
                    return;
                  }
                  setScheduleModalOpen(false);
                  const effectivePickup = pickupLocation || currentLocation;
                  const effectiveAddress = pickupAddress || currentAddress;
                  navigation.navigate('LocationPicker', {
                    mode: 'dropoff',
                    currentLocation,
                    scheduleMode: true,
                    scheduledAt: scheduleDate.toISOString(),
                    otherField: effectivePickup
                      ? {
                          address: effectiveAddress || 'Current location',
                          latitude: effectivePickup.latitude,
                          longitude: effectivePickup.longitude,
                        }
                      : undefined,
                  });
                  Toast.show({type: 'success', text1: 'Pickup time set', text2: scheduleDate.toLocaleString()});
                }}>
                <Text style={styles.scheduleConfirmText}>Confirm time</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};


const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.dark.background},

  // Scroll area that owns everything below the fixed top bar.
  content: {flex: 1},
  // Leaves room for the absolute-positioned topBar and a breathing tail so
  // the last recent-ride row isn't jammed against the nav bar.
  contentInner: {
    paddingTop: Platform.OS === 'ios' ? 110 : 100,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  topBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 40,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 2,
  },
  greetingRow: {flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, marginRight: 12},
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  avatarInitial: {color: '#FFF', fontSize: 16, fontWeight: '700'},
  greeting: {...Typography.bodySmall, color: 'rgba(255,255,255,0.75)', letterSpacing: 0.2},
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 1,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 3,
  },

  notifBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(20,30,55,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
    ...Shadows.sm,
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: Colors.dark.error,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(20,30,55,0.95)',
  },
  badgeText: {fontSize: 9, color: '#FFF', fontWeight: '700'},

  gpsBtn: {
    position: 'absolute',
    right: 18,
    bottom: 360,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
    ...Shadows.md,
  },

  centerPinWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    // bottom is set inline from measured sheetHeight so the pin stays at the
    // visible map center regardless of how tall the bottom sheet grows.
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Legacy map-sheet styles — no longer used as a bottom sheet since the
  // map was removed from Home, but the `bottomSheet` prop is still passed by
  // a handful of child Views. Kept as a no-op wrapper to avoid a wider diff.
  bottomSheet: {},
  grabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: 14,
    display: 'none', // no map to drag over; hide the drag-handle
  },

  activeRideBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.primary,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
    gap: 12,
  },
  // Active food order banner — orange to mirror the food UI accent
  // colour so the customer maps it to the food flow at a glance.
  foodOrderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F97316',
    borderRadius: BorderRadius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    gap: 12,
    shadowColor: '#F97316',
    shadowOpacity: 0.35,
    shadowOffset: {width: 0, height: 6},
    shadowRadius: 12,
    elevation: 5,
  },
  foodOrderIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center', alignItems: 'center',
  },
  foodOrderTitle: {color: '#FFF', fontWeight: '800', fontSize: 14},
  foodOrderSub:   {color: 'rgba(255,255,255,0.88)', fontSize: 12, marginTop: 2},
  activeRideIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeRideCopy: {flex: 1},
  activeRideTitle: {...Typography.labelLarge, color: '#FFF'},
  activeRideSubtitle: {...Typography.bodySmall, color: 'rgba(255,255,255,0.8)', marginTop: 2},

  pillRow: {flexDirection: 'row', marginBottom: 14, gap: 8},
  noServicesBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  noServicesText: {
    flex: 1,
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 6,
  },
  pillActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  pillText: {...Typography.labelMedium, color: Colors.dark.textSecondary},
  pillTextActive: {color: '#FFF', fontWeight: '600'},

  scheduleRow: {flexDirection: 'row', gap: 8, marginBottom: 12},
  scheduleChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.5)',
  },
  scheduleChipText: {
    ...Typography.labelMedium,
    color: Colors.dark.primary,
    fontWeight: '600',
  },

  tripCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  tripDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tripDivider: {
    marginLeft: 38,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  tripLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  tripAddress: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.dark.text,
  },
  tripAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tripAddressEmpty: {
    color: Colors.dark.textMuted,
  },

  denyBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: Platform.OS === 'ios' ? 110 : 94,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: BorderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  denyBannerText: {
    flex: 1,
    ...Typography.bodySmall,
    color: Colors.dark.text,
  },
  savedRow: {flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap'},
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
    maxWidth: 170,
  },
  savedChipAdd: {
    borderColor: 'rgba(59,130,246,0.35)',
    borderStyle: 'dashed',
    borderWidth: 1,
  },
  savedText: {...Typography.labelMedium, color: Colors.dark.text},

  recentSection: {marginTop: 2},
  sectionTitle: {
    ...Typography.labelMedium,
    color: Colors.dark.textMuted,
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  recentIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentAddress: {...Typography.bodyMedium, color: Colors.dark.text},
  recentDetail: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  scheduleBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  scheduleSheet: {
    backgroundColor: Colors.dark.surface,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
    maxHeight: '75%',
  },
  scheduleHandle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.dark.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  scheduleTitle: {...Typography.titleMedium, color: Colors.dark.text, marginBottom: 4},
  scheduleSubtitle: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginBottom: Spacing.lg},
  scheduleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surfaceElevated,
    marginBottom: Spacing.sm,
  },
  scheduleOptionText: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    flex: 1,
    marginLeft: Spacing.md,
  },
  schedulePreviewRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  schedulePreviewItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.25)',
  },
  schedulePreviewText: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    fontWeight: '600',
  },
  schedulePickerRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  schedulePickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: 'rgba(59,130,246,0.12)',
  },
  schedulePickerBtnText: {
    ...Typography.bodyMedium,
    color: Colors.dark.primary,
    fontWeight: '600',
  },
  scheduleActionsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  scheduleCancelBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surfaceElevated,
  },
  scheduleCancelText: {...Typography.bodyMedium, color: Colors.dark.textSecondary},
  scheduleConfirmBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.primary,
  },
  scheduleConfirmText: {...Typography.bodyMedium, color: '#FFFFFF', fontWeight: '700'},
});
