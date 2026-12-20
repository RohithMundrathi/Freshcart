// Self-check for src/models/geo.ts. Run: node --experimental-strip-types scripts/geo-check.js
import assert from 'node:assert/strict';
import { bearingDegrees, distanceMeters, etaMinutes, shortestTurn } from '../src/models/geo.ts';

assert.equal(distanceMeters({ lat: 12.9, lng: 77.6 }, { lat: 12.9, lng: 77.6 }), 0);
// One degree of latitude is about 111.2 km.
assert.ok(Math.abs(distanceMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) - 111195) < 100);
// Bengaluru to Chennai is about 290 km.
const d = distanceMeters({ lat: 12.9716, lng: 77.5946 }, { lat: 13.0827, lng: 80.2707 });
assert.ok(d > 285000 && d < 295000, String(d));
assert.equal(etaMinutes(0), 1);
assert.equal(etaMinutes(1000), 3); // 1 km at 20 km/h = 3 min
assert.equal(etaMinutes(1001), 4); // rounds up
assert.equal(etaMinutes(5000, 30), 10);
// Bearings: north, east, south, west.
const o = { lat: 0, lng: 0 };
assert.ok(Math.abs(bearingDegrees(o, { lat: 1, lng: 0 }) - 0) < 0.01);
assert.ok(Math.abs(bearingDegrees(o, { lat: 0, lng: 1 }) - 90) < 0.01);
assert.ok(Math.abs(bearingDegrees(o, { lat: -1, lng: 0 }) - 180) < 0.01);
assert.ok(Math.abs(bearingDegrees(o, { lat: 0, lng: -1 }) - 270) < 0.01);
// Turning: 350 to 10 is +20 (not -340); 10 to 350 is -20.
assert.equal(shortestTurn(350, 10), 20);
assert.equal(shortestTurn(10, 350), -20);
assert.equal(shortestTurn(90, 180), 90);
console.log('geo ok');
