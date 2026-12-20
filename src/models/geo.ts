export interface LatLng { lat: number; lng: number }

/** Assumed rider speed for the ETA. An estimate only: there is no routing API, so it is straight-line distance at city speed. */
export const ASSUMED_SPEED_KMH = 20;

const EARTH_RADIUS_M = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle (haversine) distance in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Whole minutes (rounded up, at least 1) to cover `distance` metres at `speedKmh`. */
export function etaMinutes(distance: number, speedKmh: number = ASSUMED_SPEED_KMH): number {
  return Math.max(1, Math.ceil(distance / ((speedKmh * 1000) / 60)));
}

/** Direction of travel from `a` to `b`, in degrees clockwise from north (0 to 360). */
export function bearingDegrees(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** The shortest signed turn from `from` to `to` in degrees (-180 to 180), so a marker never spins the long way round. */
export const shortestTurn = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;
