import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
// @ts-ignore — .js module, no ambient declarations
import {createRide} from '../../services/rideService';
import apiClient from '../../services/apiClient';
import {setPickerCallback} from '../../services/pickerBridge';

const DELIVERY_TYPES = [
  {key: 'PACKAGE',  label: 'Package',  icon: 'inventory-2'},
  {key: 'FOOD',     label: 'Food',     icon: 'restaurant'},
  {key: 'GROCERY',  label: 'Grocery',  icon: 'shopping-bag'},
  {key: 'PHARMACY', label: 'Pharmacy', icon: 'local-pharmacy'},
  {key: 'DOCUMENT', label: 'Documents', icon: 'description'},
];
const PACKAGE_SIZES = [
  {key: 'S', label: 'Small',  desc: 'Up to 5 kg'},
  {key: 'M', label: 'Medium', desc: 'Up to 15 kg'},
  {key: 'L', label: 'Large',  desc: 'Up to 30 kg'},
];
const VEHICLE_OPTIONS = [
  {key: 'HATCHBACK', label: 'Hatchback', hint: 'Small parcels',     icon: 'directions-car'},
  {key: 'SEDAN',     label: 'Sedan',     hint: 'Up to 3 boxes',     icon: 'local-taxi'},
  {key: 'SUV',       label: 'SUV',       hint: 'Up to 6 boxes',     icon: 'airport-shuttle'},
  {key: 'VAN',       label: 'Van',       hint: 'Bulk · Furniture',  icon: 'local-shipping'},
];

type Coords = {lat: number; lng: number} | null;

export const DeliveryBookingScreen = ({navigation, route}: any) => {
  // Parcel metadata
  const [deliveryType, setDeliveryType] = useState('PACKAGE');
  const [packageSize, setPackageSize] = useState('M');
  const [weightKg, setWeightKg] = useState('');
  const [fragile, setFragile] = useState(false);
  const [proofRequired, setProofRequired] = useState(false);
  const [vehicleType, setVehicleType] = useState('SEDAN');

  // Sender / recipient
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [instructions, setInstructions] = useState('');

  // Addresses (autocomplete-backed)
  const [pickupAddress, setPickupAddress] = useState('');
  const [pickupCoords, setPickupCoords] = useState<Coords>(null);
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [dropoffCoords, setDropoffCoords] = useState<Coords>(null);

  // Address picker — pushes the same map+search LocationPickerScreen the
  // taxi flow uses; the picked result comes back through the picker
  // bridge so we can patch the right field (pickup vs drop-off).
  const openPicker = (target: 'pickup' | 'dropoff') => {
    setPickerCallback((picked) => {
      if (target === 'pickup') {
        setPickupAddress(picked.address);
        setPickupCoords({lat: picked.latitude, lng: picked.longitude});
      } else {
        setDropoffAddress(picked.address);
        setDropoffCoords({lat: picked.latitude, lng: picked.longitude});
      }
    });
    navigation.navigate('LocationPicker', {
      mode: target === 'pickup' ? 'pickup' : 'dropoff',
      useBridgeCallback: true,
      serviceType: 'DELIVERY',
      initial: target === 'pickup' && pickupCoords
        ? {address: pickupAddress, latitude: pickupCoords.lat, longitude: pickupCoords.lng}
        : target === 'dropoff' && dropoffCoords
          ? {address: dropoffAddress, latitude: dropoffCoords.lat, longitude: dropoffCoords.lng}
          : undefined,
      currentLocation: pickupCoords
        ? {latitude: pickupCoords.lat, longitude: pickupCoords.lng}
        : undefined,
    });
  };

  // Estimate
  const [fareEstimate, setFareEstimate] = useState<{fare: number; minutes: number} | null>(null);
  const [estimating, setEstimating] = useState(false);

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD'>('CARD');
  const [promoCode, setPromoCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill sender from auth
  useEffect(() => {
    try {
      const {useAuthStore} = require('../../store/authStore');
      const u = useAuthStore.getState()?.user;
      if (u?.firstName || u?.lastName) {
        setSenderName([u.firstName, u.lastName].filter(Boolean).join(' '));
      }
      if (u?.phone) setSenderPhone(u.phone);
    } catch { /* ignore */ }
  }, []);

  // Re-estimate fare when both ends + vehicle are set
  useEffect(() => {
    if (!pickupCoords || !dropoffCoords) { setFareEstimate(null); return; }
    let cancelled = false;
    setEstimating(true);
    apiClient
      .post('/api/public/dispatch/estimate', {
        pickupLatitude: pickupCoords.lat,
        pickupLongitude: pickupCoords.lng,
        dropoffLatitude: dropoffCoords.lat,
        dropoffLongitude: dropoffCoords.lng,
        vehicleType,
        jobType: 'DELIVERY',
      })
      .then(res => {
        if (cancelled) return;
        const d = res.data?.data || res.data || {};
        setFareEstimate({
          fare: Number(d.finalPrice || 0),
          minutes: Number(d.estimatedTime || 30),
        });
      })
      .catch(() => { if (!cancelled) setFareEstimate(null); })
      .finally(() => { if (!cancelled) setEstimating(false); });
    return () => { cancelled = true; };
  }, [pickupCoords?.lat, pickupCoords?.lng, dropoffCoords?.lat, dropoffCoords?.lng, vehicleType]);

  const handleBook = async () => {
    if (!pickupAddress.trim() || !dropoffAddress.trim()) {
      Alert.alert('Missing info', 'Please pick both pickup and drop-off addresses');
      return;
    }
    if (!pickupCoords || !dropoffCoords) {
      Alert.alert('Pick from suggestions', 'Tap each address field and pick a result so coordinates are set');
      return;
    }
    if (!recipientName.trim() || !recipientPhone.trim()) {
      Alert.alert('Missing info', 'Please provide recipient name and phone');
      return;
    }
    setSubmitting(true);
    try {
      const result = await createRide({
        pickup:      {latitude: pickupCoords.lat,  longitude: pickupCoords.lng,  address: pickupAddress},
        destination: {latitude: dropoffCoords.lat, longitude: dropoffCoords.lng, address: dropoffAddress},
        vehicleType,
        requirements: {passengers: 1, fragile, weightKg: parseFloat(weightKg) || undefined},
        jobType: 'DELIVERY',
        // Structured delivery metadata for owner/dispatch UIs
        deliveryDetails: {
          deliveryType,
          packageSize,
          weightKg: parseFloat(weightKg) || null,
          fragile,
          proofRequired,
          sender: {name: senderName, phone: senderPhone},
          recipient: {name: recipientName, phone: recipientPhone},
          notes: instructions || null,
        },
        // Single drop-off as a stop so dispatch + driver UIs see uniform data
        stops: [
          {
            type: 'PICKUP',
            address: pickupAddress,
            latitude: pickupCoords.lat,
            longitude: pickupCoords.lng,
            contactName: senderName || null,
            contactPhone: senderPhone || null,
            notes: null,
            instructions: null,
            proofRequired: false,
            weightGrams: weightKg ? Math.round(parseFloat(weightKg) * 1000) : null,
          },
          {
            type: 'DROPOFF',
            address: dropoffAddress,
            latitude: dropoffCoords.lat,
            longitude: dropoffCoords.lng,
            contactName: recipientName,
            contactPhone: recipientPhone,
            notes: [`${deliveryType}`, `${packageSize}`, fragile ? 'FRAGILE' : null].filter(Boolean).join(' · '),
            instructions: instructions || null,
            proofRequired,
            weightGrams: weightKg ? Math.round(parseFloat(weightKg) * 1000) : null,
          },
        ],
        // Human-readable summary for legacy job-view consumers
        instructions: [
          `Type: ${deliveryType}`,
          `Size: ${packageSize}`,
          weightKg ? `Weight: ${weightKg} kg` : null,
          fragile ? 'FRAGILE' : null,
          proofRequired ? 'PROOF OF DELIVERY REQUIRED' : null,
          `Sender: ${senderName} (${senderPhone})`,
          `Recipient: ${recipientName} (${recipientPhone})`,
          promoCode ? `Promo: ${promoCode}` : null,
          instructions,
        ].filter(Boolean).join('\n'),
        paymentMethod,
      });
      if (result.success) {
        const job = result.data || result.job || result;
        navigation.replace('SearchingDriver', {
          jobId: job.jobId || job.id,
          job: {
            ...job,
            pickup: pickupAddress,
            dropoff: dropoffAddress,
            fare: fareEstimate?.fare || 0,
            vehicleType: 'Delivery',
          },
        });
      } else {
        Alert.alert('Failed', result.message || 'Could not book delivery');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Header title="Send a Package" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Address picker rows */}
        <Card style={styles.card}>
          <TouchableOpacity onPress={() => openPicker('pickup')} style={styles.locationRow}>
            <View style={[styles.locDot, {backgroundColor: Colors.dark.success}]} />
            <Text style={[styles.locationText, !pickupAddress && {color: Colors.dark.textMuted}]} numberOfLines={2}>
              {pickupAddress || 'Pickup location'}
            </Text>
            <Icon name="search" size={18} color={Colors.dark.textSecondary} />
          </TouchableOpacity>
          <Divider spacing={Spacing.sm} />
          <TouchableOpacity onPress={() => openPicker('dropoff')} style={styles.locationRow}>
            <View style={[styles.locDot, {backgroundColor: Colors.dark.error}]} />
            <Text style={[styles.locationText, !dropoffAddress && {color: Colors.dark.textMuted}]} numberOfLines={2}>
              {dropoffAddress || 'Drop-off location'}
            </Text>
            <Icon name="search" size={18} color={Colors.dark.textSecondary} />
          </TouchableOpacity>
        </Card>

        {/* Vehicle */}
        <Text style={styles.sectionTitle}>Vehicle</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingRight: Spacing.md}}>
          {VEHICLE_OPTIONS.map(v => {
            const active = vehicleType === v.key;
            return (
              <TouchableOpacity
                key={v.key}
                style={[styles.vehicleCard, active && styles.vehicleCardActive]}
                onPress={() => setVehicleType(v.key)}
                activeOpacity={0.85}>
                <Icon name={v.icon} size={26} color={active ? '#FFF' : Colors.dark.text} />
                <Text style={[styles.vehicleLabel, active && {color: '#FFF'}]}>{v.label}</Text>
                <Text style={[styles.vehicleHint, active && {color: 'rgba(255,255,255,0.85)'}]}>{v.hint}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Delivery type */}
        <Text style={styles.sectionTitle}>What are you sending?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
          {DELIVERY_TYPES.map(t => {
            const active = deliveryType === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.typePill, active && styles.typePillActive]}
                onPress={() => setDeliveryType(t.key)}>
                <Icon name={t.icon} size={16} color={active ? '#FFF' : Colors.dark.textSecondary} />
                <Text style={[styles.typePillText, active && {color: '#FFF'}]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Package details */}
        <Text style={styles.sectionTitle}>Package details</Text>
        <Card style={styles.card}>
          <Text style={styles.fieldLabel}>Size</Text>
          <View style={styles.sizeRow}>
            {PACKAGE_SIZES.map(s => (
              <TouchableOpacity
                key={s.key}
                style={[styles.sizeBtn, packageSize === s.key && styles.sizeBtnActive]}
                onPress={() => setPackageSize(s.key)}>
                <Text style={[styles.sizeText, packageSize === s.key && styles.sizeTextActive]}>{s.key}</Text>
                <Text style={[styles.sizeLabel, packageSize === s.key && styles.sizeTextActive]}>{s.label}</Text>
                <Text style={[styles.sizeDesc, packageSize === s.key && {color: 'rgba(255,255,255,0.85)'}]}>{s.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{height: Spacing.md}} />
          <Text style={styles.fieldLabel}>Weight (optional)</Text>
          <View style={styles.fieldRow}>
            <TextInput
              style={[styles.input, {flex: 1}]}
              placeholder="e.g. 2.5"
              placeholderTextColor={Colors.dark.textMuted}
              keyboardType="decimal-pad"
              value={weightKg}
              onChangeText={t => setWeightKg(t.replace(/[^0-9.]/g, ''))}
            />
            <Text style={styles.unitText}>kg</Text>
          </View>

          <Divider spacing={Spacing.md} />
          <View style={styles.toggleRow}>
            <View style={{flex: 1}}>
              <Text style={styles.toggleLabel}>Fragile item</Text>
              <Text style={styles.toggleDesc}>Driver will handle with extra care</Text>
            </View>
            <Switch
              value={fragile}
              onValueChange={setFragile}
              trackColor={{false: Colors.dark.surfaceElevated, true: Colors.dark.primary}}
              thumbColor="#FFFFFF"
            />
          </View>
          <Divider spacing={Spacing.sm} />
          <View style={styles.toggleRow}>
            <View style={{flex: 1}}>
              <Text style={styles.toggleLabel}>Photo proof of delivery</Text>
              <Text style={styles.toggleDesc}>Driver uploads a photo when handed over</Text>
            </View>
            <Switch
              value={proofRequired}
              onValueChange={setProofRequired}
              trackColor={{false: Colors.dark.surfaceElevated, true: Colors.dark.primary}}
              thumbColor="#FFFFFF"
            />
          </View>
        </Card>

        {/* Sender / recipient */}
        <Text style={styles.sectionTitle}>Contact info</Text>
        <Card style={styles.card}>
          <Text style={styles.fieldLabel}>Sender</Text>
          <TextInput
            style={styles.input}
            placeholder="Name"
            placeholderTextColor={Colors.dark.textMuted}
            value={senderName}
            onChangeText={setSenderName}
          />
          <TextInput
            style={[styles.input, {marginTop: Spacing.sm}]}
            placeholder="Phone"
            placeholderTextColor={Colors.dark.textMuted}
            value={senderPhone}
            onChangeText={setSenderPhone}
            keyboardType="phone-pad"
          />
          <Divider spacing={Spacing.md} />
          <Text style={styles.fieldLabel}>Recipient</Text>
          <TextInput
            style={styles.input}
            placeholder="Name"
            placeholderTextColor={Colors.dark.textMuted}
            value={recipientName}
            onChangeText={setRecipientName}
          />
          <TextInput
            style={[styles.input, {marginTop: Spacing.sm}]}
            placeholder="Phone"
            placeholderTextColor={Colors.dark.textMuted}
            value={recipientPhone}
            onChangeText={setRecipientPhone}
            keyboardType="phone-pad"
          />
        </Card>

        {/* Instructions */}
        <Text style={styles.sectionTitle}>Special instructions</Text>
        <TextInput
          style={styles.textArea}
          placeholder="Building entry, security desk, leave at door…"
          placeholderTextColor={Colors.dark.textMuted}
          value={instructions}
          onChangeText={setInstructions}
          multiline
          numberOfLines={3}
        />

        {/* Estimate */}
        <Card style={styles.fareCard}>
          <View style={styles.fareRow}>
            <View style={{flex: 1}}>
              <Text style={styles.fareLabel}>Estimated Fare</Text>
              <Text style={styles.fareAmount}>
                {estimating ? '…' : fareEstimate ? `$${fareEstimate.fare.toFixed(2)}` : 'Pick addresses'}
              </Text>
            </View>
            <View style={styles.fareDivider} />
            <View style={{flex: 1}}>
              <Text style={styles.fareLabel}>Delivery time</Text>
              <Text style={styles.fareAmount}>
                {estimating ? '…' : fareEstimate ? `${fareEstimate.minutes} min` : '—'}
              </Text>
            </View>
          </View>
        </Card>

        {/* Payment */}
        <Text style={styles.sectionTitle}>Payment Method</Text>
        <View style={styles.paymentRow}>
          <TouchableOpacity
            style={[styles.payPill, paymentMethod === 'CARD' && styles.payPillActive]}
            onPress={() => setPaymentMethod('CARD')}>
            <Icon name="credit-card" size={18} color={paymentMethod === 'CARD' ? '#FFF' : Colors.dark.textSecondary} />
            <Text style={[styles.payPillText, paymentMethod === 'CARD' && styles.payPillTextActive]}>Card</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.payPill, paymentMethod === 'CASH' && styles.payPillActive]}
            onPress={() => setPaymentMethod('CASH')}>
            <Icon name="payments" size={18} color={paymentMethod === 'CASH' ? '#FFF' : Colors.dark.textSecondary} />
            <Text style={[styles.payPillText, paymentMethod === 'CASH' && styles.payPillTextActive]}>Cash</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Promo code (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter code"
          placeholderTextColor={Colors.dark.textMuted}
          value={promoCode}
          onChangeText={t => setPromoCode(t.toUpperCase())}
          autoCapitalize="characters"
        />

        <Button
          title={submitting ? 'Booking…' : 'Book Delivery'}
          onPress={handleBook}
          disabled={submitting}
          style={{marginTop: Spacing.lg}}
        />
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  card: {marginBottom: Spacing.md},
  sectionTitle: {
    ...Typography.titleSmall,
    color: Colors.dark.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
  },

  locationRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm},
  locDot: {width: 12, height: 12, borderRadius: 6, marginRight: Spacing.md},
  locationText: {
    flex: 1,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
  },

  vehicleCard: {
    width: 132,
    padding: Spacing.md,
    marginRight: Spacing.sm,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  vehicleCardActive: {
    backgroundColor: Colors.dark.primary,
    borderColor: Colors.dark.primary,
  },
  vehicleLabel: {...Typography.titleSmall, color: Colors.dark.text, marginTop: 8},
  vehicleHint: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  pillScroll: {marginBottom: Spacing.md},
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginRight: Spacing.sm,
  },
  typePillActive: {backgroundColor: Colors.dark.primary, borderColor: Colors.dark.primary},
  typePillText: {...Typography.labelMedium, color: Colors.dark.textSecondary, marginLeft: 6},

  fieldLabel: {
    ...Typography.labelSmall,
    color: Colors.dark.textSecondary,
    marginBottom: Spacing.xs,
  },
  fieldRow: {flexDirection: 'row', alignItems: 'center'},
  unitText: {...Typography.labelMedium, color: Colors.dark.textSecondary, marginLeft: Spacing.md},

  sizeRow: {flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.sm},
  sizeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 1.5,
    borderColor: Colors.dark.border,
  },
  sizeBtnActive: {borderColor: Colors.dark.primary, backgroundColor: 'rgba(59,130,246,0.12)'},
  sizeText: {...Typography.titleMedium, color: Colors.dark.textSecondary},
  sizeLabel: {...Typography.labelSmall, color: Colors.dark.textMuted, marginTop: 2},
  sizeDesc: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  sizeTextActive: {color: Colors.dark.primary},

  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  toggleLabel: {...Typography.bodyMedium, color: Colors.dark.text},
  toggleDesc: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},

  input: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  textArea: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginBottom: Spacing.md,
  },

  fareCard: {
    backgroundColor: Colors.dark.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginVertical: Spacing.md,
  },
  fareRow: {flexDirection: 'row', alignItems: 'center'},
  fareDivider: {width: 1, height: 40, backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: Spacing.xl},
  fareLabel: {...Typography.bodySmall, color: 'rgba(255,255,255,0.7)'},
  fareAmount: {...Typography.headlineSmall, color: '#FFFFFF', marginTop: 2},

  paymentRow: {flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md},
  payPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  payPillActive: {backgroundColor: Colors.dark.primary, borderColor: Colors.dark.primary},
  payPillText: {...Typography.labelMedium, color: Colors.dark.textSecondary, marginLeft: Spacing.sm},
  payPillTextActive: {color: '#FFFFFF'},
});
