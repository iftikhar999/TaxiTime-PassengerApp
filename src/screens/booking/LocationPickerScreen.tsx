/**
 * LocationPickerScreen
 *
 * Unified picker for PICKUP or DESTINATION. The map is rendered inside a
 * WebView running Leaflet — the previous react-native-maps approach was
 * unreliable on aggressive-battery Android devices (ColorOS Hans freezer
 * dropped the JS bridge mid-gesture). All pan/zoom gestures run inside the
 * WebView, and we only post a single `regionChanged` message back to RN
 * once the user releases — that single trip survives the JS freezer.
 *
 * Three ways to move the selection:
 *   1. Pan the map. The fixed center pin (CSS overlay inside the WebView)
 *      defines the selection; on `moveend` the WebView posts the new
 *      center coords back to RN, which resolves the address.
 *   2. Type in the search field. Autocomplete suggestions appear; picking
 *      one tells the WebView to recenter via postMessage.
 *   3. Tap "Use current location" to snap the map back to GPS.
 *
 * The bottom "Set pickup / Set destination" button is the only place the
 * selection is persisted — it returns the result via the picker bridge or
 * the legacy `onPick` callback, or navigates to RideRequirements.
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Keyboard,
  Platform,
  KeyboardAvoidingView,
  FlatList,
  PermissionsAndroid,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView, WebViewMessageEvent} from 'react-native-webview';
import Geolocation from '@react-native-community/geolocation';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import {Colors, Typography, BorderRadius, Shadows} from '../../theme';
import {API_CONFIG} from '../../config/api';
import apiClient from '../../services/apiClient';
import {consumePickerCallback} from '../../services/pickerBridge';
import {cacheGet, cacheSet, cacheKey} from '../../services/geocodeCache';
import {addRecentLocation} from '../../services/recentLocations';

type Place = {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  placeId?: string;
};

type SavedPlace = {
  id: string;
  name?: string;
  label?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
};

const DEFAULT_REGION = {
  latitude: 25.2854,
  longitude: 51.5310,
};

// Google Maps JavaScript API page rendered inside the WebView. We use the
// WebView (rather than native react-native-maps) because aggressive
// battery-management ROMs — notably ColorOS's Hans freezer — silently
// drop the native event bridge mid-gesture. Inside a WebView, gestures
// are pure HTML/JS and only the final coords cross the RN bridge.
//
// Message protocol:
//   - Outbound (window.ReactNativeWebView.postMessage):
//       {"type":"ready"}                                — map initialized
//       {"type":"regionChanged","lat":..,"lng":..,"isUser":bool}
//   - Inbound (document message handler):
//       {"type":"setCenter","lat":..,"lng":..,"zoom":..}
//       {"type":"setPinColor","color":..}
const buildMapHtml = (initialLat: number, initialLng: number, pinColor: string, apiKey: string) => `<!doctype html>
<html><head>
<meta name="viewport" content="initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #f5f5f5; }
  /* Uber-style teardrop pin rendered as SVG so curves stay crisp at any
     density. The wrapper is anchored to map centre with zero-size; the
     SVG hangs above it so the pin's tip lands exactly on the centre
     coordinate. The ground shadow sits at the centre point itself for
     realism while panning. */
  #pin {
    position: absolute;
    top: 50%; left: 50%;
    width: 0; height: 0;
    pointer-events: none;
    z-index: 1000;
  }
  /*
    Uber-style center pin (compact):
      - solid black circular bubble (26px) with a small white dot
      - thin vertical stem dropping to the actual coordinate
      - small filled ground dot anchored on the pin point
    Whole-pixel offsets + box-sizing:border-box so the stem and ground
    dot share the same x-axis (no half-pixel drift).
    Coordinates relative to #pin anchor (map centre):
      bubble centre ≈ (0, -29)   |   stem ≈ (0, -16) → (0, -4)
      ground dot centre = (0, 0) (the actual pin point)
  */
  #pin {
    position: absolute;
    top: 50%; left: 50%;
    width: 0; height: 0;
    pointer-events: none;
    z-index: 1000;
  }
  #pinBubble {
    position: absolute;
    box-sizing: border-box;
    width: 26px; height: 26px;
    left: -13px; top: -42px;
    border-radius: 50%;
    background: #111111;
    border: 2px solid #ffffff;
    box-shadow: 0 3px 7px rgba(0,0,0,0.32);
    display: flex;
    align-items: center;
    justify-content: center;
    animation: pinDrop 240ms cubic-bezier(.22,1.4,.36,1) both;
  }
  #pinBubble::after {
    content: '';
    width: 8px; height: 8px;
    border-radius: 50%;
    background: #ffffff;
  }
  #pinStem {
    position: absolute;
    box-sizing: border-box;
    width: 2px; height: 12px;
    left: -1px; top: -16px;
    background: #111111;
    box-shadow: 0 1px 1px rgba(0,0,0,0.3);
  }
  #pinGround {
    position: absolute;
    box-sizing: border-box;
    left: -7px; top: -2px;
    width: 14px; height: 5px;
    border-radius: 50%;
    background: rgba(0,0,0,0.25);
    filter: blur(1.5px);
  }
  #pinGroundDot {
    position: absolute;
    box-sizing: border-box;
    left: -5px; top: -5px;
    width: 10px; height: 10px;
    border-radius: 50%;
    background: ${pinColor};
    border: 2px solid #ffffff;
    box-shadow: 0 1px 2px rgba(0,0,0,0.4);
  }
  @keyframes pinDrop {
    0%   { transform: translateY(-14px) scale(0.85); opacity: 0; }
    60%  { transform: translateY(2px)   scale(1.04); opacity: 1; }
    100% { transform: translateY(0)     scale(1);    opacity: 1; }
  }
</style>
</head><body>
<div id="map"></div>
<div id="pin">
  <div id="pinGround"></div>
  <div id="pinStem"></div>
  <div id="pinBubble"></div>
  <div id="pinGroundDot"></div>
</div>
<script>
  // Light-mode Google Maps with POI clutter trimmed back so the centre
  // pin and street grid stay legible. We keep transit + park colours
  // close to Google defaults; only business/medical icons are hidden.
  var LIGHT_STYLE = [
    {featureType:'poi.business',stylers:[{visibility:'off'}]},
    {featureType:'poi.medical',stylers:[{visibility:'off'}]},
    {featureType:'poi.attraction',elementType:'labels.icon',stylers:[{visibility:'off'}]},
    {featureType:'transit',elementType:'labels.icon',stylers:[{visibility:'off'}]},
  ];

  var post = function(msg){
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    }
  };

  var map;
  // Distinguishes user pans/zooms from programmatic setCenter calls — we
  // only want to surface the confirm popup for user-initiated moves.
  var isUserMoving = false;

  function initMap(){
    map = new google.maps.Map(document.getElementById('map'), {
      center: {lat: ${initialLat}, lng: ${initialLng}},
      zoom: 15,
      disableDefaultUI: true,
      gestureHandling: 'greedy',
      clickableIcons: false,
      styles: LIGHT_STYLE,
      backgroundColor: '#f5f5f5',
    });

    map.addListener('dragstart', function(){ isUserMoving = true; });
    // Google fires gesture events for pinch-zoom too; treat any non-
    // programmatic zoom_changed as user motion.
    map.addListener('zoom_changed', function(){
      if (!window.__rn_programmatic) isUserMoving = true;
    });
    // 'idle' fires once the camera has settled after any movement —
    // user-driven or programmatic — so it's the right place to read the
    // final center coords.
    map.addListener('idle', function(){
      var c = map.getCenter();
      if (!c) return;
      post({type:'regionChanged', lat: c.lat(), lng: c.lng(), isUser: isUserMoving});
      window.__rn_programmatic = false;
      isUserMoving = false;
    });

    post({type:'ready'});
  }

  var handleMsg = function(raw){
    if (!map) return;
    var data;
    try { data = JSON.parse(raw); } catch(e) { return; }
    if (data.type === 'setCenter') {
      window.__rn_programmatic = true;
      map.panTo({lat: data.lat, lng: data.lng});
      if (data.zoom) map.setZoom(data.zoom);
    } else if (data.type === 'setPinColor') {
      // Bubble + stem stay black (Uber-style); only the ground dot
      // tracks pickup/destination/out-of-zone via its colour.
      var dot = document.getElementById('pinGroundDot');
      if (dot) dot.style.background = data.color;
    }
  };
  document.addEventListener('message', function(e){ handleMsg(e.data); });
  window.addEventListener('message', function(e){ handleMsg(e.data); });
</script>
<script async src="https://maps.googleapis.com/maps/api/js?key=${apiKey}&callback=initMap&loading=async"></script>
</body></html>`;

export const LocationPickerScreen = ({navigation, route}: any) => {
  const {
    mode = 'dropoff',
    initial,
    currentLocation,
    otherField,
    onPick,
    scheduleMode,
    scheduledAt,
    useBridgeCallback,
    // Tag carried into the booking flow from the home pill. Defaults
    // to TAXI so older nav callers keep working — anything that needs
    // delivery/courier filtering must opt in by setting it explicitly.
    serviceType = 'TAXI',
  } = route.params || {};

  const startLat =
    initial?.latitude ?? currentLocation?.latitude ?? DEFAULT_REGION.latitude;
  const startLng =
    initial?.longitude ?? currentLocation?.longitude ?? DEFAULT_REGION.longitude;

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Place[]>([]);
  const [showResults, setShowResults] = useState(false);

  const [selectedLat, setSelectedLat] = useState<number>(startLat);
  const [selectedLng, setSelectedLng] = useState<number>(startLng);
  const [selectedAddress, setSelectedAddress] = useState<string>(initial?.address || '');
  const [geocoding, setGeocoding] = useState(false);

  const [zoneStatus, setZoneStatus] = useState<'idle' | 'checking' | 'in_zone' | 'out_of_zone'>('idle');
  const [zoneMatches, setZoneMatches] = useState<Array<{companyId: string; companyName: string; zoneName: string}>>([]);
  // After a user pan settles we don't auto-commit. We park the new coords
  // here and show a confirmation popup; the user must explicitly accept
  // before we burn an API call on reverse-geocode + zone check.
  const [pendingLocation, setPendingLocation] = useState<{lat: number; lng: number} | null>(null);
  // Two distinct states drive the post-pan UI:
  //   * awaitingConfirm — set INSTANTLY on the first pan event so the
  //     primary Set-pickup/Set-destination button greys out before the
  //     user can tap-through with the previously-committed address. The
  //     button stays disabled until accept/cancel.
  //   * showMarkerLoader — only flips on after LOADER_DELAY_MS of
  //     stillness so the spinner doesn't flash on every micro-pause
  //     mid-gesture.
  // The two are decoupled deliberately: button safety is a real risk
  // (user commits stale coords); loader flicker is just visual noise.
  const [awaitingConfirm, setAwaitingConfirm] = useState(false);
  const [showMarkerLoader, setShowMarkerLoader] = useState(false);

  const webViewRef = useRef<WebView>(null);
  const debounceRef = useRef<any>(null);
  const zoneCheckDebounceRef = useRef<any>(null);
  const geocodeRequestIdRef = useRef(0);
  const zoneRequestIdRef = useRef(0);
  const userTypingRef = useRef(false);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const mapReadyRef = useRef(false);
  // Debounces the "user paused panning" decision. Each pan-end from the
  // WebView resets it; only when no further pans arrive within
  // PAN_SETTLE_MS do we surface the confirm popup. Without this the popup
  // would appear after every finger lift, even mid-gesture.
  const pendingDebounceRef = useRef<any>(null);
  // Separate, shorter debounce for the spinner that floats over the
  // marker. We don't want it flashing on every micro-pause — only when
  // the user has really stopped (>= LOADER_DELAY_MS). If they start
  // moving again before that, the timer resets and no loader appears.
  const loaderDebounceRef = useRef<any>(null);

  const isPickup = mode === 'pickup';
  const pinColor = isPickup ? '#059669' : '#DC2626';

  const formatCoords = useCallback((lat: number, lng: number) => {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }, []);

  const sendToWebView = useCallback((msg: object) => {
    const json = JSON.stringify(msg);
    webViewRef.current?.postMessage(json);
  }, []);

  const recenterMap = useCallback((lat: number, lng: number, zoom = 15) => {
    if (!mapReadyRef.current) return;
    sendToWebView({type: 'setCenter', lat, lng, zoom});
  }, [sendToWebView]);

  const invalidatePending = () => {
    geocodeRequestIdRef.current += 1;
    zoneRequestIdRef.current += 1;
    if (zoneCheckDebounceRef.current) {
      clearTimeout(zoneCheckDebounceRef.current);
      zoneCheckDebounceRef.current = null;
    }
    setGeocoding(false);
  };

  const applyAddress = useCallback((address: string) => {
    setSelectedAddress(address);
    if (!userTypingRef.current && !showResults) {
      setQuery(address);
    }
  }, [showResults]);

  const resolveAddressForCoords = useCallback(async (lat: number, lng: number): Promise<string> => {
    try {
      const ck = cacheKey.reverseGeocode(lat, lng);
      const hit = await cacheGet(ck);
      if (hit?.address) return hit.address;

      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (data.status === 'OK' && data.results?.[0]?.formatted_address) {
        const address = data.results[0].formatted_address;
        cacheSet(ck, {address}).catch(() => {});
        return address;
      }

      try {
        const rg = await apiClient.get('/api/public/dispatch/reverse-geocode', {
          params: {lat, lng},
          silent: true,
        } as any);
        const fallbackAddress = rg.data?.data?.address || rg.data?.address;
        if (fallbackAddress) {
          cacheSet(ck, {address: fallbackAddress}).catch(() => {});
          return fallbackAddress;
        }
      } catch (_backendErr) { /* fall through */ }
    } catch (_err) { /* fall through */ }
    return formatCoords(lat, lng);
  }, [formatCoords]);

  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    const requestId = ++geocodeRequestIdRef.current;
    setGeocoding(true);
    try {
      const address = await resolveAddressForCoords(lat, lng);
      if (requestId !== geocodeRequestIdRef.current) return;
      applyAddress(address);
    } finally {
      if (requestId === geocodeRequestIdRef.current) {
        setGeocoding(false);
      }
    }
  }, [applyAddress, resolveAddressForCoords]);

  const runZoneCheck = (lat: number, lng: number) => {
    if (zoneCheckDebounceRef.current) clearTimeout(zoneCheckDebounceRef.current);
    const reqId = ++zoneRequestIdRef.current;
    setZoneStatus('checking');
    zoneCheckDebounceRef.current = setTimeout(async () => {
      try {
        const res = await apiClient.get('/api/public/zones/check', {
          params: {lat, lng},
        });
        if (reqId !== zoneRequestIdRef.current) return;
        const inZone = !!res.data?.inZone;
        const matches = Array.isArray(res.data?.matches) ? res.data.matches : [];
        setZoneStatus(inZone ? 'in_zone' : 'out_of_zone');
        setZoneMatches(matches);
      } catch (_err) {
        if (reqId !== zoneRequestIdRef.current) return;
        setZoneStatus('idle');
        setZoneMatches([]);
      }
    }, 500);
  };

  const commitSelection = useCallback((lat: number, lng: number, address?: string) => {
    invalidatePending();
    setSelectedLat(lat);
    setSelectedLng(lng);
    if (address) {
      applyAddress(address);
    } else {
      reverseGeocode(lat, lng);
    }
    runZoneCheck(lat, lng);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyAddress, reverseGeocode]);

  // Inbound message handler from the WebView.
  const handleWebViewMessage = useCallback((e: WebViewMessageEvent) => {
    let data: any;
    try { data = JSON.parse(e.nativeEvent.data); } catch (_err) { return; }
    if (data?.type === 'ready') {
      mapReadyRef.current = true;
      return;
    }
    if (data?.type === 'regionChanged' && typeof data.lat === 'number' && typeof data.lng === 'number') {
      // User pan settled — defer the confirm popup until the user has
      // actually paused. Any further pan within the settle window resets
      // the timer; the popup only shows after PAN_SETTLE_MS of quiet.
      // Programmatic moves are already followed by an explicit
      // commitSelection from their callers, so we don't prompt for those.
      if (data.isUser) {
        // Three behaviours kick off here:
        //   1. INSTANT  — disable the primary Set-pickup/Set-destination
        //      button. The address card still shows the previously-
        //      committed coords, so we must block the user from tapping
        //      through and committing a stale location.
        //   2. LOADER_DELAY_MS — show the spinner above the marker, but
        //      only after the user has been still long enough that the
        //      pause is meaningful. Mid-gesture re-grips would otherwise
        //      flash a loader on every finger lift.
        //   3. PAN_SETTLE_MS — surface the "Use this location?" popup.
        // Any further pan event before (3) resets the timers and the
        // popup. (1) stays sticky until accept/cancel — the button never
        // re-enables on its own.
        setPendingLocation(null);
        setShowMarkerLoader(false);
        setAwaitingConfirm(true); // instant — protects the primary button
        if (pendingDebounceRef.current) clearTimeout(pendingDebounceRef.current);
        if (loaderDebounceRef.current) clearTimeout(loaderDebounceRef.current);
        const LOADER_DELAY_MS = 1000;
        const PAN_SETTLE_MS = 2200;
        loaderDebounceRef.current = setTimeout(() => {
          setShowMarkerLoader(true);
        }, LOADER_DELAY_MS);
        pendingDebounceRef.current = setTimeout(() => {
          setPendingLocation({lat: data.lat, lng: data.lng});
        }, PAN_SETTLE_MS);
      }
    }
  }, []);

  const acceptPendingLocation = () => {
    if (!pendingLocation) return;
    const {lat, lng} = pendingLocation;
    if (pendingDebounceRef.current) clearTimeout(pendingDebounceRef.current);
    if (loaderDebounceRef.current) clearTimeout(loaderDebounceRef.current);
    setPendingLocation(null);
    setAwaitingConfirm(false);
    setShowMarkerLoader(false);
    commitSelection(lat, lng);
  };

  const cancelPendingLocation = () => {
    if (!pendingLocation) return;
    if (pendingDebounceRef.current) clearTimeout(pendingDebounceRef.current);
    if (loaderDebounceRef.current) clearTimeout(loaderDebounceRef.current);
    setPendingLocation(null);
    setAwaitingConfirm(false);
    setShowMarkerLoader(false);
    // Snap the map back to the previously confirmed pin so the visible
    // pin matches the persisted selection.
    recenterMap(selectedLat, selectedLng);
  };

  useEffect(() => {
    if (!selectedAddress) reverseGeocode(selectedLat, selectedLng);

    if (!initial?.latitude || !initial?.longitude) {
      (async () => {
        try {
          if (Platform.OS === 'android') {
            const granted = await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            );
            if (granted !== PermissionsAndroid.RESULTS.GRANTED) return;
          }
          Geolocation.getCurrentPosition(
            pos => {
              if (!pos?.coords) return;
              const lat = pos.coords.latitude;
              const lng = pos.coords.longitude;
              recenterMap(lat, lng, 16);
              commitSelection(lat, lng);
            },
            () => { /* user denied or fix timed out */ },
            {enableHighAccuracy: true, timeout: 7000, maximumAge: 60000},
          );
        } catch (_err) { /* non-fatal */ }
      })();
    }

    runZoneCheck(selectedLat, selectedLng);

    (async () => {
      try {
        const res = await apiClient.get('/api/passenger/saved-places');
        const raw: SavedPlace[] = Array.isArray(res.data?.data) ? res.data.data : [];
        setSavedPlaces(
          raw.filter(p => typeof p.latitude === 'number' && typeof p.longitude === 'number'),
        );
      } catch (_err) {
        setSavedPlaces([]);
      }
    })();

    return () => {
      if (zoneCheckDebounceRef.current) clearTimeout(zoneCheckDebounceRef.current);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (pendingDebounceRef.current) clearTimeout(pendingDebounceRef.current);
      if (loaderDebounceRef.current) clearTimeout(loaderDebounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update pin color in the WebView when zone status changes.
  useEffect(() => {
    if (!mapReadyRef.current) return;
    const color =
      zoneStatus === 'out_of_zone' ? '#9CA3AF' : pinColor;
    sendToWebView({type: 'setPinColor', color});
  }, [zoneStatus, pinColor, sendToWebView]);

  const pickSavedPlace = (p: SavedPlace) => {
    if (typeof p.latitude !== 'number' || typeof p.longitude !== 'number') return;
    Keyboard.dismiss();
    const addr = p.address || p.name || '';
    setShowResults(false);
    setResults([]);
    userTypingRef.current = false;
    recenterMap(p.latitude, p.longitude, 16);
    commitSelection(p.latitude, p.longitude, addr);
  };

  const iconForLabel = (label?: string) => {
    switch ((label || '').toUpperCase()) {
      case 'HOME': return 'home';
      case 'WORK': return 'business';
      case 'GYM': return 'fitness-center';
      case 'SCHOOL': return 'school';
      default: return 'place';
    }
  };

  const handleSearchChange = (t: string) => {
    userTypingRef.current = true;
    setQuery(t);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (t.length < 2) {
      setResults([]);
      setShowResults(false);
      if (t.length === 0) userTypingRef.current = false;
      return;
    }
    setShowResults(true);
    debounceRef.current = setTimeout(() => doAutocomplete(t), 300);
  };

  const doAutocomplete = async (q: string) => {
    setSearching(true);
    try {
      const ck = cacheKey.autocomplete(q, currentLocation?.latitude, currentLocation?.longitude);
      const hit = await cacheGet(ck);
      if (hit) {
        setResults(hit);
        return;
      }
      const bias = currentLocation
        ? `&location=${currentLocation.latitude},${currentLocation.longitude}&radius=50000`
        : '';
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(q)}${bias}&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (data.status === 'OK' && Array.isArray(data.predictions)) {
        const mapped = data.predictions.map((p: any) => ({
          name: p.structured_formatting?.main_text || p.description,
          address: p.structured_formatting?.secondary_text || p.description,
          latitude: 0,
          longitude: 0,
          placeId: p.place_id,
        }));
        setResults(mapped);
        cacheSet(ck, mapped).catch(() => {});
      } else {
        setResults([]);
      }
    } catch (_err) {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const resolvePlaceDetails = async (p: Place): Promise<Place | null> => {
    if (!p.placeId) return p.latitude && p.longitude ? p : null;
    try {
      const ck = cacheKey.placeDetails(p.placeId);
      const cached = await cacheGet(ck);
      if (cached) return cached;
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${p.placeId}&fields=geometry,formatted_address,name&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (data.status === 'OK' && data.result?.geometry?.location) {
        const resolved: Place = {
          name: p.name,
          address: data.result.formatted_address || p.address,
          latitude: data.result.geometry.location.lat,
          longitude: data.result.geometry.location.lng,
          placeId: p.placeId,
        };
        cacheSet(cacheKey.placeDetails(p.placeId!), resolved).catch(() => {});
        return resolved;
      }
    } catch (_err) { /* fall through */ }
    return null;
  };

  const forwardGeocodeQuery = async (q: string): Promise<Place | null> => {
    const trimmed = q.trim();
    if (trimmed.length < 3) return null;
    try {
      const bias = currentLocation
        ? `&bounds=${currentLocation.latitude - 0.5},${currentLocation.longitude - 0.5}|${currentLocation.latitude + 0.5},${currentLocation.longitude + 0.5}`
        : '';
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(trimmed)}${bias}&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (data.status === 'OK' && data.results?.[0]?.geometry?.location) {
        const r = data.results[0];
        return {
          name: r.formatted_address,
          address: r.formatted_address,
          latitude: r.geometry.location.lat,
          longitude: r.geometry.location.lng,
          placeId: r.place_id,
        };
      }
    } catch (_err) { /* fall through */ }
    return null;
  };

  const handleSubmitSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 3) return;
    Keyboard.dismiss();

    if (results.length > 0) {
      handlePickSuggestion(results[0]);
      return;
    }

    const geocoded = await forwardGeocodeQuery(trimmed);
    if (!geocoded) {
      Toast.show({type: 'error', text1: 'Address not found', text2: 'Try a more specific query or pan the map.'});
      return;
    }
    setShowResults(false);
    setResults([]);
    userTypingRef.current = false;
    recenterMap(geocoded.latitude, geocoded.longitude, 16);
    commitSelection(geocoded.latitude, geocoded.longitude, geocoded.address);
  };

  const handlePickSuggestion = async (place: Place) => {
    Keyboard.dismiss();
    const resolved = await resolvePlaceDetails(place);
    if (!resolved) {
      Toast.show({type: 'error', text1: 'Could not resolve address'});
      return;
    }
    setShowResults(false);
    setResults([]);
    userTypingRef.current = false;
    recenterMap(resolved.latitude, resolved.longitude, 16);
    commitSelection(resolved.latitude, resolved.longitude, resolved.address);
  };

  const useCurrentLocation = () => {
    if (!currentLocation) {
      Toast.show({type: 'info', text1: 'Current location unavailable'});
      return;
    }
    recenterMap(currentLocation.latitude, currentLocation.longitude, 16);
    commitSelection(currentLocation.latitude, currentLocation.longitude);
  };

  const handleConfirm = async () => {
    if (zoneStatus === 'out_of_zone') {
      Toast.show({
        type: 'error',
        text1: 'Out of zone area',
        text2: 'No company services this location. Pick a spot within an active service zone.',
      });
      return;
    }

    const result = {
      address: selectedAddress || formatCoords(selectedLat, selectedLng),
      latitude: selectedLat,
      longitude: selectedLng,
    };

    // Persist this commit into the local recents list so the home screen can
    // surface it. Fire-and-forget — a write failure shouldn't block the user
    // from continuing the booking flow.
    addRecentLocation({
      address: result.address,
      latitude: result.latitude,
      longitude: result.longitude,
      kind: isPickup ? 'pickup' : 'dropoff',
    }).catch(() => {});

    if (useBridgeCallback) {
      const cb = consumePickerCallback();
      if (cb) {
        cb(result);
        navigation.goBack();
        return;
      }
    }
    if (typeof onPick === 'function') {
      onPick(result);
      navigation.goBack();
      return;
    }

    const pickup = isPickup ? result : otherField;
    const dropoff = isPickup ? otherField : result;

    if (!pickup?.address || !dropoff?.address) {
      Toast.show({
        type: 'info',
        text1: isPickup ? 'Now pick your destination' : 'Now pick your pickup',
      });
      navigation.goBack();
      return;
    }

    navigation.replace('RideRequirements', {pickup, dropoff, scheduleMode, scheduledAt, serviceType});
  };

  const accent = isPickup ? Colors.dark.success : Colors.dark.error;
  const selectionCoordsText = formatCoords(selectedLat, selectedLng);
  // Block the primary Set-pickup button while there's an unconfirmed
  // pan in flight. Otherwise the user could tap through with stale
  // coordinates that haven't been reverse-geocoded or zone-checked yet.
  const confirmDisabled =
    awaitingConfirm ||
    !selectedAddress ||
    geocoding ||
    zoneStatus === 'out_of_zone' ||
    zoneStatus === 'checking';
  const html = buildMapHtml(startLat, startLng, pinColor, API_CONFIG.GOOGLE_MAPS_KEY);

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom','left','right']}>
      <View style={StyleSheet.absoluteFill}>
        <WebView
          ref={webViewRef}
          source={{html}}
          style={styles.map}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="always"
          onMessage={handleWebViewMessage}
          androidLayerType="hardware"
          setSupportMultipleWindows={false}
          allowsInlineMediaPlayback
        />
        {/*
          Floating loader anchored above the marker bubble. Visible from
          the moment a pan ends until the user accepts/cancels, so the
          user knows we're working and doesn't tap Set-pickup early.
        */}
        {showMarkerLoader && !pendingLocation && (
          <View pointerEvents="none" style={styles.markerLoader}>
            <ActivityIndicator size="small" color="#FFF" />
          </View>
        )}
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.topContainer}
        pointerEvents="box-none">
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{top: 10, right: 10, bottom: 10, left: 10}}>
            <Icon name="arrow-back" size={22} color={Colors.dark.text} />
          </TouchableOpacity>
          <View style={styles.titleBlock}>
            <Text style={styles.titleLabel}>
              {isPickup ? 'Pickup location' : 'Destination'}
            </Text>
          </View>
        </View>

        <View style={styles.searchCard}>
          <View style={styles.searchRow}>
            <Icon name="search" size={20} color={Colors.dark.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={handleSearchChange}
              placeholder={isPickup ? 'Search pickup address' : 'Where to?'}
              placeholderTextColor={Colors.dark.textMuted}
              returnKeyType="search"
              autoCorrect={false}
              onFocus={() => setShowResults(query.length >= 2)}
              onSubmitEditing={handleSubmitSearch}
              blurOnSubmit
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setQuery('');
                  setResults([]);
                  setShowResults(false);
                  userTypingRef.current = false;
                  setSelectedAddress('');
                }}
                hitSlop={{top: 10, right: 10, bottom: 10, left: 10}}>
                <Icon name="close" size={18} color={Colors.dark.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {!showResults && savedPlaces.length > 0 && (
            <View style={styles.savedStrip}>
              <FlatList
                data={savedPlaces}
                keyExtractor={p => p.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.savedStripContent}
                keyboardShouldPersistTaps="handled"
                renderItem={({item}) => (
                  <TouchableOpacity
                    style={styles.savedChip}
                    activeOpacity={0.85}
                    onPress={() => pickSavedPlace(item)}>
                    <Icon
                      name={iconForLabel(item.label)}
                      size={14}
                      color={Colors.dark.primary}
                    />
                    <Text style={styles.savedChipText} numberOfLines={1}>
                      {item.name || item.label || 'Saved'}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}

          {showResults && (
            <View style={styles.resultsWrap}>
              {searching && (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={Colors.dark.primary} />
                  <Text style={styles.loadingText}>Searching…</Text>
                </View>
              )}
              {!searching && results.length === 0 && query.length >= 2 && (
                <Text style={styles.noResults}>No matching places</Text>
              )}
              <FlatList
                data={results}
                keyExtractor={(item, i) => item.placeId || String(i)}
                keyboardShouldPersistTaps="handled"
                renderItem={({item}) => (
                  <TouchableOpacity
                    style={styles.resultRow}
                    onPress={() => handlePickSuggestion(item)}>
                    <View style={styles.resultIcon}>
                      <Icon name="place" size={18} color={Colors.dark.textMuted} />
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={styles.resultName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.resultAddress} numberOfLines={1}>
                        {item.address}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      <View style={styles.bottom}>
        {currentLocation && (
          <TouchableOpacity
            style={styles.myLocationBtn}
            onPress={useCurrentLocation}
            activeOpacity={0.8}>
            <Icon name="my-location" size={18} color={Colors.dark.primary} />
            <Text style={styles.myLocationText}>Use my current location</Text>
          </TouchableOpacity>
        )}

        <View style={styles.addressCard}>
          <View style={[styles.addressDot, {backgroundColor: accent}]} />
          <View style={{flex: 1}}>
            <Text style={styles.addressLabel}>
              {isPickup ? 'PICKUP' : 'DESTINATION'}
            </Text>
            <View style={styles.addressRow}>
              <Text style={styles.addressText} numberOfLines={2}>
                {geocoding && !selectedAddress ? 'Finding address…' : selectedAddress || 'Pan the map to choose'}
              </Text>
              {geocoding && selectedAddress ? (
                <ActivityIndicator size="small" color={Colors.dark.textMuted} />
              ) : null}
            </View>
            <Text style={styles.addressMeta} numberOfLines={2}>
              {geocoding
                ? `Resolving ${selectionCoordsText}…`
                : `Pin: ${selectionCoordsText}. Pan the map to adjust, then tap ${isPickup ? 'Set pickup location' : 'Set destination'}.`}
            </Text>
          </View>
        </View>

        {zoneStatus === 'checking' && (
          <View style={[styles.zoneBanner, styles.zoneBannerNeutral]}>
            <ActivityIndicator size="small" color={Colors.dark.textSecondary} />
            <Text style={styles.zoneBannerText}>Checking service area…</Text>
          </View>
        )}
        {zoneStatus === 'in_zone' && zoneMatches.length > 0 && (
          <View style={[styles.zoneBanner, styles.zoneBannerOk]}>
            <Icon name="check-circle" size={16} color={Colors.dark.success} />
            <Text style={styles.zoneBannerText} numberOfLines={1}>
              {zoneMatches.length === 1
                ? `Available with ${zoneMatches[0].companyName}`
                : `Available with ${zoneMatches.length} companies`}
            </Text>
          </View>
        )}
        {zoneStatus === 'out_of_zone' && (
          <View style={[styles.zoneBanner, styles.zoneBannerBlock]}>
            <Icon name="block" size={16} color={Colors.dark.error} />
            <Text style={[styles.zoneBannerText, {color: Colors.dark.error}]}>
              Out of zone area — no company services this location yet
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.confirmBtn,
            confirmDisabled && styles.confirmBtnDisabled,
            zoneStatus === 'out_of_zone' && styles.confirmBtnBlocked,
          ]}
          onPress={handleConfirm}
          disabled={confirmDisabled}
          activeOpacity={0.85}>
          <Text style={styles.confirmText}>
            {zoneStatus === 'out_of_zone'
              ? 'Out of zone area'
              : geocoding
                ? 'Updating location...'
              : isPickup
                ? 'Set pickup location'
                : 'Set destination'}
          </Text>
          {zoneStatus !== 'out_of_zone' && (
            <Icon name="arrow-forward" size={20} color="#FFF" />
          )}
        </TouchableOpacity>
      </View>

      {pendingLocation && (
        <View style={styles.pendingOverlay}>
          <View style={styles.pendingCard}>
            <View style={styles.pendingIconWrap}>
              <Icon name="place" size={22} color="#FFF" />
            </View>
            <Text style={styles.pendingTitle}>Use this location?</Text>
            <View style={styles.pendingButtons}>
              <TouchableOpacity
                style={[styles.pendingBtn, styles.pendingBtnCancel]}
                onPress={cancelPendingLocation}
                activeOpacity={0.85}>
                <Text style={styles.pendingBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pendingBtn, styles.pendingBtnConfirm]}
                onPress={acceptPendingLocation}
                activeOpacity={0.85}>
                <Icon name="check" size={18} color="#FFF" />
                <Text style={styles.pendingBtnConfirmText}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.dark.background},
  map: {...StyleSheet.absoluteFillObject, backgroundColor: '#f5f5f5'},

  // Sits centred over the map with a marginTop of -75 to land just
  // above the WebView's pin bubble (bubble centre is ≈29px above map
  // centre, plus the loader's own height pushes it ≈25px further up).
  markerLoader: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 28,
    height: 28,
    marginLeft: -14,
    marginTop: -78,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  topContainer: {position: 'absolute', top: 0, left: 0, right: 0},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 54 : 80,
    paddingBottom: 10,
    gap: 10,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
    ...Shadows.sm,
  },
  titleBlock: {flex: 1},
  // Sits over the (light) Google Maps tiles, so dark ink + a soft white
  // halo gives the text legibility against streets, rooftops or water
  // alike — no need for a coloured background pill.
  titleLabel: {
    ...Typography.titleMedium,
    color: '#0F172A',
    textShadowColor: 'rgba(255,255,255,0.95)',
    textShadowOffset: {width: 0, height: 0},
    textShadowRadius: 4,
  },

  searchCard: {
    marginHorizontal: 14,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
    ...Shadows.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 4,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    padding: 0,
  },
  resultsWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.06)',
    maxHeight: 280,
  },
  savedStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  savedStripContent: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(59,130,246,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.25)',
    maxWidth: 180,
  },
  savedChipText: {
    ...Typography.labelSmall,
    color: Colors.dark.text,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  loadingText: {...Typography.bodySmall, color: Colors.dark.textSecondary},
  noResults: {
    padding: 14,
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.dark.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultName: {...Typography.bodyMedium, color: Colors.dark.text},
  resultAddress: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 14,
    paddingBottom: Platform.OS === 'ios' ? 30 : 18,
    backgroundColor: Colors.dark.background,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    gap: 10,
    ...Shadows.lg,
  },
  myLocationBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(59,130,246,0.12)',
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.3)',
  },
  myLocationText: {...Typography.labelMedium, color: Colors.dark.primary},
  addressCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.dark.surface,
    padding: 14,
    borderRadius: BorderRadius.md,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  addressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 6,
  },
  addressLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addressText: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.dark.text,
  },
  addressMeta: {
    marginTop: 6,
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    lineHeight: 18,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.primary,
    paddingVertical: 15,
    borderRadius: BorderRadius.md,
    gap: 8,
  },
  confirmBtnDisabled: {
    // Stronger dim than the default 0.5 so the inactive state reads as
    // "wait for the address to refresh" rather than "still tappable".
    opacity: 0.35,
    backgroundColor: Colors.dark.surface,
  },
  confirmBtnBlocked: {
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  confirmText: {...Typography.labelLarge, color: '#FFF'},

  zoneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  zoneBannerNeutral: {
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  zoneBannerOk: {
    backgroundColor: 'rgba(34, 197, 94, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  zoneBannerBlock: {
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  zoneBannerText: {
    flex: 1,
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
  },

  // Confirmation popup shown after the user pans the map. Until they
  // accept, the bottom address card stays on the previously committed
  // selection and we don't burn API calls. The overlay is full-screen
  // and dims the map; the card sits in the lower third for one-thumb reach.
  pendingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingBottom: 24,
    zIndex: 5000,
    elevation: 25,
  },
  pendingCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
    ...Shadows.lg,
  },
  pendingIconWrap: {
    alignSelf: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  pendingTitle: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    textAlign: 'center',
    marginBottom: 14,
  },
  pendingButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  pendingBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: BorderRadius.md,
    gap: 6,
  },
  pendingBtnCancel: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pendingBtnCancelText: {
    ...Typography.labelMedium,
    color: Colors.dark.textSecondary,
  },
  pendingBtnConfirm: {
    backgroundColor: Colors.dark.primary,
  },
  pendingBtnConfirmText: {
    ...Typography.labelMedium,
    color: '#FFF',
  },
});
