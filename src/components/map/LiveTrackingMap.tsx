import React, {useEffect, useRef} from 'react';
import {View, Text, StyleSheet, ActivityIndicator} from 'react-native';
import MapView, {Marker, PROVIDER_GOOGLE, Region} from 'react-native-maps';
import {useSettingsStore} from '../../store/settingsStore';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import {darkMapStyle} from '../../theme/mapStyle';

export type LatLng = {latitude: number; longitude: number};

type Props = {
  /** The rider's pickup point. Rendered as a green dot when provided. */
  pickup?: LatLng | null;
  /** The current driver GPS fix (updates as socket events arrive). */
  driver?: LatLng | null;
  /** Optional final destination (renders only if shown === true). */
  destination?: LatLng | null;
  /** When true, also render the destination marker. Off by default — during
   *  the "driver heading to pickup" phase the destination is distracting. */
  showDestination?: boolean;
  /** Status line shown below the map (e.g. "Your driver is on the way"). */
  statusText?: string;
  /** Extra bottom padding so Google's geographic center isn't hidden behind
   *  a bottom sheet drawn over the map. */
  bottomPadding?: number;
  style?: any;
};

// Qatar / Doha — used only when we have nothing else to center on. In practice
// we always have at least a pickup, so this is a last-resort fallback.
const FALLBACK_REGION: Region = {
  latitude: 25.2854,
  longitude: 51.531,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

/**
 * Live map that tracks the assigned driver as they approach pickup (or the
 * destination during the ride). Replaces the static "grid placeholder" that
 * previously stood in on DriverAssigned / DriverArrived.
 *
 * Behavior:
 *   • Initial region: centered on pickup if provided, else driver, else fallback
 *   • When driver location updates, we fit both pickup + driver into view so
 *     the rider can see the gap closing as the car approaches
 *   • While the driver fix hasn't arrived yet, we show a small "locating" badge
 */
export const LiveTrackingMap: React.FC<Props> = ({
  pickup,
  driver,
  destination,
  showDestination = false,
  statusText,
  bottomPadding = 0,
  style,
}) => {
  const mapRef = useRef<MapView>(null);

  // Pick the best starting region so the map isn't empty for a second while we
  // wait for the driver's first location ping.
  const initialRegion: Region = pickup
    ? {...pickup, latitudeDelta: 0.02, longitudeDelta: 0.02}
    : driver
    ? {...driver, latitudeDelta: 0.02, longitudeDelta: 0.02}
    : FALLBACK_REGION;

  // Whenever the driver location changes, ask the map to fit pickup + driver
  // (and destination if visible) into view with some padding. Skipped when we
  // don't have at least two points yet — a single-marker fit zooms in too far.
  useEffect(() => {
    if (!mapRef.current) return;
    const coords: LatLng[] = [];
    if (pickup) coords.push(pickup);
    if (driver) coords.push(driver);
    if (showDestination && destination) coords.push(destination);
    if (coords.length < 2) return;
    mapRef.current.fitToCoordinates(coords, {
      edgePadding: {top: 80, right: 60, bottom: Math.max(120, bottomPadding), left: 60},
      animated: true,
    });
  }, [pickup, driver, destination, showDestination, bottomPadding]);

  return (
    <View style={[styles.container, style]}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        // Map type honours the passenger Settings preference. Satellite
        // overlays roads on the imagery; standard uses our dark theme
        // tile palette. customMapStyle is only meaningful for "standard".
        mapType={useSettingsStore.getState().mapType === 'satellite' ? 'hybrid' : 'standard'}
        customMapStyle={useSettingsStore.getState().mapType === 'satellite' ? undefined : darkMapStyle}
        showsCompass={false}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        mapPadding={{top: 0, right: 0, bottom: bottomPadding, left: 0}}>
        {pickup ? (
          <Marker coordinate={pickup} anchor={{x: 0.5, y: 0.5}}>
            <View style={styles.pickupMarker}>
              <View style={styles.pickupInner} />
            </View>
          </Marker>
        ) : null}
        {showDestination && destination ? (
          <Marker coordinate={destination} anchor={{x: 0.5, y: 1}}>
            <View style={styles.destinationMarker}>
              <Icon name="place" size={18} color="#fff" />
            </View>
          </Marker>
        ) : null}
        {driver ? (
          <Marker coordinate={driver} anchor={{x: 0.5, y: 0.5}}>
            <View style={styles.driverMarker}>
              <Icon name="local-taxi" size={18} color="#fff" />
            </View>
          </Marker>
        ) : null}
      </MapView>

      {!driver ? (
        <View style={styles.locatingBadge} pointerEvents="none">
          <ActivityIndicator size="small" color={Colors.dark.primary} />
          <Text style={styles.locatingText}>Locating driver…</Text>
        </View>
      ) : null}

      {statusText ? (
        <View style={styles.statusBadge} pointerEvents="none">
          <Icon name="directions-car" size={14} color={Colors.dark.primary} />
          <Text style={styles.statusText}>{statusText}</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#0A1020'},

  pickupMarker: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.dark.success,
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#fff',
  },
  destinationMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.dark.error,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  driverMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.dark.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: {width: 0, height: 2},
    shadowRadius: 4,
    elevation: 4,
  },

  locatingBadge: {
    position: 'absolute',
    top: Spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  locatingText: {
    ...Typography.labelMedium,
    color: Colors.dark.text,
  },

  statusBadge: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    gap: Spacing.xs,
  },
  statusText: {
    ...Typography.labelSmall,
    color: Colors.dark.text,
  },
});
