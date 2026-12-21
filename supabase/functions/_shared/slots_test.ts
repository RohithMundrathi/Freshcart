import { assertEquals } from 'jsr:@std/assert@1';
import { addDays, computeSlots, instantOption, isShopOpen, istNow, type ShopStatus, type SlotRow } from './slots.ts';

const slots: SlotRow[] = [
  { id: 's1', label: '7 – 9 AM', note: null, cutoff_hour: 7, capacity: 2 },
  { id: 's3', label: '12 – 2 PM', note: null, cutoff_hour: 12, capacity: 2 },
  { id: 's5', label: '6 – 8 PM', note: null, cutoff_hour: 18, capacity: 2 },
];
const status: ShopStatus = { mode: 'normal', opens_at: '06:00:00', closes_at: '23:00:00', last_order_at: '21:30:00' };
const at11 = new Date('2026-12-14T05:30:00Z'); // 11:00 IST, Monday

Deno.test('IST date math', () => {
  assertEquals(istNow(new Date('2026-12-14T19:00:00Z')), { date: '2026-12-15', minutes: 30 }); // 00:30 IST next day
  assertEquals(addDays('2026-12-30', 3), '2027-01-02');
});

Deno.test('today: passed slots are unavailable, later ones are open', () => {
  const r = computeSlots({ now: at11, slots, booked: {}, status });
  assertEquals(r.days.length, 5);
  assertEquals(r.days.map((d) => d.label).slice(0, 3), ['Today', 'Tomorrow', 'Wed, 16 Dec']);
  assertEquals(r.days[0].slots.map((s) => [s.id, s.available, s.reason]), [['s1', false, 'passed'], ['s3', true, null], ['s5', true, null]]);
  assertEquals(r.first_available, { date: '2026-12-14', slot_id: 's3' });
});

Deno.test('a full slot is unavailable', () => {
  const r = computeSlots({ now: at11, slots, booked: { '2026-12-14|s3': 2 }, status });
  assertEquals(r.days[0].slots[1].reason, 'full');
  assertEquals(r.first_available, { date: '2026-12-14', slot_id: 's5' });
});

Deno.test('shop closed: every slot today is unavailable and the first available is tomorrow\'s earliest', () => {
  const r = computeSlots({ now: at11, slots, booked: {}, status: { ...status, mode: 'closed' } });
  assertEquals(r.shop_open, false);
  assertEquals(r.days[0].slots.every((s) => s.reason === 'closed'), true);
  assertEquals(r.first_available, { date: '2026-12-15', slot_id: 's1' });
});

Deno.test('opening hours and last order time close the shop', () => {
  assertEquals(isShopOpen(status, new Date('2026-12-14T00:00:00Z')), false); // 05:30 IST, before opening
  assertEquals(isShopOpen(status, new Date('2026-12-14T00:30:00Z')), true); // 06:00 IST
  assertEquals(isShopOpen(status, new Date('2026-12-14T16:00:00Z')), false); // 21:30 IST, last order passed
});

Deno.test('instant option: only when switched on and the shop takes same-day orders', () => {
  const on: ShopStatus = { ...status, instant_enabled: true, instant_min_minutes: 5, instant_max_minutes: 10 };
  assertEquals(instantOption(on, at11), { id: 'instant', label: 'Instant · 5–10 min', note: 'Straight from the store', min_minutes: 5, max_minutes: 10 });
  assertEquals(instantOption(status, at11), null); // off by default
  assertEquals(instantOption({ ...on, mode: 'closed' }, at11), null);
  assertEquals(instantOption(on, new Date('2026-12-14T16:30:00Z')), null); // 22:00 IST, after the last order time
  assertEquals(instantOption({ ...on, mode: 'rain' }, at11)?.note, 'May take longer in the rain');
  assertEquals(instantOption({ ...on, instant_min_minutes: 8, instant_max_minutes: 8 }, at11)?.label, 'Instant · 8 min');
});
