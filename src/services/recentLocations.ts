/**
 * recentLocations — tracks the last few addresses the passenger has actually
 * confirmed in the LocationPicker (either as pickup or dropoff). Used by the
 * Home screen's "Recent" section so a passenger can repeat a recent trip in
 * one tap instead of re-typing the address.
 *
 * Storage: AsyncStorage under a single key, JSON-encoded array, newest-first.
 * Capped at MAX_RECENTS so the list stays small enough to render cheaply and
 * to keep AsyncStorage payloads small.
 *
 * Dedup: keyed by lat/lng rounded to 5dp (~1 m). Re-confirming the same
 * address bumps it to the top instead of creating a duplicate row.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@recentLocations:v1';
const MAX_RECENTS = 8;

export type RecentLocation = {
  address: string;
  latitude: number;
  longitude: number;
  // 'pickup' | 'dropoff' — keeps history of which side it was used on so the
  // home screen could (later) bias the chip placement. Today both flow into
  // the same recent list.
  kind: 'pickup' | 'dropoff';
  usedAt: number;
};

const r5 = (n: number) => Math.round(n * 100000) / 100000;
const dedupeKey = (lat: number, lng: number) => `${r5(lat)}:${r5(lng)}`;

export async function getRecentLocations(): Promise<RecentLocation[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r: any) =>
        r &&
        typeof r.address === 'string' &&
        Number.isFinite(Number(r.latitude)) &&
        Number.isFinite(Number(r.longitude)),
    );
  } catch (_err) {
    return [];
  }
}

export async function addRecentLocation(entry: Omit<RecentLocation, 'usedAt'>): Promise<void> {
  if (!entry.address || !Number.isFinite(entry.latitude) || !Number.isFinite(entry.longitude)) {
    return;
  }
  try {
    const existing = await getRecentLocations();
    const newKey = dedupeKey(entry.latitude, entry.longitude);
    const next: RecentLocation[] = [
      {...entry, usedAt: Date.now()},
      ...existing.filter(r => dedupeKey(r.latitude, r.longitude) !== newKey),
    ].slice(0, MAX_RECENTS);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (_err) {
    /* AsyncStorage failure is non-fatal — the recents list is a convenience */
  }
}

export async function clearRecentLocations(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (_err) {
    /* ignore */
  }
}
