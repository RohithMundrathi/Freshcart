import * as Location from 'expo-location';
import type { LatLng } from '../models/geo';

/** `denied`: said no (can ask again). `blocked`: said no for good, only Settings can change it. `unavailable`: location is off or the fix failed. */
export type FixResult = { ok: true; at: LatLng } | { ok: false; reason: 'denied' | 'blocked' | 'unavailable' };

/** One-off foreground fix for "use my location". Asks for permission when needed; never starts background tracking. */
export async function currentFix(): Promise<FixResult> {
  const p = await Location.requestForegroundPermissionsAsync();
  if (!p.granted) return { ok: false, reason: p.canAskAgain ? 'denied' : 'blocked' };
  try {
    if (!(await Location.hasServicesEnabledAsync())) return { ok: false, reason: 'unavailable' };
    // A fix from the last minute is fine for picking a street; otherwise ask for a fresh one.
    const pos = (await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 200 }))
      ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { ok: true, at: { lat: pos.coords.latitude, lng: pos.coords.longitude } };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/**
 * Where the phone last was, at once and without asking: only if location is already allowed. Lets a map open on the
 * right street while `currentFix` gets a fresh fix. Null when not allowed or nothing is cached.
 */
export async function lastKnownFix(): Promise<LatLng | null> {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return null;
    const pos = await Location.getLastKnownPositionAsync();
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}
