/**
 * SavedPlacesScreen
 *
 * CRUD for `user.preferences.savedPlaces`. Backed by
 *   GET    /api/passenger/saved-places
 *   POST   /api/passenger/saved-places        { name, label, address, latitude, longitude }
 *   PUT    /api/passenger/saved-places/:id    (partial)
 *   DELETE /api/passenger/saved-places/:id
 *
 * Add/Edit flow: tapping "Add" or the edit icon opens LocationPicker in
 * dropoff mode; on confirm the onPick callback receives { address, latitude,
 * longitude } and we open a small name/label prompt before POSTing.
 */
import React, {useEffect, useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Card} from '../../components/ui/Card';
import {Divider} from '../../components/ui/Divider';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import apiClient from '../../services/apiClient';
import {setPickerCallback} from '../../services/pickerBridge';

type SavedPlace = {
  id: string;
  name: string;
  label?: string; // 'HOME' | 'WORK' | 'CUSTOM'
  address: string;
  latitude?: number;
  longitude?: number;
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

export const SavedPlacesScreen = ({navigation}: any) => {
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [pendingLocation, setPendingLocation] = useState<{address: string; latitude: number; longitude: number} | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [labelInput, setLabelInput] = useState('CUSTOM');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/passenger/saved-places');
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      // Backend filters malformed rows server-side too, but we re-apply
      // the same rule here so older backend versions still render a clean
      // list. A usable saved place needs (name OR address) AND finite
      // coordinates; rows missing either drop out.
      const clean = raw.filter((p: any) =>
        p &&
        (p.name || p.address) &&
        Number.isFinite(Number(p.latitude)) &&
        Number.isFinite(Number(p.longitude))
      );
      setPlaces(clean);
    } catch (_err) {
      setPlaces([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  /** Open LocationPicker; on confirm, open the name modal. */
  const openPickerForNew = () => {
    // Register the callback in the module-level bridge instead of stuffing
    // it into nav params (which would trigger React Navigation's
    // non-serializable warning).
    setPickerCallback((picked) => {
      setEditingId(null);
      setPendingLocation(picked);
      setNameInput('');
      setAddressInput(picked.address || '');
      setLabelInput('CUSTOM');
      setNameModalOpen(true);
    });
    navigation.navigate('LocationPicker', {
      mode: 'dropoff',
      useBridgeCallback: true,
    });
  };

  /** Open picker preloaded with this place's coords; then name modal with existing name. */
  const openPickerForEdit = (p: SavedPlace) => {
    setPickerCallback((picked) => {
      setEditingId(p.id);
      setPendingLocation(picked);
      setNameInput(p.name || '');
      setAddressInput(picked.address || '');
      setLabelInput(p.label || 'CUSTOM');
      setNameModalOpen(true);
    });
    navigation.navigate('LocationPicker', {
      mode: 'dropoff',
      initial: p.latitude && p.longitude
        ? {address: p.address, latitude: p.latitude, longitude: p.longitude}
        : undefined,
      useBridgeCallback: true,
    });
  };

  const submitModal = async () => {
    if (!pendingLocation) return;
    if (!nameInput.trim()) {
      Toast.show({type: 'error', text1: 'Please enter a name'});
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: nameInput.trim(),
        label: (labelInput || 'CUSTOM').toUpperCase(),
        address: (addressInput || pendingLocation.address || '').trim(),
        latitude: pendingLocation.latitude,
        longitude: pendingLocation.longitude,
      };
      if (editingId) {
        const res = await apiClient.put(`/api/passenger/saved-places/${editingId}`, payload);
        if (res.data?.success !== false) {
          Toast.show({type: 'success', text1: 'Place updated'});
        }
      } else {
        const res = await apiClient.post('/api/passenger/saved-places', payload);
        if (res.data?.success !== false) {
          Toast.show({type: 'success', text1: 'Place saved'});
        }
      }
      setNameModalOpen(false);
      setPendingLocation(null);
      setEditingId(null);
      load();
    } catch (err: any) {
      Toast.show({type: 'error', text1: 'Save failed', text2: err?.response?.data?.message || err?.message || ''});
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (p: SavedPlace) => {
    Alert.alert(
      'Delete saved place?',
      `"${p.name}" will be removed from your saved places.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.delete(`/api/passenger/saved-places/${p.id}`);
              Toast.show({type: 'success', text1: 'Deleted'});
              load();
            } catch (err: any) {
              Toast.show({type: 'error', text1: 'Delete failed', text2: err?.message || ''});
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Header title="Saved Places" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.dark.textMuted} />}>

        {/* Primary CTA */}
        <TouchableOpacity style={styles.addBtnRow} onPress={openPickerForNew}>
          <View style={styles.addBtnIcon}>
            <Icon name="add" size={22} color="#FFFFFF" />
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.addBtnTitle}>Add a new place</Text>
            <Text style={styles.addBtnDesc}>Home, Work, or anywhere you visit often</Text>
          </View>
          <Icon name="chevron-right" size={22} color={Colors.dark.textMuted} />
        </TouchableOpacity>

        {loading && (
          <View style={{padding: Spacing.xxl, alignItems: 'center'}}>
            <ActivityIndicator color={Colors.dark.primary} />
          </View>
        )}

        {!loading && places.length === 0 && (
          <View style={styles.emptyBox}>
            <Icon name="place" size={48} color={Colors.dark.textMuted} />
            <Text style={styles.emptyTitle}>No saved places yet</Text>
            <Text style={styles.emptyDesc}>Save your home, work, gym — one tap booking later.</Text>
          </View>
        )}

        {!loading && places.length > 0 && (
          <Card style={styles.card}>
            {places.map((p, idx) => (
              <React.Fragment key={p.id}>
                <View style={styles.placeRow}>
                  <View style={styles.placeIcon}>
                    <Icon name={iconForLabel(p.label)} size={22} color={Colors.dark.primary} />
                  </View>
                  <View style={styles.placeInfo}>
                    <Text style={styles.placeLabel}>{p.name || p.label || 'Saved place'}</Text>
                    <Text style={styles.placeAddress} numberOfLines={1}>{p.address || 'No address'}</Text>
                  </View>
                  <TouchableOpacity onPress={() => openPickerForEdit(p)} style={styles.iconBtn}>
                    <Icon name="edit" size={18} color={Colors.dark.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => confirmDelete(p)} style={styles.iconBtn}>
                    <Icon name="delete-outline" size={20} color={Colors.dark.error} />
                  </TouchableOpacity>
                </View>
                {idx < places.length - 1 && <Divider spacing={Spacing.sm} />}
              </React.Fragment>
            ))}
          </Card>
        )}
      </ScrollView>

      {/* Name / label modal — appears AFTER LocationPicker confirm */}
      <Modal
        visible={nameModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNameModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editingId ? 'Edit place' : 'Name this place'}</Text>
            <Text style={styles.modalLabelSmall}>NAME</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Home, Mom's house"
              placeholderTextColor={Colors.dark.textMuted}
              value={nameInput}
              onChangeText={setNameInput}
              autoFocus
            />
            <Text style={styles.modalLabelSmall}>ADDRESS</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Address"
              placeholderTextColor={Colors.dark.textMuted}
              value={addressInput}
              onChangeText={setAddressInput}
              multiline
            />
            <TouchableOpacity
              style={styles.pickOnMapRow}
              onPress={() => {
                if (!pendingLocation) return;
                const snapshotId = editingId;
                const snapshotName = nameInput;
                const snapshotLabel = labelInput;
                setNameModalOpen(false);
                setPickerCallback((picked) => {
                  setEditingId(snapshotId);
                  setPendingLocation(picked);
                  setNameInput(snapshotName);
                  setAddressInput(picked.address || '');
                  setLabelInput(snapshotLabel);
                  setNameModalOpen(true);
                });
                navigation.navigate('LocationPicker', {
                  mode: 'dropoff',
                  initial: {
                    address: addressInput || pendingLocation.address,
                    latitude: pendingLocation.latitude,
                    longitude: pendingLocation.longitude,
                  },
                  useBridgeCallback: true,
                });
              }}>
              <Icon name="map" size={16} color={Colors.dark.primary} />
              <Text style={styles.pickOnMapText}>Re-pick on map</Text>
            </TouchableOpacity>
            <Text style={styles.modalLabelSmall}>LABEL</Text>
            <View style={styles.chipRow}>
              {['HOME', 'WORK', 'GYM', 'SCHOOL', 'CUSTOM'].map(l => (
                <TouchableOpacity
                  key={l}
                  style={[styles.chip, labelInput === l && styles.chipActive]}
                  onPress={() => setLabelInput(l)}>
                  <Text style={[styles.chipText, labelInput === l && styles.chipTextActive]}>{l}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => { setNameModalOpen(false); setPendingLocation(null); setEditingId(null); setAddressInput(''); }}>
                <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary, saving && {opacity: 0.6}]}
                disabled={saving}
                onPress={submitModal}>
                {saving
                  ? <ActivityIndicator color="#FFFFFF" />
                  : <Text style={styles.modalBtnPrimaryText}>{editingId ? 'Save' : 'Add'}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  addBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  addBtnIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.dark.primary,
    alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.md,
  },
  addBtnTitle: {...Typography.titleSmall, color: Colors.dark.text},
  addBtnDesc: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},

  card: {marginBottom: Spacing.sm},
  placeRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm},
  placeIcon: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(59,130,246,0.15)',
    justifyContent: 'center', alignItems: 'center',
  },
  placeInfo: {flex: 1, marginLeft: Spacing.md, marginRight: Spacing.sm},
  placeLabel: {...Typography.titleSmall, color: Colors.dark.text},
  placeAddress: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
  iconBtn: {padding: Spacing.sm},

  emptyBox: {alignItems: 'center', padding: Spacing.xxl, opacity: 0.7},
  emptyTitle: {...Typography.titleSmall, color: Colors.dark.text, marginTop: Spacing.md},
  emptyDesc: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 4, textAlign: 'center'},

  modalOverlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: Spacing.xxl},
  modalCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xxl,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  modalTitle: {...Typography.titleMedium, color: Colors.dark.text, marginBottom: Spacing.sm},
  modalAddress: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginBottom: Spacing.lg},
  modalInput: {
    backgroundColor: Colors.dark.background,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    ...Typography.bodyMedium,
  },
  modalLabelSmall: {...Typography.labelSmall, color: Colors.dark.textMuted, marginTop: Spacing.md, marginBottom: Spacing.xs, letterSpacing: 1},
  pickOnMapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.sm,
  },
  pickOnMapText: {...Typography.labelMedium, color: Colors.dark.primary},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm, marginBottom: Spacing.lg},
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 16,
    backgroundColor: Colors.dark.background,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  chipActive: {backgroundColor: Colors.dark.primary, borderColor: Colors.dark.primary},
  chipText: {...Typography.labelSmall, color: Colors.dark.textSecondary},
  chipTextActive: {color: '#FFFFFF'},

  modalBtnRow: {flexDirection: 'row', gap: Spacing.sm},
  modalBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  modalBtnSecondary: {backgroundColor: Colors.dark.background, borderWidth: 1, borderColor: Colors.dark.border},
  modalBtnSecondaryText: {...Typography.labelMedium, color: Colors.dark.text},
  modalBtnPrimary: {backgroundColor: Colors.dark.primary},
  modalBtnPrimaryText: {...Typography.labelMedium, color: '#FFFFFF'},
});
