import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Keyboard,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import {Screen} from '../../components/layout/Screen';
import {Chip} from '../../components/ui/Chip';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';
import {API_CONFIG} from '../../config/api';

type Place = {name: string; address: string; lat: number; lng: number; placeId?: string};
type SavedPlace = {id: string; label: string; address: string; latitude?: number; longitude?: number};

// No hardcoded demo places. All search comes from Google Places Autocomplete
// using the API key in API_CONFIG.GOOGLE_MAPS_KEY. Recent destinations are
// loaded from the passenger's real ride history.
const FALLBACK_PLACES: Place[] = [];

export const DestinationSearchScreen = ({navigation, route}: any) => {
  const passedLocation = route?.params?.currentLocation;
  const [pickupText, setPickupText] = useState('');
  const [dropoffText, setDropoffText] = useState('');
  const [currentLocation, setCurrentLocation] = useState(passedLocation || null);
  const [searchResults, setSearchResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [recentPlaces, setRecentPlaces] = useState<Place[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const debounceRef = useRef<any>(null);
  const dropoffRef = useRef<TextInput>(null);

  useEffect(() => {
    // Get current location for pickup
    if (!currentLocation) {
      if (Platform.OS === 'android') {
        PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION).then(() => {
          getLocation();
        });
      } else {
        getLocation();
      }
    } else {
      reverseGeocode(currentLocation.latitude, currentLocation.longitude);
    }
    loadSavedPlaces();
    loadRecentRides();
    setTimeout(() => dropoffRef.current?.focus(), 300);
  }, []);

  /** Load real saved places from backend — empty list when user has none. */
  const loadSavedPlaces = async () => {
    try {
      const res = await apiClient.get('/api/passenger/saved-places');
      const places: SavedPlace[] = Array.isArray(res.data?.data) ? res.data.data : [];
      setSavedPlaces(places);
    } catch (_err) { setSavedPlaces([]); }
  };

  /** Real recent from ride history (dropoffs). */
  const loadRecentRides = async () => {
    try {
      const res = await apiClient.get('/api/passenger/rides/history', {params: {limit: 10}});
      const rides = Array.isArray(res.data?.data) ? res.data.data : [];
      const seen = new Set<string>();
      const places: Place[] = [];
      for (const r of rides) {
        const addr = r.dropoffAddress;
        if (!addr || seen.has(addr)) continue;
        seen.add(addr);
        places.push({
          name: addr.split(',')[0] || addr,
          address: addr,
          lat: r.dropoffLatitude,
          lng: r.dropoffLongitude,
        });
        if (places.length >= 5) break;
      }
      setRecentPlaces(places);
    } catch (_err) { setRecentPlaces([]); }
  };

  const getLocation = () => {
    Geolocation.getCurrentPosition(
      pos => {
        const loc = {latitude: pos.coords.latitude, longitude: pos.coords.longitude};
        setCurrentLocation(loc);
        reverseGeocode(loc.latitude, loc.longitude);
      },
      () => {
        // Don't hardcode a Sydney fallback — leave blank so the user knows
        // permission is needed. They can type a pickup manually.
        setPickupText('');
        setCurrentLocation(null);
      },
      {enableHighAccuracy: true, timeout: 10000},
    );
  };

  /** Reverse-geocode current coords to a real human address using Google Geocoding. */
  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (data.status === 'OK' && data.results?.[0]?.formatted_address) {
        setPickupText(data.results[0].formatted_address);
        return;
      }
    } catch (_err) { /* fall through */ }
    // Last resort — show coords so the user still has SOMETHING
    setPickupText(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
  };

  /** Type-ahead search via Google Places Autocomplete. Debounced 300ms. */
  const handleSearch = (text: string) => {
    setDropoffText(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (text.length < 2) { setSearchResults([]); setSearching(false); return; }
    debounceRef.current = setTimeout(() => doAutocomplete(text), 300);
  };

  const doAutocomplete = async (query: string) => {
    setSearching(true);
    try {
      // Bias toward the user's current location so local results show first
      const location = currentLocation
        ? `&location=${currentLocation.latitude},${currentLocation.longitude}&radius=50000`
        : '';
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}${location}&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (data.status === 'OK' && Array.isArray(data.predictions)) {
        setSearchResults(data.predictions.map((p: any) => ({
          name: p.structured_formatting?.main_text || p.description,
          address: p.structured_formatting?.secondary_text || p.description,
          lat: 0, // resolved via details call on selection
          lng: 0,
          placeId: p.place_id,
        })));
      } else {
        // Fall back to local matching if API denies/empty
        const q = query.toLowerCase();
        setSearchResults(
          FALLBACK_PLACES.filter(p => p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q))
        );
      }
    } catch (_err) {
      const q = query.toLowerCase();
      setSearchResults(
        FALLBACK_PLACES.filter(p => p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q))
      );
    } finally {
      setSearching(false);
    }
  };

  /** When picking a Google Places suggestion, fetch its lat/lng via Details API. */
  const resolvePlaceDetails = async (place: Place): Promise<Place> => {
    if (!place.placeId || (place.lat && place.lng)) return place;
    try {
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${place.placeId}&fields=geometry,formatted_address,name&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (data.status === 'OK' && data.result?.geometry?.location) {
        return {
          ...place,
          lat: data.result.geometry.location.lat,
          lng: data.result.geometry.location.lng,
          address: data.result.formatted_address || place.address,
        };
      }
    } catch (_err) { /* fall through */ }
    return place;
  };

  const handleSelectPlace = async (place: Place) => {
    Keyboard.dismiss();
    const resolved = await resolvePlaceDetails(place);
    navigation.navigate('RideRequirements', {
      pickup: {
        address: pickupText || 'Current Location',
        latitude: currentLocation?.latitude,
        longitude: currentLocation?.longitude,
      },
      dropoff: {
        address: resolved.address.startsWith(resolved.name) ? resolved.address : `${resolved.name}, ${resolved.address}`,
        latitude: resolved.lat,
        longitude: resolved.lng,
      },
    });
  };

  /** Pick a real saved place (Home/Work/Custom) only — no hardcoded addresses. */
  const handleSavedPlace = (sp: SavedPlace) => {
    if (sp.latitude == null || sp.longitude == null) return;
    handleSelectPlace({
      name: sp.label === 'CUSTOM' ? (sp.address.split(',')[0] || 'Saved') : sp.label.charAt(0) + sp.label.slice(1).toLowerCase(),
      address: sp.address,
      lat: sp.latitude,
      lng: sp.longitude,
    });
  };

  const displayResults = dropoffText.length >= 2 ? searchResults : recentPlaces;
  const sectionTitle = dropoffText.length >= 2
    ? (searching ? 'SEARCHING…' : `${searchResults.length} RESULT${searchResults.length === 1 ? '' : 'S'}`)
    : 'RECENT DESTINATIONS';

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color={Colors.dark.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>A&B TAXI</Text>
      </View>

      {/* Input fields */}
      <View style={styles.inputSection}>
        <View style={styles.inputRow}>
          <View style={styles.dotColumn}>
            <View style={[styles.dot, {backgroundColor: Colors.dark.success}]} />
            <View style={styles.dottedLine} />
            <View style={[styles.dot, {backgroundColor: Colors.dark.error}]} />
          </View>

          <View style={styles.inputColumn}>
            {/* Pickup */}
            <View style={styles.inputBox}>
              <TextInput
                style={styles.inputTextInput}
                value={pickupText}
                onChangeText={setPickupText}
                placeholder="Pickup location"
                placeholderTextColor={Colors.dark.textMuted}
              />
              {pickupText ? (
                <TouchableOpacity onPress={() => setPickupText('')}>
                  <Icon name="close" size={16} color={Colors.dark.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Dropoff */}
            <View style={[styles.inputBox, styles.inputBoxActive]}>
              <TextInput
                ref={dropoffRef}
                style={styles.inputTextInput}
                value={dropoffText}
                onChangeText={handleSearch}
                placeholder="Where to?"
                placeholderTextColor={Colors.dark.textMuted}
                autoFocus
                returnKeyType="search"
              />
              {dropoffText ? (
                <TouchableOpacity onPress={() => { setDropoffText(''); setSearchResults([]); }}>
                  <Icon name="close" size={16} color={Colors.dark.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.addStopBtn}
          onPress={() => navigation.navigate('MultiStopEditor')}>
          <Icon name="add" size={18} color={Colors.dark.primary} />
          <Text style={styles.addStopText}>Add Stop</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {/* Saved Places — real list from /api/passenger/saved-places (only shown when typing nothing) */}
        {dropoffText.length < 2 && savedPlaces.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>SAVED PLACES</Text>
            <View style={styles.chipRow}>
              {savedPlaces.map(sp => {
                const safeLabel = sp.label || '';
                const safeAddr = sp.address || '';
                const chipLabel = safeLabel === 'CUSTOM'
                  ? (safeAddr.split(',')[0] || 'Saved')
                  : (safeLabel ? safeLabel.charAt(0) + safeLabel.slice(1).toLowerCase() : 'Saved');
                return (
                  <Chip
                    key={sp.id}
                    label={chipLabel}
                    icon={safeLabel === 'HOME' ? 'home' : safeLabel === 'WORK' ? 'work' : 'place'}
                    onPress={() => handleSavedPlace(sp)}
                  />
                );
              })}
            </View>
          </>
        )}

        {/* Results / Recent */}
        <Text style={[styles.sectionTitle, dropoffText.length < 2 && {marginTop: Spacing.xxl}]}>
          {sectionTitle}
        </Text>
        {displayResults.length === 0 && dropoffText.length >= 2 ? (
          <View style={styles.emptyState}>
            <Icon name="search-off" size={40} color={Colors.dark.textMuted} />
            <Text style={styles.emptyText}>No places found for "{dropoffText}"</Text>
          </View>
        ) : (
          displayResults.map((place, index) => (
            <TouchableOpacity
              key={index}
              style={styles.resultItem}
              onPress={() => handleSelectPlace(place)}
              activeOpacity={0.7}>
              <View style={styles.resultIconWrap}>
                <Icon
                  name={dropoffText.length >= 2 ? 'place' : 'access-time'}
                  size={20}
                  color={dropoffText.length >= 2 ? Colors.dark.primary : Colors.dark.textMuted}
                />
              </View>
              <View style={styles.resultTextWrap}>
                <Text style={styles.resultName}>{place.name}</Text>
                <Text style={styles.resultAddress}>{place.address}</Text>
              </View>
              <Icon name="chevron-right" size={20} color={Colors.dark.textMuted} style={{opacity: 0.5}} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backBtn: {width: 40, height: 40, justifyContent: 'center', alignItems: 'center'},
  headerTitle: {...Typography.titleMedium, color: Colors.dark.text, marginLeft: 8},
  inputSection: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.border,
  },
  inputRow: {flexDirection: 'row', alignItems: 'stretch'},
  dotColumn: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  dot: {width: 10, height: 10, borderRadius: 5},
  dottedLine: {
    flex: 1,
    width: 2,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: Colors.dark.textMuted,
    marginVertical: 4,
  },
  inputColumn: {flex: 1, marginLeft: Spacing.sm, gap: Spacing.sm},
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    paddingHorizontal: Spacing.md,
    minHeight: 48,
  },
  inputBoxActive: {borderColor: Colors.dark.primary},
  inputTextInput: {
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    flex: 1,
    paddingVertical: 12,
  },
  addStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingLeft: 32,
  },
  addStopText: {
    ...Typography.labelMedium,
    color: Colors.dark.primary,
    marginLeft: Spacing.xs,
  },
  scrollContent: {flex: 1},
  scrollInner: {padding: Spacing.lg, paddingBottom: Spacing.huge},
  sectionTitle: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 1,
    marginBottom: Spacing.md,
  },
  chipRow: {flexDirection: 'row'},
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.border,
  },
  resultIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultTextWrap: {flex: 1, marginLeft: Spacing.md},
  resultName: {...Typography.titleSmall, color: Colors.dark.text},
  resultAddress: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
  emptyState: {alignItems: 'center', paddingVertical: 40},
  emptyText: {...Typography.bodyMedium, color: Colors.dark.textMuted, marginTop: 12},
});
