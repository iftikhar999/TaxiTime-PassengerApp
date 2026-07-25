import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Image,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Button} from '../../components/ui/Button';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';

// Backend-driven vehicle list. The picker calls
// `GET /api/public/dispatch/available-vehicles?lat=&lng=` with the
// pickup coordinates and renders only the classes returned by the
// server (i.e. only fleet that belongs to a company servicing the
// pickup zone).
type VehicleType = 'SEDAN' | 'SUV' | 'HATCHBACK' | 'VAN' | 'MOTORCYCLE' | 'BICYCLE' | 'TRUCK';

type AvailableVehicle = {
  type: VehicleType;
  label: string;
  count: number;
  maxCapacity: number;
  wheelchairAccessible: boolean;
  // Both fields come from `vehicle_types` rows on the backend, which
  // the super admin manages — change them in the admin portal and the
  // picker reflects without a mobile-app deploy. May be null when the
  // server hasn't been seeded yet, in which case we render a generic
  // MaterialIcon fallback below.
  imageUrl?: string | null;
  description?: string | null;
};

// MaterialIcon fallback shown when the server response omits
// `imageUrl` or the URL fails to load. Keeps the picker usable on
// older deployments / first-time seed gaps.
const FALLBACK_ICON: Record<VehicleType, string> = {
  HATCHBACK:  'directions-car',
  SEDAN:      'local-taxi',
  SUV:        'directions-car',
  VAN:        'airport-shuttle',
  MOTORCYCLE: 'two-wheeler',
  BICYCLE:    'pedal-bike',
  TRUCK:      'local-shipping',
};

const VEHICLE_LONG_LABEL: Record<VehicleType, (cap: number) => string> = {
  HATCHBACK:  cap => `Hatchback (${cap}-seater)`,
  SEDAN:      cap => `Sedan (${cap}-seater)`,
  SUV:        cap => `SUV (${cap}-seater)`,
  VAN:        cap => `Van (${cap}-seater)`,
  MOTORCYCLE: () => 'Motorcycle',
  BICYCLE:    () => 'Bicycle',
  TRUCK:      cap => `Truck (${cap}-seater)`,
};

type Recommendation = {type: VehicleType; reason: string; wheelchair: boolean};

const recommendFromAvailable = (
  available: AvailableVehicle[],
  passengers: number,
  luggage: number,
  wheelchair: boolean,
): Recommendation | null => {
  if (!available.length) return null;
  const fits = (v: AvailableVehicle) => {
    if (passengers > v.maxCapacity) return false;
    if (wheelchair && !v.wheelchairAccessible) return false;
    return true;
  };
  const candidates = available.filter(fits);
  let chosen = candidates[0];
  if (luggage > 4 && candidates.find(c => c.type === 'SUV')) {
    chosen = candidates.find(c => c.type === 'SUV') as AvailableVehicle;
  }
  if (!chosen) chosen = available[available.length - 1];
  const reason = wheelchair
    ? `Wheelchair access available in ${chosen.label}`
    : passengers > 4
      ? `${passengers} passengers need ${chosen.label}`
      : luggage > 4
        ? `${luggage} bags fit better in ${chosen.label}`
        : `Best value for up to ${chosen.maxCapacity} passengers`;
  return {type: chosen.type, reason, wheelchair};
};

// Uber-style row. Image on the LEFT, name + capacity + description in
// the middle, status indicator on the RIGHT. Selected state gets a
// thick border highlight; disabled state goes opacity 0.5 with a
// small reason chip overriding the description line.
const VehicleRow: React.FC<{
  opt: AvailableVehicle;
  active: boolean;
  recommended: boolean;
  disabled: boolean;
  disabledReason: string | null;
  onPress: () => void;
}> = ({opt, active, recommended, disabled, disabledReason, onPress}) => {
  const [imgFailed, setImgFailed] = useState(false);
  // imageUrl comes from the backend (vehicle_types.imageUrl). No
  // hardcoded fallback URL — if the server didn't seed an image we
  // fall straight through to the MaterialIcon below.
  const uri = opt.imageUrl;
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.row,
        active && styles.rowActive,
        disabled && styles.rowDisabled,
      ]}>
      <View style={styles.rowImageWrap}>
        {imgFailed || !uri ? (
          <Icon
            name={FALLBACK_ICON[opt.type] || 'directions-car'}
            size={42}
            color={Colors.dark.primary}
          />
        ) : (
          <Image
            source={{uri}}
            style={styles.rowImage}
            resizeMode="contain"
            onError={() => setImgFailed(true)}
          />
        )}
      </View>
      <View style={styles.rowMiddle}>
        <View style={styles.rowTitleRow}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {opt.label}
          </Text>
          <View style={styles.rowCapacityChip}>
            <Icon name="person" size={12} color={Colors.dark.textSecondary} />
            <Text style={styles.rowCapacityText}>{opt.maxCapacity}</Text>
          </View>
          {recommended && !disabled && (
            <View style={styles.recommendedBadge}>
              <Text style={styles.recommendedBadgeText}>RECOMMENDED</Text>
            </View>
          )}
        </View>
        <Text
          style={[
            styles.rowDescription,
            disabled && styles.rowDescriptionDisabled,
          ]}
          numberOfLines={1}>
          {disabledReason || opt.description || ''}
        </Text>
      </View>
      <View style={styles.rowRight}>
        {active ? (
          <View style={styles.rowSelectedDot}>
            <Icon name="check" size={14} color="#FFFFFF" />
          </View>
        ) : (
          <Icon
            name="radio-button-unchecked"
            size={20}
            color={disabled ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.3)'}
          />
        )}
      </View>
    </TouchableOpacity>
  );
};

export const RideRequirementsScreen = ({navigation, route}: any) => {
  const {pickup, dropoff, stops, scheduleMode, scheduledAt, serviceType = 'TAXI'} = route.params || {};

  const [passengers, setPassengers] = useState(2);
  const [luggage, setLuggage] = useState(1);
  const [wheelchair, setWheelchair] = useState(false);
  const [towService, setTowService] = useState(false);
  const [instructions, setInstructions] = useState('');

  const [available, setAvailable] = useState<AvailableVehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [vehicleError, setVehicleError] = useState<string | null>(null);

  // Real-roads driving distance from OSRM (router.project-osrm.org —
  // free, no API key). Backend caches per-cell so the picker doesn't
  // hammer the upstream when the user nudges pins. `isApprox` flips
  // to true when OSRM is unreachable and we fall back to haversine.
  const [routeInfo, setRouteInfo] = useState<{distanceKm: number; durationMin: number; isApprox: boolean} | null>(null);
  useEffect(() => {
    const fLat = pickup?.latitude, fLng = pickup?.longitude;
    const tLat = dropoff?.latitude, tLng = dropoff?.longitude;
    if (![fLat, fLng, tLat, tLng].every(Number.isFinite)) {
      setRouteInfo(null);
      return;
    }
    let cancelled = false;
    apiClient
      .get('/api/public/route-distance', { params: { fromLat: fLat, fromLng: fLng, toLat: tLat, toLng: tLng } })
      .then((res) => {
        if (cancelled) return;
        const d = res.data?.data || {};
        setRouteInfo({
          distanceKm: Number(d.distanceKm) || 0,
          durationMin: Number(d.durationMin) || 0,
          isApprox: !!d.isApproximate || d.source !== 'osrm',
        });
      })
      .catch(() => { /* silent — picker still works without */ });
    return () => { cancelled = true; };
  }, [pickup?.latitude, pickup?.longitude, dropoff?.latitude, dropoff?.longitude]);

  useEffect(() => {
    const lat = pickup?.latitude;
    const lng = pickup?.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setLoadingVehicles(false);
      setVehicleError('Pickup coordinates are missing — please pick again.');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await apiClient.get('/api/public/dispatch/available-vehicles', {
          // serviceType filters the picker to vehicles a company has
          // licensed for this service mode (TAXI / DELIVERY / COURIER).
          // The backend reads vehicles.supportsTaxi/Delivery/Courier
          // flags via the matching column.
          params: {lat, lng, serviceType},
        });
        if (cancelled) return;
        const list: AvailableVehicle[] = Array.isArray(res.data?.vehicleTypes)
          ? res.data.vehicleTypes
          : [];
        setAvailable(list);
        if (!list.length) {
          setVehicleError(
            res.data?.inZone
              ? 'No vehicles available in your area right now.'
              : 'Your pickup is outside our service area.',
          );
        }
      } catch (_err) {
        if (cancelled) return;
        setVehicleError('Could not check available vehicles. Try again.');
      } finally {
        if (!cancelled) setLoadingVehicles(false);
      }
    })();
    return () => { cancelled = true; };
  }, [pickup?.latitude, pickup?.longitude]);

  const recommendation = recommendFromAvailable(available, passengers, luggage, wheelchair);
  const [userOverride, setUserOverride] = useState<VehicleType | null>(null);

  const isOptionDisabled = (opt: AvailableVehicle) => {
    if (passengers > opt.maxCapacity) return true;
    if (wheelchair && !opt.wheelchairAccessible) return true;
    return false;
  };
  const isOptionAvailable = (type: VehicleType) => {
    const opt = available.find(o => o.type === type);
    return !!opt && !isOptionDisabled(opt);
  };

  const overrideStillValid = userOverride !== null && isOptionAvailable(userOverride);
  const selectedType: VehicleType | null = overrideStillValid
    ? (userOverride as VehicleType)
    : recommendation?.type ?? null;
  const selectedAvailable = selectedType ? available.find(v => v.type === selectedType) : null;
  const selectedLabel = selectedAvailable
    ? VEHICLE_LONG_LABEL[selectedAvailable.type](selectedAvailable.maxCapacity)
    : '';

  const increment = (value: number, setter: (v: number) => void, max: number) => {
    if (value < max) setter(value + 1);
  };
  const decrement = (value: number, setter: (v: number) => void, min: number) => {
    if (value > min) setter(value - 1);
  };

  return (
    <Screen>
      <Header title="Ride Options" onBack={() => navigation.goBack()} />

      {/* The body is a single ScrollView so the long classes list
          (motorcycle / bicycle / truck on top of the four passenger
          classes) stays accessible without compressing the rows. The
          CTA stays pinned at the bottom outside the ScrollView. */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* Route header — pickup → dropoff with the real driving
            distance + time from OSRM. Customer sees this BEFORE
            choosing a vehicle so they know the trip size. */}
        {(pickup?.address || dropoff?.address) && (
          <View style={routeHeaderStyles.card}>
            <View style={routeHeaderStyles.row}>
              <View style={[routeHeaderStyles.dot, {backgroundColor: '#10B981'}]} />
              <Text style={routeHeaderStyles.addr} numberOfLines={2}>
                {pickup?.address || 'Pickup'}
              </Text>
            </View>
            <View style={routeHeaderStyles.connector} />
            <View style={routeHeaderStyles.row}>
              <View style={[routeHeaderStyles.dot, {backgroundColor: '#EF4444'}]} />
              <Text style={routeHeaderStyles.addr} numberOfLines={2}>
                {dropoff?.address || 'Destination'}
              </Text>
            </View>
            {routeInfo && (
              <View style={routeHeaderStyles.statsRow}>
                <View style={routeHeaderStyles.stat}>
                  <Icon name="straighten" size={14} color={Colors.dark.primary} />
                  <Text style={routeHeaderStyles.statValue}>{routeInfo.distanceKm.toFixed(1)} km</Text>
                </View>
                <View style={routeHeaderStyles.stat}>
                  <Icon name="schedule" size={14} color={Colors.dark.primary} />
                  <Text style={routeHeaderStyles.statValue}>~{routeInfo.durationMin} min</Text>
                </View>
                {routeInfo.isApprox && (
                  <Text style={routeHeaderStyles.approxNote}>· approximate</Text>
                )}
              </View>
            )}
          </View>
        )}

        {/* Compact controls live at the very top: trip-shape adjusts
            here, then the rider scans the vertical class list. Same
            order Uber uses (group-size pill above the class list). */}
        <View style={styles.controlsRow}>
          <View style={styles.miniStepper}>
            <Icon name="person" size={18} color={Colors.dark.primary} />
            <Text style={styles.miniStepperLabel} numberOfLines={1}>People</Text>
            <View style={styles.miniStepperControls}>
              <TouchableOpacity
                onPress={() => decrement(passengers, setPassengers, 1)}
                disabled={passengers <= 1}
                style={[styles.miniBtn, passengers <= 1 && styles.miniBtnDisabled]}>
                <Icon name="remove" size={16} color={passengers <= 1 ? Colors.dark.textMuted : Colors.dark.text} />
              </TouchableOpacity>
              <Text style={styles.miniStepperValue}>{passengers}</Text>
              <TouchableOpacity
                onPress={() => increment(passengers, setPassengers, 12)}
                disabled={passengers >= 12}
                style={[styles.miniBtn, passengers >= 12 && styles.miniBtnDisabled]}>
                <Icon name="add" size={16} color={passengers >= 12 ? Colors.dark.textMuted : Colors.dark.text} />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.miniStepper}>
            <Icon name="luggage" size={18} color={Colors.dark.primary} />
            <Text style={styles.miniStepperLabel} numberOfLines={1}>Bags</Text>
            <View style={styles.miniStepperControls}>
              <TouchableOpacity
                onPress={() => decrement(luggage, setLuggage, 0)}
                disabled={luggage <= 0}
                style={[styles.miniBtn, luggage <= 0 && styles.miniBtnDisabled]}>
                <Icon name="remove" size={16} color={luggage <= 0 ? Colors.dark.textMuted : Colors.dark.text} />
              </TouchableOpacity>
              <Text style={styles.miniStepperValue}>{luggage}</Text>
              <TouchableOpacity
                onPress={() => increment(luggage, setLuggage, 6)}
                disabled={luggage >= 6}
                style={[styles.miniBtn, luggage >= 6 && styles.miniBtnDisabled]}>
                <Icon name="add" size={16} color={luggage >= 6 ? Colors.dark.textMuted : Colors.dark.text} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Accessibility toggles inline. Only Wheelchair really gates
            the class list (filters out non-accessible types); Tow is
            informational and forwarded to the dispatcher. */}
        <View style={styles.toggleStrip}>
          <TouchableOpacity
            onPress={() => setWheelchair(!wheelchair)}
            style={[styles.togglePill, wheelchair && styles.togglePillActive]}
            activeOpacity={0.85}>
            <Icon name="accessible" size={14} color={wheelchair ? '#FFFFFF' : Colors.dark.textSecondary} />
            <Text style={[styles.togglePillText, wheelchair && styles.togglePillTextActive]}>Wheelchair</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTowService(!towService)}
            style={[styles.togglePill, towService && styles.togglePillActive]}
            activeOpacity={0.85}>
            <Icon name="local-shipping" size={14} color={towService ? '#FFFFFF' : Colors.dark.textSecondary} />
            <Text style={[styles.togglePillText, towService && styles.togglePillTextActive]}>Tow service</Text>
          </TouchableOpacity>
        </View>

        {/* Vehicle picker is now on the next screen (CompanyComparison)
            so the rider can pick a SPECIFIC vehicle from a SPECIFIC
            company, with that company's tariff applied to it. This
            screen only collects the requirement query (passengers,
            bags, wheelchair, tow). */}
        <View style={styles.helperBox}>
          <Icon name="info-outline" size={16} color={Colors.dark.textSecondary} />
          <Text style={styles.helperBoxText}>
            We'll show you matching vehicles from every nearby company on the next screen — pick the best fare.
          </Text>
        </View>

        {/* Single-line driver note. Mostly empty in the wild — most
            riders type a short floor / gate code or nothing. */}
        <View style={styles.instructionsBox}>
          <Icon name="edit" size={16} color={Colors.dark.textMuted} />
          <TextInput
            style={styles.instructionsInput}
            placeholder="Note for driver (gate code, floor…)"
            placeholderTextColor={Colors.dark.textMuted}
            value={instructions}
            onChangeText={setInstructions}
          />
        </View>
      </ScrollView>

      {/* Pinned CTA — go to CompanyComparison with just the rider's
          requirements. The next screen calls the new endpoint
          /api/public/dispatch/companies-with-vehicles which surfaces
          every matching online vehicle across companies, each with its
          owner-set tariff applied to the trip distance. */}
      <View style={styles.ctaContainer}>
        <Button
          title="See available vehicles"
          disabled={false}
          onPress={() => {
            navigation.navigate('CompanyComparison', {
              pickup,
              dropoff,
              stops,
              scheduleMode,
              scheduledAt,
              serviceType,
              // No `requiredVehicleType` — CompanyComparison filters by
              // requirements and surfaces ALL matching vehicles per
              // company so the rider can pick the cheapest.
              requirements: {
                passengers,
                luggage,
                wheelchair,
                towService,
                instructions,
              },
            });
          }}
        />
      </View>
    </Screen>
  );
};

// Larger plate so the photoreal AI-generated 3D vehicle renders show
// detail. Background is white because every render ships on a clean
// studio plate; tinting it dark would require alpha-cut originals.
const ROW_IMAGE_SIZE = 84;

// Route-header card styles. Kept in their own object so the file's
// long `styles` block stays focused on the picker UI.
const routeHeaderStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  row: {flexDirection: 'row', alignItems: 'center', gap: 10},
  dot: {width: 10, height: 10, borderRadius: 5},
  addr: {flex: 1, fontSize: 13, color: Colors.dark.text, lineHeight: 18},
  connector: {width: 2, height: 14, backgroundColor: 'rgba(255,255,255,0.15)', marginLeft: 4, marginVertical: 6},
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  stat: {flexDirection: 'row', alignItems: 'center', gap: 4},
  statValue: {fontSize: 12, fontWeight: '700', color: Colors.dark.text},
  approxNote: {fontSize: 11, color: Colors.dark.textMuted, fontStyle: 'italic'},
});

const styles = StyleSheet.create({
  scrollView: {flex: 1},
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },

  // Compact people + bags steppers at top
  controlsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  miniStepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  miniStepperLabel: {
    flex: 1,
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
    fontWeight: '600',
  },
  miniStepperControls: {flexDirection: 'row', alignItems: 'center', gap: 4},
  miniBtn: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: Colors.dark.surfaceElevated,
    justifyContent: 'center', alignItems: 'center',
  },
  miniBtnDisabled: {opacity: 0.4},
  miniStepperValue: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    fontWeight: '700',
    width: 22,
    textAlign: 'center',
  },

  // Accessibility pill row
  toggleStrip: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  togglePillActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  togglePillText: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
    fontWeight: '600',
  },
  togglePillTextActive: {color: '#FFFFFF'},

  // List header + states
  listSectionLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textMuted,
    letterSpacing: 1,
    marginBottom: Spacing.sm,
    marginTop: Spacing.xs,
  },
  listLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
  },
  listLoadingText: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
  },
  listEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.lg,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
  },
  listEmptyText: {flex: 1, ...Typography.bodySmall, color: Colors.dark.textSecondary},
  helperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(59,130,246,0.08)',
    borderColor: 'rgba(59,130,246,0.25)',
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.lg,
  },
  helperBoxText: {flex: 1, ...Typography.bodySmall, color: Colors.dark.textSecondary, lineHeight: 18},

  // Row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.xs,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  rowActive: {
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  rowDisabled: {
    opacity: 0.5,
  },
  rowImageWrap: {
    width: ROW_IMAGE_SIZE,
    height: ROW_IMAGE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  rowImage: {
    width: ROW_IMAGE_SIZE,
    height: ROW_IMAGE_SIZE,
  },
  rowMiddle: {flex: 1},
  rowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowTitle: {
    ...Typography.titleMedium,
    color: Colors.dark.text,
    fontWeight: '700',
  },
  rowCapacityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 6,
  },
  rowCapacityText: {
    fontSize: 11,
    color: Colors.dark.textSecondary,
    fontWeight: '600',
  },
  rowDescription: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: 2,
  },
  rowDescriptionDisabled: {
    fontStyle: 'italic',
  },
  rowRight: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowSelectedDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recommendedBadge: {
    backgroundColor: Colors.dark.success,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 4,
  },
  recommendedBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  // Inline single-line instructions
  instructionsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginTop: Spacing.md,
  },
  instructionsInput: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.dark.text,
    padding: 0,
    margin: 0,
  },

  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
    backgroundColor: Colors.dark.background,
  },
});
