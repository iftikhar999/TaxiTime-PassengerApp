/**
 * settingsStore — passenger-app-wide UI preferences.
 *
 * Backed by AsyncStorage so settings survive app restarts. The store is
 * the single source of truth; SettingsScreen mutates it, and a small
 * boot subscriber in App.tsx re-applies the global `Text.defaultProps`
 * patch whenever the accessibility toggles change.
 *
 * Keep this file deliberately small. The accessibility surface is
 * intentionally constrained for now (largerText / highContrast). Other
 * fields (notifications, language, mapType, darkMode) persist here for
 * future use but don't yet drive runtime behaviour.
 */
import {create} from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@passenger:settings';

export type Settings = {
  pushNotif: boolean;
  emailNotif: boolean;
  smsNotif: boolean;
  mapType: 'standard' | 'satellite';
  darkMode: boolean;
  largerText: boolean;
  highContrast: boolean;
  language: string;
};

const DEFAULTS: Settings = {
  pushNotif: true,
  emailNotif: true,
  smsNotif: false,
  mapType: 'standard',
  darkMode: true,
  largerText: false,
  highContrast: false,
  language: 'English',
};

interface SettingsState extends Settings {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  update: (patch: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULTS,
  hydrated: false,
  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        set({...DEFAULTS, ...parsed, hydrated: true});
        return;
      }
    } catch (_err) { /* corrupt or unavailable storage — fall through to defaults */ }
    set({hydrated: true});
  },
  update: patch => {
    set(patch);
    const next = {...get(), ...patch};
    // Strip the runtime-only fields so they don't leak back into storage.
    const {hydrated: _h, hydrate: _hf, update: _u, ...persisted} = next as any;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(persisted)).catch(() => {});
  },
}));

/** Multiplier driven by the Larger Text toggle. 1.0 → off, 1.15 → on. */
export const fontScaleFor = (s: Pick<Settings, 'largerText'>) =>
  s.largerText ? 1.15 : 1.0;
