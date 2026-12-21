// Delivery date and slot helpers — pure functions, no UI.
import type { Slot } from './types';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface DeliveryDay { id: string; dow: string; day: number; mon: string; label: string }

/** The next `n` days starting today: ids d0…, label "Today", "Tomorrow", then "Mon, 30 Nov". */
export function upcomingDates(n = 5, from: Date = new Date()): DeliveryDay[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    return {
      id: `d${i}`, dow: DOW[d.getDay()], day: d.getDate(), mon: MON[d.getMonth()],
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`,
    };
  });
}

/** Hour (0–24) the "today" slots are judged against; 24 when the shop is closed, so every same-day slot is gone. */
export const slotClock = (closed: boolean, now: Date = new Date()): number => (closed ? 24 : now.getHours());

export const slotOpen = (s: Slot, dayIndex: number, nowHour: number): boolean => dayIndex > 0 || s.cutoff > nowHour;

/** The slot to preselect: the afternoon one if still open, else the first open one, else none. */
export function defaultSlot(slots: Slot[], dayIndex: number, nowHour: number, preferred = 's3'): string | null {
  const open = slots.filter((s) => slotOpen(s, dayIndex, nowHour));
  return (open.find((s) => s.id === preferred) ?? open[0])?.id ?? null;
}

/** A day from a server date (YYYY-MM-DD) and its label ("Today", "Tomorrow", "Wed, 16 Dec"). */
export function dayFromIso(iso: string, index: number, label: string): DeliveryDay {
  const d = new Date(`${iso}T00:00:00Z`);
  return { id: `d${index}`, dow: DOW[d.getUTCDay()], day: d.getUTCDate(), mon: MON[d.getUTCMonth()], label };
}

/** Store hours as the server keeps them (`service_status`, 'HH:MM' or 'HH:MM:SS', India time) and the first slot's label. */
export interface StoreHours { opensAt: string; lastOrderAt: string; firstSlot: string }

/** What the delivery time says now: the instant window, rain, the plain default, next-day, or when the store opens (`at` null: unknown). */
export type Eta =
  | { kind: 'instant'; min: number; max: number }
  | { kind: 'rain' }
  | { kind: 'default' }
  | { kind: 'tomorrow'; slot: string }
  | { kind: 'opens'; at: string | null };

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Minutes since midnight in India (UTC+5:30), whatever the phone's time zone. */
const istMinutes = (now: Date) => { const t = new Date(now.getTime() + 330 * 60_000); return t.getUTCHours() * 60 + t.getUTCMinutes(); };

/**
 * The one rule for every delivery time on screen. Same-day orders (and so instant) mirror the server
 * (`isShopOpen` / `instantOption` in supabase/functions/_shared/slots.ts): not closed, and opens_at ≤ now < last_order_at in IST.
 * Without hours (mock mode) only the service mode counts.
 */
export function deliveryEta(s: { mode: 'normal' | 'rain' | 'closed'; instant: { min: number; max: number } | null; hours: StoreHours | null }, now: Date = new Date()): Eta {
  if (s.hours) {
    const m = istMinutes(now);
    if (s.mode === 'closed' || m < toMin(s.hours.opensAt)) return { kind: 'opens', at: s.hours.opensAt };
    if (m >= toMin(s.hours.lastOrderAt)) return { kind: 'tomorrow', slot: s.hours.firstSlot };
  } else if (s.mode === 'closed') return { kind: 'opens', at: null };
  if (s.mode === 'rain') return { kind: 'rain' };
  return s.instant ? { kind: 'instant', ...s.instant } : { kind: 'default' };
}

/** '06:00' or '21:30:00' to "6:00 AM" / "9:30 PM". */
export function clock12(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 || 12}:${hhmm.slice(3, 5)} ${h < 12 ? 'AM' : 'PM'}`;
}
