import React, {useEffect, useRef, useState} from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Keyboard,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import {API_CONFIG} from '../../config/api';

export type AddressPick = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  placeId?: string;
};

type Props = {
  visible: boolean;
  initialQuery?: string;
  bias?: {lat: number; lng: number} | null;
  onClose: () => void;
  onPick: (place: AddressPick) => void;
};

/**
 * Bottom-sheet modal that runs Google Places Autocomplete and resolves
 * the selected place's lat/lng via the Details API. Reused across the
 * courier and delivery booking flows so each stop / endpoint has a real
 * map-grade pick — no manual typing of unverifiable strings.
 */
export const AddressPickerModal = ({visible, initialQuery, bias, onClose, onPick}: Props) => {
  const [query, setQuery] = useState(initialQuery || '');
  const [results, setResults] = useState<AddressPick[]>([]);
  const [loading, setLoading] = useState(false);
  const debounce = useRef<any>(null);

  useEffect(() => { if (visible) setQuery(initialQuery || ''); }, [visible, initialQuery]);

  useEffect(() => {
    if (!visible) return;
    if (debounce.current) clearTimeout(debounce.current);
    if (query.trim().length < 2) { setResults([]); return; }
    debounce.current = setTimeout(async () => {
      setLoading(true);
      try {
        const loc = bias ? `&location=${bias.lat},${bias.lng}&radius=50000` : '';
        const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}${loc}&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
        const r = await fetch(url);
        const j = await r.json();
        if (j.status === 'OK' && Array.isArray(j.predictions)) {
          setResults(j.predictions.map((p: any) => ({
            name: p.structured_formatting?.main_text || p.description,
            address: p.structured_formatting?.secondary_text || p.description,
            lat: 0,
            lng: 0,
            placeId: p.place_id,
          })));
        } else {
          setResults([]);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 280);
  }, [query, visible]);

  const resolveAndPick = async (place: AddressPick) => {
    Keyboard.dismiss();
    let resolved = place;
    if (place.placeId && (!place.lat || !place.lng)) {
      try {
        const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${place.placeId}&fields=geometry,formatted_address,name&key=${API_CONFIG.GOOGLE_MAPS_KEY}`;
        const r = await fetch(url);
        const j = await r.json();
        if (j.status === 'OK' && j.result?.geometry?.location) {
          resolved = {
            ...place,
            lat: j.result.geometry.location.lat,
            lng: j.result.geometry.location.lng,
            address: j.result.formatted_address || place.address,
          };
        }
      } catch { /* fall through with unresolved place */ }
    }
    onPick(resolved);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.searchRow}>
            <Icon name="search" size={20} color={Colors.dark.textSecondary} />
            <TextInput
              autoFocus
              style={styles.searchInput}
              placeholder="Search address or place"
              placeholderTextColor={Colors.dark.textMuted}
              value={query}
              onChangeText={setQuery}
            />
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={22} color={Colors.dark.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading && (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={Colors.dark.primary} />
              <Text style={styles.loadingText}>Searching…</Text>
            </View>
          )}

          <ScrollView keyboardShouldPersistTaps="handled" style={{maxHeight: 380}}>
            {results.map((p, i) => (
              <TouchableOpacity
                key={(p.placeId || '') + i}
                style={styles.resultRow}
                onPress={() => resolveAndPick(p)}>
                <Icon name="place" size={18} color={Colors.dark.primary} />
                <View style={{flex: 1, marginLeft: 12}}>
                  <Text style={styles.resultName}>{p.name}</Text>
                  <Text style={styles.resultAddr}>{p.address}</Text>
                </View>
              </TouchableOpacity>
            ))}
            {!loading && query.length >= 2 && results.length === 0 && (
              <Text style={styles.emptyText}>No matches. Try a different search.</Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end'},
  sheet: {
    backgroundColor: Colors.dark.background,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.lg,
    paddingTop: Spacing.md,
    minHeight: 360,
    maxHeight: '88%',
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.border,
    marginBottom: Spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginBottom: Spacing.md,
  },
  searchInput: {
    flex: 1,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    paddingHorizontal: Spacing.sm,
  },
  loadingRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm},
  loadingText: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginLeft: Spacing.sm},
  resultRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.dark.border,
  },
  resultName: {...Typography.bodyMedium, color: Colors.dark.text},
  resultAddr: {...Typography.bodySmall, color: Colors.dark.textMuted, marginTop: 2},
  emptyText: {
    ...Typography.bodyMedium,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    paddingVertical: Spacing.xl,
  },
});
