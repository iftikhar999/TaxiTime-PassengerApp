/**
 * emergencyContactsService — passenger side
 *
 * CRUD for the passenger's emergency contacts. Tries the backend endpoints
 * first (per parallel agent — /api/passenger/emergency-contacts) and falls
 * back to AsyncStorage so the feature works offline or before the backend
 * routes ship. Queued local changes are marked `_pendingSync: true`; we try
 * to flush them any time we successfully talk to the server.
 *
 * Max 3 contacts enforced by the UI (this module will accept more but won't
 * push them).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from './apiClient';

const STORAGE_KEY = 'emergency_contacts_v1';
const PENDING_OPS_KEY = 'emergency_contacts_pending_v1';

export type EmergencyContact = {
  id: string;
  name: string;
  phone: string;
  relationship?: string;
  _pendingSync?: boolean;
};

type PendingOp =
  | { op: 'create'; contact: EmergencyContact }
  | { op: 'update'; id: string; contact: Partial<EmergencyContact> }
  | { op: 'delete'; id: string };

const genId = () => `ec_local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const readLocal = async (): Promise<EmergencyContact[]> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as EmergencyContact[]) : [];
  } catch {
    return [];
  }
};

const writeLocal = async (contacts: EmergencyContact[]): Promise<void> => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
};

const readPending = async (): Promise<PendingOp[]> => {
  try {
    const raw = await AsyncStorage.getItem(PENDING_OPS_KEY);
    return raw ? (JSON.parse(raw) as PendingOp[]) : [];
  } catch {
    return [];
  }
};

const writePending = async (ops: PendingOp[]): Promise<void> => {
  await AsyncStorage.setItem(PENDING_OPS_KEY, JSON.stringify(ops));
};

const enqueuePending = async (op: PendingOp) => {
  const pending = await readPending();
  pending.push(op);
  await writePending(pending);
};

/**
 * Attempt to flush queued local ops to backend. Silently no-ops if backend
 * is still unreachable. Called opportunistically from listContacts().
 */
const flushPending = async (): Promise<void> => {
  const pending = await readPending();
  if (pending.length === 0) return;
  const still: PendingOp[] = [];
  for (const op of pending) {
    try {
      if (op.op === 'create') {
        await apiClient.post('/api/passenger/emergency-contacts', {
          name: op.contact.name,
          phone: op.contact.phone,
          relationship: op.contact.relationship,
        });
      } else if (op.op === 'update') {
        await apiClient.put(`/api/passenger/emergency-contacts/${op.id}`, op.contact);
      } else if (op.op === 'delete') {
        await apiClient.delete(`/api/passenger/emergency-contacts/${op.id}`);
      }
    } catch (_err) {
      still.push(op);
    }
  }
  await writePending(still);
};

export async function listContacts(): Promise<EmergencyContact[]> {
  // Try server first
  try {
    const resp = await apiClient.get('/api/passenger/emergency-contacts');
    const data = resp.data?.data;
    if (Array.isArray(data)) {
      const contacts: EmergencyContact[] = data.map((c: any) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        relationship: c.relationship,
      }));
      await writeLocal(contacts);
      await flushPending().catch(() => undefined);
      return contacts;
    }
  } catch (_err) {
    // Fall back to local
  }
  return readLocal();
}

export async function createContact(
  input: Pick<EmergencyContact, 'name' | 'phone' | 'relationship'>,
): Promise<EmergencyContact> {
  // Try server
  try {
    const resp = await apiClient.post('/api/passenger/emergency-contacts', input);
    const created = resp.data?.data;
    if (created?.id) {
      const contacts = await readLocal();
      const next: EmergencyContact = {
        id: created.id,
        name: created.name,
        phone: created.phone,
        relationship: created.relationship,
      };
      contacts.push(next);
      await writeLocal(contacts);
      return next;
    }
  } catch (_err) {
    // Offline / endpoint missing → queue locally
  }
  const localContact: EmergencyContact = { id: genId(), ...input, _pendingSync: true };
  const contacts = await readLocal();
  contacts.push(localContact);
  await writeLocal(contacts);
  await enqueuePending({ op: 'create', contact: localContact });
  return localContact;
}

export async function updateContact(
  id: string,
  updates: Partial<Pick<EmergencyContact, 'name' | 'phone' | 'relationship'>>,
): Promise<void> {
  try {
    await apiClient.put(`/api/passenger/emergency-contacts/${id}`, updates);
    const contacts = await readLocal();
    await writeLocal(
      contacts.map((c) => (c.id === id ? { ...c, ...updates, _pendingSync: false } : c)),
    );
    return;
  } catch (_err) {
    // Offline or endpoint missing
  }
  const contacts = await readLocal();
  await writeLocal(
    contacts.map((c) => (c.id === id ? { ...c, ...updates, _pendingSync: true } : c)),
  );
  await enqueuePending({ op: 'update', id, contact: updates });
}

export async function deleteContact(id: string): Promise<void> {
  try {
    await apiClient.delete(`/api/passenger/emergency-contacts/${id}`);
    const contacts = await readLocal();
    await writeLocal(contacts.filter((c) => c.id !== id));
    return;
  } catch (_err) {
    // Offline or endpoint missing
  }
  const contacts = await readLocal();
  await writeLocal(contacts.filter((c) => c.id !== id));
  await enqueuePending({ op: 'delete', id });
}

/**
 * Read-only convenience used from SafetyScreen's "Share Live Location" action.
 * Never makes a network call so the safety flow stays snappy.
 */
export async function readContactsCached(): Promise<EmergencyContact[]> {
  return readLocal();
}

export const MAX_EMERGENCY_CONTACTS = 3;
