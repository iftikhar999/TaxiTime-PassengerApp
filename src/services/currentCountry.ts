/**
 * Current-country detector for the passenger app.
 *
 * Hits the existing /api/public/dispatch/reverse-geocode (now enriched
 * with `countryCode` + `countryName`) using the live GPS position, then
 * caches the answer in-process so every call site doesn't pay the round
 * trip. Falls back gracefully — never throws — so a bad network on the
 * topup screen doesn't break the modal.
 *
 * Also exposes a tiny country → currency mapping (the same one the
 * backend uses) so a screen can pre-select the right currency without
 * an extra round-trip.
 */

import { useEffect, useState } from 'react';
import Geolocation from '@react-native-community/geolocation';
import apiClient from './apiClient';

export type CountrySnapshot = {
  countryCode: string | null;   // ISO-2, e.g. "NZ", "QA"
  countryName: string | null;   // "New Zealand", "Qatar"
  currency: string;             // ISO-3, e.g. "NZD", "QAR"
  dialCode: string | null;      // "+64", "+974"
};

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  NZ: 'NZD', AU: 'AUD', US: 'USD', GB: 'GBP', CA: 'CAD',
  QA: 'QAR', AE: 'AED', SA: 'SAR', KW: 'KWD', BH: 'BHD', OM: 'OMR',
  PK: 'PKR', IN: 'INR',
};
const COUNTRY_TO_DIAL: Record<string, string> = {
  NZ: '+64', AU: '+61', US: '+1', GB: '+44', CA: '+1',
  QA: '+974', AE: '+971', SA: '+966', KW: '+965', BH: '+973', OM: '+968',
  PK: '+92', IN: '+91',
};

const DEFAULT: CountrySnapshot = {
  countryCode: null,
  countryName: null,
  currency: 'NZD',
  dialCode: null,
};

let inFlight: Promise<CountrySnapshot> | null = null;
let cached: CountrySnapshot | null = null;

const getPosition = (): Promise<{latitude: number; longitude: number} | null> =>
  new Promise((resolve) => {
    Geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      ()    => resolve(null),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60_000 },
    );
  });

const lookupFromCoords = async (lat: number, lng: number): Promise<CountrySnapshot> => {
  try {
    const res = await apiClient.get('/api/public/dispatch/reverse-geocode', { params: { lat, lng } });
    const d = res.data?.data || {};
    const code = (d.countryCode || '').toUpperCase() || null;
    return {
      countryCode: code,
      countryName: d.countryName || null,
      currency: code && COUNTRY_TO_CURRENCY[code] ? COUNTRY_TO_CURRENCY[code] : DEFAULT.currency,
      dialCode: code && COUNTRY_TO_DIAL[code] ? COUNTRY_TO_DIAL[code] : null,
    };
  } catch (_e) {
    return DEFAULT;
  }
};

/** Resolve once — subsequent calls return the cached value. */
export async function getCurrentCountry(): Promise<CountrySnapshot> {
  if (cached) return cached;
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const pos = await getPosition();
    if (!pos) return DEFAULT;
    const snap = await lookupFromCoords(pos.latitude, pos.longitude);
    cached = snap;
    return snap;
  })();
  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

/** Force a refresh on the next call (e.g. after the user crosses a border). */
export const resetCurrentCountry = () => { cached = null; };

/** React hook — fires once on mount, returns the snapshot once available. */
export function useCurrentCountry(): {country: CountrySnapshot | null; ready: boolean} {
  const [country, setCountry] = useState<CountrySnapshot | null>(cached);
  const [ready, setReady] = useState<boolean>(!!cached);
  useEffect(() => {
    let mounted = true;
    getCurrentCountry().then((snap) => {
      if (!mounted) return;
      setCountry(snap);
      setReady(true);
    });
    return () => { mounted = false; };
  }, []);
  return { country, ready };
}
