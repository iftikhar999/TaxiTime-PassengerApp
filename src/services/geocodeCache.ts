/**
 * geocodeCache — reduce Google Maps API spend.
 *
 * Google charges per request for Geocoding, Place Autocomplete, and Place
 * Details. A passenger booking a single ride can easily fire 10–15 of these
 * (pan the pickup map, pan the destination map, type a search, select a
 * suggestion). Most of those are redundant — the same lat/lng pair or the
 * same search string.
 *
 * This module wraps those three endpoints with a small in-memory LRU (keeps
 * the last ~200 results) + AsyncStorage disk cache so entries survive app
 * restarts. TTLs match Google's billing-relevant recency windows:
 *   - reverse-geocode: 24h (street-level geography doesn't change)
 *   - autocomplete:    10 min (debounced queries for the SAME prefix)
 *   - place details:   7 days (a place_id's coords/name are extremely stable)
 *
 * Keys:
 *   reverse-geocode: `rg:${lat5}:${lng5}` (lat/lng rounded to 5dp ~= 1m)
 *   autocomplete:    `ac:${q.toLowerCase()}:${biasLat5}:${biasLng5}`
 *   place details:   `pd:${placeId}`
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const MEM = new Map<string, {v: any; t: number}>();
const MAX_MEM = 200;
const DISK_PREFIX = '@geocodeCache:';

const TTL = {
  rg: 24 * 60 * 60 * 1000,
  ac: 10 * 60 * 1000,
  pd: 7 * 24 * 60 * 60 * 1000,
};

const keyKind = (k: string): keyof typeof TTL =>
  (k.slice(0, 2) as keyof typeof TTL) in TTL ? (k.slice(0, 2) as keyof typeof TTL) : 'rg';

const touchMem = (k: string, v: any) => {
  if (MEM.size >= MAX_MEM) {
    // Evict oldest (Map preserves insertion order)
    const oldest = MEM.keys().next().value;
    if (oldest) MEM.delete(oldest);
  }
  MEM.delete(k);
  MEM.set(k, {v, t: Date.now()});
};

/** Round a coordinate to 5 decimal places (~1.1 m) — good for dedup. */
const r5 = (n: number) => Math.round(n * 100000) / 100000;

export const cacheKey = {
  reverseGeocode: (lat: number, lng: number) => `rg:${r5(lat)}:${r5(lng)}`,
  autocomplete: (query: string, biasLat?: number, biasLng?: number) => {
    const bias = biasLat != null && biasLng != null ? `:${r5(biasLat)}:${r5(biasLng)}` : '';
    return `ac:${query.trim().toLowerCase()}${bias}`;
  },
  placeDetails: (placeId: string) => `pd:${placeId}`,
};

export async function cacheGet(key: string): Promise<any | null> {
  const mem = MEM.get(key);
  if (mem) {
    const ttl = TTL[keyKind(key)];
    if (Date.now() - mem.t < ttl) return mem.v;
    MEM.delete(key);
  }
  try {
    const raw = await AsyncStorage.getItem(DISK_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const ttl = TTL[keyKind(key)];
    if (Date.now() - parsed.t >= ttl) {
      // Expired — remove but don't await (best-effort)
      AsyncStorage.removeItem(DISK_PREFIX + key).catch(() => {});
      return null;
    }
    touchMem(key, parsed.v);
    return parsed.v;
  } catch (_err) {
    return null;
  }
}

export async function cacheSet(key: string, value: any): Promise<void> {
  touchMem(key, value);
  try {
    await AsyncStorage.setItem(
      DISK_PREFIX + key,
      JSON.stringify({v: value, t: Date.now()}),
    );
  } catch (_err) {
    /* disk full or AsyncStorage unavailable — memory copy still good */
  }
}

/** Nuke the whole cache. Rarely needed — mostly for tests / support tools. */
export async function cacheClear(): Promise<void> {
  MEM.clear();
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const ours = allKeys.filter(k => k.startsWith(DISK_PREFIX));
    if (ours.length) await AsyncStorage.multiRemove(ours);
  } catch (_err) {
    /* ignore */
  }
}
