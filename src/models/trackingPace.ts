import { distanceMeters } from './geo';

/** How often a rider's phone posts its position. The server's `nextMs` answer moves the pace inside [minNextMs, maxNextMs]. */
export const PACE = {
  /** Before the server has answered once. */
  firstNextMs: 20_000,
  minNextMs: 4_000,
  maxNextMs: 60_000,
  /** A rider who has not moved this far still sends one post per `livenessMs`. */
  minMoveM: 10,
  livenessMs: 60_000,
  /** One post in this many ms asks the server to save the position and check arrival. */
  checkpointMs: 30_000,
} as const;

export interface PaceState { sentAt: number; nextMs: number; lat: number; lng: number }

export const clampNext = (n: number) => Math.min(PACE.maxNextMs, Math.max(PACE.minNextMs, n));

/** Is this fix worth a post? The first always is; then the server's pace applies, and a parked rider only sends a liveness post. */
export function shouldSend(st: PaceState, at: number, lat: number, lng: number): boolean {
  if (!st.sentAt) return true;
  const since = at - st.sentAt;
  if (since < clampNext(st.nextMs)) return false;
  return since >= PACE.livenessMs || distanceMeters({ lat: st.lat, lng: st.lng }, { lat, lng }) >= PACE.minMoveM;
}

/** Every ~30 s one post is a checkpoint (saved, arrival checked). */
export const needsCheckpoint = (checkpointAt: number, at: number) => !checkpointAt || at - checkpointAt >= PACE.checkpointMs;
