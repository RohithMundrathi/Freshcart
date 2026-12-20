import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { ApiError, api, type LocationAck } from '../api/client';
import { RIDER_COPY } from '../data/rider';
import { PACE, clampNext, needsCheckpoint, shouldSend } from '../models/trackingPace';
import { colorTokens } from '../theme/tokens.generated';

/**
 * Background location for delivery partners, built on expo-location + expo-task-manager (open source, one stack for iOS
 * and Android). It spends as little as it can:
 * - The OS task only runs while there is an order out for delivery AND the rider has sharing on.
 * - The SERVER sets the pace. Every post is answered with `nextMs`: a few seconds while the customer is watching the
 *   map, much longer when nobody is, so riders cost almost nothing unless someone is looking. The server can also slow
 *   every rider down at once by raising that number.
 * - A stationary rider sends one liveness post a minute; every ~30 s one post is a checkpoint (saved + arrival check).
 * - Plain HTTP, never a WebSocket: iOS and Android suspend sockets in the background, HTTP always works.
 * - Only the latest fix matters, so a failed send is dropped, never queued.
 */
export const TRACKING_TASK = 'freshkart-rider-tracking';

/** OS-level settings. Posts are paced separately (src/models/trackingPace.ts), so frequent OS fixes are cheap. */
const SPEC = {
  /** Android: how often the OS may deliver a fix; iOS uses distanceInterval. */
  osIntervalMs: 4_000,
  osDistanceM: 15,
} as const;

const KEY = 'freshkart.rider-tracking';
interface State { enabled: boolean; orderIds: string[]; sentAt: number; checkpointAt: number; nextMs: number; lat: number; lng: number }
const EMPTY: State = { enabled: false, orderIds: [], sentAt: 0, checkpointAt: 0, nextMs: PACE.firstNextMs, lat: 0, lng: 0 };

async function read(): Promise<State> {
  try { return { ...EMPTY, ...JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') }; } catch { return EMPTY; }
}
const write = (s: State) => AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => undefined);

const running = () => Location.hasStartedLocationUpdatesAsync(TRACKING_TASK).catch(() => false);
async function stop() { if (await running()) await Location.stopLocationUpdatesAsync(TRACKING_TASK).catch(() => undefined); }

/** Runs in the background, possibly with no UI mounted, so it only uses persisted state. */
async function report(c: Location.LocationObjectCoords, at: number) {
  const st = await read();
  if (!st.enabled || st.orderIds.length === 0) return stop();
  if (!shouldSend(st, at, c.latitude, c.longitude)) return;

  const checkpoint = needsCheckpoint(st.checkpointAt, at);
  const fix = { lat: c.latitude, lng: c.longitude, heading: c.heading != null && c.heading >= 0 ? c.heading : null, speed: c.speed != null && c.speed >= 0 ? c.speed : null };
  const results = await Promise.allSettled(st.orderIds.map((id) => api.rider.sendLocation(id, fix, checkpoint)));

  // An order that is no longer this rider's (delivered, reassigned, cancelled) is dropped; the rest keep going.
  const gone = st.orderIds.filter((_, i) => {
    const r = results[i];
    return r.status === 'rejected' && r.reason instanceof ApiError && r.reason.code === 'NOT_YOUR_DELIVERY';
  });
  const acks = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value as LocationAck] : []));
  const orderIds = st.orderIds.filter((id) => !gone.includes(id));
  await write({
    ...st, orderIds, sentAt: at, lat: c.latitude, lng: c.longitude,
    checkpointAt: checkpoint && acks.length > 0 ? at : st.checkpointAt,
    // The fastest pace any order asks for wins: one watched customer is enough to go live.
    nextMs: acks.length ? clampNext(Math.min(...acks.map((a) => a.nextMs))) : st.nextMs,
  });
  if (orderIds.length === 0) await stop();
}

// Must run at app start (imported by app/_layout.tsx) so the task exists when the OS wakes the app in the background.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TRACKING_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const latest = data.locations.reduce((a, b) => (b.timestamp > a.timestamp ? b : a));
  await report(latest.coords, latest.timestamp);
});

export type LocationAccess = 'granted' | 'limited' | 'denied';

/** Foreground first, then "Always". Without "Always" tracking still works while the app is in use (limited). */
export async function requestLocationAccess(): Promise<LocationAccess> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return 'denied';
  return (await Location.requestBackgroundPermissionsAsync()).granted ? 'granted' : 'limited';
}

export async function currentLocationAccess(): Promise<LocationAccess> {
  if (!(await Location.getForegroundPermissionsAsync()).granted) return 'denied';
  return (await Location.getBackgroundPermissionsAsync()).granted ? 'granted' : 'limited';
}

export const getSharing = async () => (await read()).enabled;

/** The rider's switch. Turning it off stops the OS task straight away. */
export async function setSharing(enabled: boolean) {
  const st = await read();
  await write({ ...st, enabled, ...(enabled ? {} : { orderIds: [] }) });
  if (!enabled) await stop();
}

/** Call whenever the list of active deliveries changes. Starts, updates or stops the OS task to match. */
export async function syncTracking(orderIds: string[]) {
  const st = await read();
  if (!st.enabled || orderIds.length === 0) { await write({ ...st, orderIds: [] }); return stop(); }
  await write({ ...st, orderIds });
  if (await running()) return;
  await Location.startLocationUpdatesAsync(TRACKING_TASK, {
    accuracy: Location.Accuracy.High,
    distanceInterval: SPEC.osDistanceM,
    timeInterval: SPEC.osIntervalMs,
    activityType: Location.ActivityType.AutomotiveNavigation,
    pausesUpdatesAutomatically: true,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: RIDER_COPY.notification.title,
      notificationBody: RIDER_COPY.notification.body,
      notificationColor: colorTokens.light.brand,
    },
  });
}

/** Sign-out: nothing may keep sending a rider's position. */
export async function stopTracking() {
  await write(EMPTY);
  await stop();
}
