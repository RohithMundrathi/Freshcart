// Self-check for deliveryEta in src/models/delivery.ts. Run: node --experimental-strip-types scripts/eta-check.js
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// delivery.ts imports only types; copy it so Node can load the .ts file on its own.
const dir = mkdtempSync(join(tmpdir(), 'eta-'));
writeFileSync(join(dir, 'delivery.ts'), readFileSync(new URL('../src/models/delivery.ts', import.meta.url), 'utf8'));
const { deliveryEta, clock12 } = await import(pathToFileURL(join(dir, 'delivery.ts')).href);

const hours = { opensAt: '06:00:00', lastOrderAt: '21:30:00', firstSlot: '7 – 9 AM' };
const instant = { min: 5, max: 10 };
const at = (ist) => new Date(`2026-12-21T${ist}:00+05:30`);
const eta = (over, t) => deliveryEta({ mode: 'normal', instant, hours, ...over }, at(t));

assert.deepEqual(eta({}, '12:00'), { kind: 'instant', min: 5, max: 10 });
assert.deepEqual(eta({}, '21:29'), { kind: 'instant', min: 5, max: 10 });
// The QA bug: 22:22 IST is past the last same-day order, so no "5–10 min".
assert.deepEqual(eta({}, '21:30'), { kind: 'tomorrow', slot: '7 – 9 AM' });
assert.deepEqual(eta({}, '22:22'), { kind: 'tomorrow', slot: '7 – 9 AM' });
assert.deepEqual(eta({}, '05:59'), { kind: 'opens', at: '06:00:00' });
assert.deepEqual(eta({ mode: 'closed' }, '12:00'), { kind: 'opens', at: '06:00:00' });
assert.deepEqual(eta({ mode: 'rain' }, '12:00'), { kind: 'rain' });
assert.deepEqual(eta({ mode: 'rain' }, '22:00'), { kind: 'tomorrow', slot: '7 – 9 AM' });
assert.deepEqual(eta({ instant: null }, '12:00'), { kind: 'default' });
// Mock mode (no hours): the service mode only.
assert.deepEqual(eta({ hours: null }, '23:00'), { kind: 'instant', min: 5, max: 10 });
assert.deepEqual(eta({ hours: null, mode: 'closed' }, '12:00'), { kind: 'opens', at: null });
assert.equal(clock12('06:00:00'), '6:00 AM');
assert.equal(clock12('21:30'), '9:30 PM');
assert.equal(clock12('12:05'), '12:05 PM');
assert.equal(clock12('00:15'), '12:15 AM');
console.log('eta-check: ok');
