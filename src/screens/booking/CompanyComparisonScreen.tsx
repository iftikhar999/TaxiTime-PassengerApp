import React, {useState, useEffect, useCallback} from 'react';
import {View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Image} from 'react-native';
import Toast from 'react-native-toast-message';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Badge} from '../../components/ui/Badge';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';

/**
 * CompanyComparisonScreen (v2)
 *
 * Calls /api/public/dispatch/companies-with-vehicles with the rider's
 * requirements (passengers / bags / wheelchair / tow) and a pickup +
 * dropoff. The backend returns every COMPANY whose zone covers the
 * pickup AND has at least one ONLINE vehicle that satisfies the
 * requirements; each vehicle comes back with its computed fare from
 * the owner's customer_tariffs table (best active window + highest
 * priority tariff applied to the haversine trip distance).
 *
 * Riders see one card per company, each containing a list of that
 * company's matching vehicles sorted cheapest-first. Tapping a
 * vehicle selects it; tapping Continue proceeds to BookingConfirmation
 * with the chosen vehicle and company locked in.
 */

interface Vehicle {
  vehicleId: string;
  vehicleType: string;
  vehicleTypeName: string;
  make?: string;
  model?: string;
  year?: number;
  photo?: string | null;
  capacity: number;
  bagCapacity: number;
  hasTow: boolean;
  wheelchairAccessible: boolean;
  driverId: string;
  driverName: string;
  fare: number;
  currency: string;
  tariffId?: string;
  tariffName?: string;
}

interface CompanyWithVehicles {
  id: string;
  name: string;
  currency: string;
  vehicles: Vehicle[];
}

export const CompanyComparisonScreen = ({navigation, route}: any) => {
  const {pickup, dropoff, stops, scheduleMode, scheduledAt, serviceType, requirements} = route.params || {};

  const [companies, setCompanies] = useState<CompanyWithVehicles[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tripInfo, setTripInfo] = useState<{distanceKm: number; durationMinutes: number} | null>(null);
  const [selected, setSelected] = useState<{companyId: string; vehicleId: string} | null>(null);

  const fetchCompanies = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      if (pickup?.latitude == null || dropoff?.latitude == null) {
        setError('Missing pickup or destination coordinates.');
        setLoading(false);
        return;
      }
      const params = new URLSearchParams({
        pickupLat: String(pickup.latitude),
        pickupLng: String(pickup.longitude),
        dropoffLat: String(dropoff.latitude),
        dropoffLng: String(dropoff.longitude),
        passengers: String(requirements?.passengers ?? 1),
        bags: String(requirements?.luggage ?? 0),
        wheelchair: String(!!requirements?.wheelchair),
        tow: String(!!requirements?.towService),
        serviceMode: serviceType === 'COURIER' ? 'COURIER' : serviceType === 'FOOD' ? 'DELIVERY' : 'TAXI',
      });
      const res = await apiClient.get(`/api/public/dispatch/companies-with-vehicles?${params.toString()}`);
      if (res.data?.success) {
        setCompanies(res.data.companies || []);
        setTripInfo({
          distanceKm: res.data.distanceKm || 0,
          durationMinutes: res.data.durationMinutes || 0,
        });
        // Auto-select the cheapest vehicle across all companies so the
        // rider always has a sane default; they can override.
        const flat = (res.data.companies || []).flatMap((c: CompanyWithVehicles) =>
          c.vehicles.map(v => ({companyId: c.id, vehicleId: v.vehicleId, fare: v.fare})),
        );
        if (flat.length > 0) {
          flat.sort((a: any, b: any) => a.fare - b.fare);
          setSelected({companyId: flat[0].companyId, vehicleId: flat[0].vehicleId});
        } else {
          setSelected(null);
        }
      } else {
        setCompanies([]);
        setError(res.data?.message || 'No vehicles available right now.');
      }
    } catch (err: any) {
      console.error('CompanyComparison fetch failed:', err);
      setError(err?.response?.data?.message || 'Failed to load companies. Try again.');
    } finally {
      setLoading(false);
    }
  }, [pickup, dropoff, requirements, serviceType]);

  useEffect(() => { fetchCompanies(); }, [fetchCompanies]);

  // Cheapest fare across all companies — gets the "Best Price" pill
  // so the rider can spot it instantly.
  const cheapestFare = (() => {
    let min = Infinity;
    for (const c of companies) for (const v of c.vehicles) if (v.fare < min) min = v.fare;
    return Number.isFinite(min) ? min : null;
  })();

  const selectedVehicle = (() => {
    if (!selected) return null;
    const c = companies.find(x => x.id === selected.companyId);
    if (!c) return null;
    return c.vehicles.find(x => x.vehicleId === selected.vehicleId) || null;
  })();
  const selectedCompany = selected ? companies.find(c => c.id === selected.companyId) || null : null;

  const handleContinue = () => {
    if (!selected || !selectedVehicle || !selectedCompany) {
      Toast.show({type: 'error', text1: 'Pick a vehicle to continue'});
      return;
    }
    navigation.navigate('BookingConfirmation', {
      company: {id: selectedCompany.id, name: selectedCompany.name},
      pickup,
      dropoff,
      stops,
      vehicleId: selectedVehicle.vehicleId,
      vehicleType: selectedVehicle.vehicleType,
      vehicleTypeName: selectedVehicle.vehicleTypeName,
      vehicleImageUrl: selectedVehicle.photo || null,
      driverId: selectedVehicle.driverId,
      fare: selectedVehicle.fare,
      currency: selectedVehicle.currency,
      tariffId: selectedVehicle.tariffId,
      requirements: requirements || null,
      serviceType,
      scheduleMode,
      scheduledAt,
    });
  };

  return (
    <Screen>
      <Header title="Choose your vehicle" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Trip summary */}
        {tripInfo && (
          <View style={styles.tripBar}>
            <View style={styles.tripBarItem}>
              <Icon name="straighten" size={14} color={Colors.dark.primary} />
              <Text style={styles.tripBarText}>{tripInfo.distanceKm.toFixed(1)} km</Text>
            </View>
            <View style={styles.tripBarItem}>
              <Icon name="schedule" size={14} color={Colors.dark.primary} />
              <Text style={styles.tripBarText}>~{tripInfo.durationMinutes} min</Text>
            </View>
            {requirements?.passengers > 0 && (
              <View style={styles.tripBarItem}>
                <Icon name="person" size={14} color={Colors.dark.textSecondary} />
                <Text style={styles.tripBarText}>{requirements.passengers}</Text>
              </View>
            )}
            {requirements?.luggage > 0 && (
              <View style={styles.tripBarItem}>
                <Icon name="luggage" size={14} color={Colors.dark.textSecondary} />
                <Text style={styles.tripBarText}>{requirements.luggage}</Text>
              </View>
            )}
            {requirements?.wheelchair && (
              <View style={styles.tripBarItem}>
                <Icon name="accessible" size={14} color={Colors.dark.success} />
              </View>
            )}
          </View>
        )}

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.dark.primary} />
            <Text style={styles.loadingText}>Finding online vehicles near you…</Text>
          </View>
        ) : error ? (
          <View style={styles.emptyBox}>
            <Icon name="error-outline" size={32} color={Colors.dark.textMuted} />
            <Text style={styles.emptyText}>{error}</Text>
          </View>
        ) : companies.length === 0 ? (
          <View style={styles.emptyBox}>
            <Icon name="info-outline" size={32} color={Colors.dark.textMuted} />
            <Text style={styles.emptyText}>
              No companies have a matching online vehicle right now. Try adjusting passengers / bags / accessibility, or try again shortly.
            </Text>
          </View>
        ) : (
          companies.map(company => (
            <Card key={company.id} style={styles.companyCard}>
              <View style={styles.companyHeader}>
                <View style={styles.companyAvatar}>
                  <Text style={styles.companyAvatarText}>{company.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.companyHeaderText}>
                  <Text style={styles.companyName}>{company.name}</Text>
                  <Text style={styles.companySub}>{company.vehicles.length} matching vehicle{company.vehicles.length === 1 ? '' : 's'}</Text>
                </View>
              </View>
              {company.vehicles.map(v => {
                const isSelected = selected?.companyId === company.id && selected?.vehicleId === v.vehicleId;
                const isCheapest = cheapestFare !== null && v.fare === cheapestFare;
                return (
                  <TouchableOpacity
                    key={v.vehicleId}
                    activeOpacity={0.85}
                    onPress={() => setSelected({companyId: company.id, vehicleId: v.vehicleId})}
                    style={[styles.vehicleRow, isSelected && styles.vehicleRowActive]}>
                    {v.photo ? (
                      <Image source={{uri: v.photo}} style={styles.vehiclePhoto} />
                    ) : (
                      <View style={[styles.vehiclePhoto, styles.vehiclePhotoEmpty]}>
                        <Icon name="directions-car" size={28} color={Colors.dark.textMuted} />
                      </View>
                    )}
                    <View style={styles.vehicleBody}>
                      <View style={styles.vehicleNameRow}>
                        <Text style={styles.vehicleName} numberOfLines={1}>{v.vehicleTypeName}</Text>
                        {isCheapest && <Badge label="Best price" />}
                      </View>
                      <Text style={styles.vehicleSub} numberOfLines={1}>
                        {[v.make, v.model, v.year].filter(Boolean).join(' ') || `Driver: ${v.driverName}`}
                      </Text>
                      <View style={styles.vehicleAttrs}>
                        <View style={styles.attrPill}>
                          <Icon name="person" size={11} color={Colors.dark.textMuted} />
                          <Text style={styles.attrText}>{v.capacity}</Text>
                        </View>
                        {v.bagCapacity > 0 && (
                          <View style={styles.attrPill}>
                            <Icon name="luggage" size={11} color={Colors.dark.textMuted} />
                            <Text style={styles.attrText}>{v.bagCapacity}</Text>
                          </View>
                        )}
                        {v.wheelchairAccessible && (
                          <View style={[styles.attrPill, styles.attrPillBlue]}>
                            <Icon name="accessible" size={11} color={Colors.dark.primary} />
                          </View>
                        )}
                        {v.hasTow && (
                          <View style={[styles.attrPill, styles.attrPillAmber]}>
                            <Icon name="local-shipping" size={11} color={Colors.dark.warning} />
                          </View>
                        )}
                      </View>
                    </View>
                    <View style={styles.fareCol}>
                      <Text style={styles.fareValue}>{v.currency} {v.fare.toFixed(2)}</Text>
                      {isSelected && (
                        <View style={styles.checkDot}>
                          <Icon name="check" size={12} color="#FFFFFF" />
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </Card>
          ))
        )}
      </ScrollView>

      {/* Continue CTA — pinned. Disabled until a vehicle is selected. */}
      <View style={styles.ctaBar}>
        <View style={styles.ctaSummary}>
          {selectedVehicle && selectedCompany ? (
            <>
              <Text style={styles.ctaPrimary}>{selectedVehicle.currency} {selectedVehicle.fare.toFixed(2)}</Text>
              <Text style={styles.ctaSecondary} numberOfLines={1}>{selectedVehicle.vehicleTypeName} · {selectedCompany.name}</Text>
            </>
          ) : (
            <Text style={styles.ctaSecondary}>Pick a vehicle</Text>
          )}
        </View>
        <TouchableOpacity
          disabled={!selectedVehicle}
          onPress={handleContinue}
          style={[styles.ctaButton, !selectedVehicle && styles.ctaButtonDisabled]}>
          <Text style={styles.ctaButtonText}>Continue</Text>
          <Icon name="arrow-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {padding: Spacing.xl, paddingBottom: 140},
  tripBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  tripBarItem: {flexDirection: 'row', alignItems: 'center', gap: 4},
  tripBarText: {...Typography.labelSmall, color: Colors.dark.text},
  loadingBox: {alignItems: 'center', paddingVertical: 64, gap: Spacing.md},
  loadingText: {...Typography.bodySmall, color: Colors.dark.textSecondary},
  emptyBox: {alignItems: 'center', paddingVertical: 48, gap: Spacing.md, paddingHorizontal: Spacing.lg},
  emptyText: {...Typography.bodySmall, color: Colors.dark.textSecondary, textAlign: 'center', lineHeight: 20},

  companyCard: {marginBottom: Spacing.lg, padding: Spacing.lg},
  companyHeader: {flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md},
  companyAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  companyAvatarText: {...Typography.titleMedium, color: '#FFFFFF', fontWeight: '700'},
  companyHeaderText: {flex: 1},
  companyName: {...Typography.titleSmall, color: Colors.dark.text},
  companySub: {...Typography.labelSmall, color: Colors.dark.textMuted, marginTop: 2},

  vehicleRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.background,
    borderWidth: 1.5, borderColor: 'transparent',
    marginBottom: Spacing.sm,
  },
  vehicleRowActive: {
    borderColor: Colors.dark.primary,
    backgroundColor: 'rgba(59,130,246,0.08)',
  },
  vehiclePhoto: {width: 64, height: 48, borderRadius: BorderRadius.sm, backgroundColor: Colors.dark.surface},
  vehiclePhotoEmpty: {justifyContent: 'center', alignItems: 'center'},
  vehicleBody: {flex: 1, gap: 2},
  vehicleNameRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
  vehicleName: {...Typography.bodyMedium, color: Colors.dark.text, fontWeight: '600'},
  vehicleSub: {...Typography.labelSmall, color: Colors.dark.textMuted},
  vehicleAttrs: {flexDirection: 'row', gap: 4, marginTop: 4, flexWrap: 'wrap'},
  attrPill: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    paddingHorizontal: 6, paddingVertical: 2,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.sm,
  },
  attrPillBlue: {backgroundColor: 'rgba(59,130,246,0.15)'},
  attrPillAmber: {backgroundColor: 'rgba(234,179,8,0.15)'},
  attrText: {fontSize: 10, color: Colors.dark.textMuted, fontWeight: '600'},

  fareCol: {alignItems: 'flex-end', gap: 4},
  fareValue: {...Typography.titleSmall, color: Colors.dark.text, fontWeight: '700'},
  checkDot: {
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center', alignItems: 'center',
  },

  ctaBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.dark.surface,
    borderTopWidth: 1, borderTopColor: Colors.dark.border,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  ctaSummary: {flex: 1},
  ctaPrimary: {...Typography.titleMedium, color: Colors.dark.text, fontWeight: '700'},
  ctaSecondary: {...Typography.labelSmall, color: Colors.dark.textMuted, marginTop: 2},
  ctaButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.dark.primary,
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  ctaButtonDisabled: {opacity: 0.5},
  ctaButtonText: {...Typography.bodyMedium, color: '#FFFFFF', fontWeight: '600'},
});
