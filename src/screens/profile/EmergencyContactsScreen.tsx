/**
 * EmergencyContactsScreen — passenger CRUD for safety contacts.
 *
 * - Lists up to MAX_EMERGENCY_CONTACTS contacts (3).
 * - Add / edit / delete each contact (name, phone, relationship).
 * - Persists via /api/passenger/emergency-contacts if reachable; otherwise
 *   keeps everything in AsyncStorage and queues sync ops (see
 *   services/emergencyContactsService).
 * - Selected contacts are picked up by SafetyScreen's "Share Live Location"
 *   action which reads them through readContactsCached().
 *
 * Navigation: entry from ProfileScreen → "Emergency Contacts" menu item.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Linking,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Button} from '../../components/ui/Button';
import {Card} from '../../components/ui/Card';
import {Input} from '../../components/ui/Input';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import {
  createContact,
  deleteContact,
  EmergencyContact,
  listContacts,
  MAX_EMERGENCY_CONTACTS,
  updateContact,
} from '../../services/emergencyContactsService';

type Draft = {
  id?: string;
  name: string;
  phone: string;
  relationship: string;
};

const EMPTY_DRAFT: Draft = {name: '', phone: '', relationship: ''};

export const EmergencyContactsScreen = ({navigation}: any) => {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<{name?: string; phone?: string}>({});

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      const list = await listContacts();
      setContacts(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const openAdd = () => {
    if (contacts.length >= MAX_EMERGENCY_CONTACTS) {
      Toast.show({
        type: 'info',
        text1: `Maximum ${MAX_EMERGENCY_CONTACTS} contacts`,
        text2: 'Delete an existing contact to add a new one.',
      });
      return;
    }
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setEditorOpen(true);
  };

  const openEdit = (c: EmergencyContact) => {
    setDraft({id: c.id, name: c.name, phone: c.phone, relationship: c.relationship || ''});
    setErrors({});
    setEditorOpen(true);
  };

  const validate = (): boolean => {
    const next: {name?: string; phone?: string} = {};
    if (!draft.name.trim()) next.name = 'Name is required';
    const phoneDigits = draft.phone.replace(/[^\d+]/g, '');
    if (!phoneDigits || phoneDigits.length < 6) next.phone = 'Enter a valid phone number';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    try {
      setSaving(true);
      if (draft.id) {
        await updateContact(draft.id, {
          name: draft.name.trim(),
          phone: draft.phone.trim(),
          relationship: draft.relationship.trim() || undefined,
        });
        Toast.show({type: 'success', text1: 'Contact updated'});
      } else {
        await createContact({
          name: draft.name.trim(),
          phone: draft.phone.trim(),
          relationship: draft.relationship.trim() || undefined,
        });
        Toast.show({type: 'success', text1: 'Contact added'});
      }
      setEditorOpen(false);
      await reload();
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Save failed',
        text2: err?.message || 'Try again in a moment',
      });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (c: EmergencyContact) => {
    Alert.alert(
      'Delete contact?',
      `Remove ${c.name} from your emergency contacts?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteContact(c.id);
              Toast.show({type: 'success', text1: 'Contact deleted'});
              reload();
            } catch (err: any) {
              Toast.show({type: 'error', text1: 'Delete failed', text2: err?.message});
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Header title="Emergency Contacts" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          Up to {MAX_EMERGENCY_CONTACTS} trusted contacts. They'll receive your live location when
          you tap "Share Live Location" from the Safety Center.
        </Text>

        {loading ? (
          <ActivityIndicator color={Colors.dark.primary} style={{marginTop: Spacing.xl}} />
        ) : contacts.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Icon name="contact-emergency" size={36} color={Colors.dark.textMuted} />
            <Text style={styles.emptyTitle}>No contacts yet</Text>
            <Text style={styles.emptyDesc}>
              Add a contact we can alert on your behalf during a ride.
            </Text>
          </Card>
        ) : (
          contacts.map(c => (
            <Card key={c.id} style={styles.card}>
              <View style={styles.cardRow}>
                <View style={styles.avatar}>
                  <Icon name="person" size={22} color={Colors.dark.primary} />
                </View>
                <View style={{flex: 1}}>
                  <Text style={styles.name}>{c.name}</Text>
                  <Text style={styles.phone}>{c.phone}</Text>
                  {c.relationship ? <Text style={styles.rel}>{c.relationship}</Text> : null}
                  {c._pendingSync ? (
                    <Text style={styles.pendingTag}>Pending sync</Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => {
                    // Strip everything but digits + a leading + so iOS dialer
                    // and Android tel: handler don't choke on spaces/dashes.
                    const tel = (c.phone || '').replace(/[^\d+]/g, '');
                    if (!tel) return;
                    Linking.openURL(`tel:${tel}`).catch(() => {});
                  }}
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  style={styles.actionBtn}>
                  <Icon name="call" size={20} color={Colors.dark.success} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    const tel = (c.phone || '').replace(/[^\d+]/g, '');
                    if (!tel) return;
                    Linking.openURL(`sms:${tel}`).catch(() => {});
                  }}
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  style={styles.actionBtn}>
                  <Icon name="message" size={20} color={Colors.dark.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => openEdit(c)}
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  style={styles.actionBtn}>
                  <Icon name="edit" size={20} color={Colors.dark.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => confirmDelete(c)}
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  style={styles.actionBtn}>
                  <Icon name="delete-outline" size={20} color={Colors.dark.error} />
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}

        <Button
          title={contacts.length >= MAX_EMERGENCY_CONTACTS ? 'Maximum reached' : 'Add Contact'}
          onPress={openAdd}
          disabled={contacts.length >= MAX_EMERGENCY_CONTACTS}
          style={{marginTop: Spacing.xl}}
        />
      </ScrollView>

      <Modal transparent animationType="fade" visible={editorOpen} onRequestClose={() => setEditorOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEditorOpen(false)}>
          <Pressable onPress={(e: any) => e.stopPropagation()} style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{draft.id ? 'Edit contact' : 'Add contact'}</Text>

            <Input
              label="Name"
              value={draft.name}
              onChangeText={t => setDraft(d => ({...d, name: t}))}
              placeholder="e.g. Mum"
              error={errors.name}
              leftIcon="person"
              autoCapitalize="words"
            />
            <Input
              label="Phone"
              value={draft.phone}
              onChangeText={t => setDraft(d => ({...d, phone: t}))}
              placeholder="+974 55 123 4567"
              keyboardType="phone-pad"
              error={errors.phone}
              leftIcon="phone"
            />
            <Input
              label="Relationship (optional)"
              value={draft.relationship}
              onChangeText={t => setDraft(d => ({...d, relationship: t}))}
              placeholder="e.g. Sister, Friend"
              leftIcon="favorite-border"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setEditorOpen(false)}
                disabled={saving}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, saving && {opacity: 0.6}]}
                onPress={save}
                disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {padding: Spacing.xxl, paddingBottom: Spacing.huge},
  intro: {...Typography.bodyMedium, color: Colors.dark.textSecondary, marginBottom: Spacing.lg},
  card: {marginBottom: Spacing.md},
  cardRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.md},
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(59,130,246,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {...Typography.titleSmall, color: Colors.dark.text},
  phone: {...Typography.bodySmall, color: Colors.dark.textSecondary, marginTop: 2},
  rel: {...Typography.labelSmall, color: Colors.dark.textMuted, marginTop: 2},
  pendingTag: {
    ...Typography.labelSmall,
    color: Colors.dark.warning,
    marginTop: 4,
    fontWeight: '600',
  },
  actionBtn: {padding: 4},
  emptyCard: {alignItems: 'center', paddingVertical: Spacing.xxl, gap: Spacing.sm},
  emptyTitle: {...Typography.titleSmall, color: Colors.dark.text, marginTop: Spacing.sm},
  emptyDesc: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.dark.background,
    paddingTop: 8,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    ...Typography.titleLarge,
    color: Colors.dark.text,
    marginBottom: Spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xl,
  },
  modalCancel: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
  },
  modalCancelText: {...Typography.labelLarge, color: Colors.dark.text},
  modalSave: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.primary,
    alignItems: 'center',
  },
  modalSaveText: {...Typography.labelLarge, color: '#FFF'},
});

export default EmergencyContactsScreen;
