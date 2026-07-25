/**
 * Tiny module-level bridge for screens that want to receive a result back
 * from LocationPicker without putting a function into navigation params.
 *
 * React Navigation persists `route.params` for state restoration / deep
 * linking, and warns loudly when the params contain non-serializable
 * values (functions, class instances). The right pattern is either to
 * push results back via the *previous* screen's params or to use a side
 * channel — this file is the side channel.
 *
 * Caller:
 *   setPickerCallback((picked) => { ... });
 *   navigation.navigate('LocationPicker', { mode: 'dropoff', useBridgeCallback: true });
 *
 * LocationPicker:
 *   if (useBridgeCallback) { runPickerCallback(result); navigation.goBack(); }
 *
 * Single in-flight callback is fine — there's never more than one picker
 * on the stack. Setting a new callback overwrites; consume() clears.
 */

type Picked = {address: string; latitude: number; longitude: number};
type Cb = (p: Picked) => void;

let pending: Cb | null = null;

export function setPickerCallback(cb: Cb) {
  pending = cb;
}

export function consumePickerCallback(): Cb | null {
  const cb = pending;
  pending = null;
  return cb;
}

export function clearPickerCallback() {
  pending = null;
}
