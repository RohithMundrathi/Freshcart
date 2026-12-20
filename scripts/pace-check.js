// Self-check for src/models/trackingPace.ts (the rider's posting pace). Run: node --experimental-strip-types scripts/pace-check.js
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// The app imports './geo' without an extension (Metro); Node needs '.ts', so load a temp copy with that one import adjusted.
const dir = mkdtempSync(join(tmpdir(), 'pace-'));
for (const f of ['geo', 'trackingPace']) writeFileSync(join(dir, f + '.ts'), readFileSync(new URL('../src/models/' + f + '.ts', import.meta.url), 'utf8').replace("from './geo'", "from './geo.ts'"));
const { PACE, clampNext, needsCheckpoint, shouldSend } = await import(pathToFileURL(join(dir, 'trackingPace.ts')).href);

const T = 1_000_000;
const here = { lat: 17.4, lng: 78.4 };
const moved = { lat: 17.4005, lng: 78.4 };      // about 55 m north
const barely = { lat: 17.40003, lng: 78.4 };    // about 3 m north
const st = (over = {}) => ({ sentAt: T, nextMs: 20_000, ...here, ...over });

// First fix always goes.
assert.equal(shouldSend({ sentAt: 0, nextMs: 20_000, ...here }, T, here.lat, here.lng), true);
// Nobody watching (20 s pace): too soon is refused even after moving; on time and moved is allowed.
assert.equal(shouldSend(st(), T + 10_000, moved.lat, moved.lng), false);
assert.equal(shouldSend(st(), T + 20_000, moved.lat, moved.lng), true);
// On time but parked: no post, until the liveness minute.
assert.equal(shouldSend(st(), T + 20_000, barely.lat, barely.lng), false);
assert.equal(shouldSend(st(), T + 59_999, barely.lat, barely.lng), false);
assert.equal(shouldSend(st(), T + 60_000, barely.lat, barely.lng), true);
// Watched (4 s pace): a moving rider posts every 4 s, not faster.
assert.equal(shouldSend(st({ nextMs: 4_000 }), T + 3_999, moved.lat, moved.lng), false);
assert.equal(shouldSend(st({ nextMs: 4_000 }), T + 4_000, moved.lat, moved.lng), true);
// The server's pace is clamped: a bad or hostile answer cannot stall or flood the rider.
assert.equal(clampNext(0), PACE.minNextMs);
assert.equal(clampNext(10), PACE.minNextMs);
assert.equal(clampNext(10_000_000), PACE.maxNextMs);
assert.equal(clampNext(15_000), 15_000);
assert.equal(shouldSend(st({ nextMs: 0 }), T + 1_000, moved.lat, moved.lng), false);          // 0 is treated as the 4 s floor
// Checkpoints: the first, then every 30 s.
assert.equal(needsCheckpoint(0, T), true);
assert.equal(needsCheckpoint(T, T + 29_999), false);
assert.equal(needsCheckpoint(T, T + 30_000), true);
console.log('pace ok');
