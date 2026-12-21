// Delivery slot availability. Pure: the loaders in loaders.ts fetch the inputs. All times are India Standard Time.

const IST_OFFSET_MIN = 330;
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface ShopStatus {
  mode: 'normal' | 'rain' | 'closed';
  /** 'HH:MM' or 'HH:MM:SS'. */
  opens_at: string;
  closes_at: string;
  last_order_at: string;
  /** Instant delivery (admin setting). Missing means off. */
  instant_enabled?: boolean;
  instant_min_minutes?: number;
  instant_max_minutes?: number;
}
export interface SlotRow { id: string; label: string; note: string | null; cutoff_hour: number; capacity: number }
export type SlotReason = 'passed' | 'full' | 'closed';
export interface SlotView { id: string; label: string; note: string | null; available: boolean; reason: SlotReason | null; booked: number; capacity: number }
export interface SlotDay { date: string; label: string; slots: SlotView[] }
export interface SlotsResult { shop_open: boolean; days: SlotDay[]; first_available: { date: string; slot_id: string } | null }

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Today's date (YYYY-MM-DD) and minutes since midnight in IST. */
export function istNow(now: Date): { date: string; minutes: number } {
  const t = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  return { date: t.toISOString().slice(0, 10), minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Open for new same-day orders: not switched to closed, and between opening time and the last-order time. */
export function isShopOpen(s: ShopStatus, now: Date): boolean {
  const { minutes } = istNow(now);
  return s.mode !== 'closed' && minutes >= toMin(s.opens_at) && minutes < toMin(s.last_order_at);
}

export const INSTANT_ID = 'instant';
export interface InstantOption { id: typeof INSTANT_ID; label: string; note: string; min_minutes: number; max_minutes: number }

/**
 * The instant option, or null when the admin has it off or the shop is not taking same-day orders. Rain keeps the same
 * window (rain_delay is free text, not minutes) and only says so in the note.
 */
export function instantOption(s: ShopStatus, now: Date): InstantOption | null {
  if (!s.instant_enabled || !isShopOpen(s, now)) return null;
  const min = s.instant_min_minutes ?? 5;
  const max = s.instant_max_minutes ?? 10;
  return {
    id: INSTANT_ID,
    label: `Instant · ${min === max ? min : `${min}–${max}`} min`,
    note: s.mode === 'rain' ? 'May take longer in the rain' : 'Straight from the store',
    min_minutes: min,
    max_minutes: max,
  };
}

const dayLabel = (date: string, i: number) => {
  if (i === 0) return 'Today';
  if (i === 1) return 'Tomorrow';
  const d = new Date(`${date}T00:00:00Z`);
  return `${DOW[d.getUTCDay()]}, ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};

/** `booked` is keyed `${date}|${slotId}`. A slot is unavailable when it has passed today, is full, or the shop is closed (today only). */
export function computeSlots(p: { now: Date; days?: number; slots: SlotRow[]; booked: Record<string, number>; status: ShopStatus }): SlotsResult {
  const today = istNow(p.now);
  const open = isShopOpen(p.status, p.now);
  const days: SlotDay[] = Array.from({ length: p.days ?? 5 }, (_, i) => {
    const date = addDays(today.date, i);
    return {
      date,
      label: dayLabel(date, i),
      slots: p.slots.map((s): SlotView => {
        const booked = p.booked[`${date}|${s.id}`] ?? 0;
        const reason: SlotReason | null =
          i === 0 && !open ? 'closed'
          : i === 0 && today.minutes >= s.cutoff_hour * 60 ? 'passed'
          : booked >= s.capacity ? 'full'
          : null;
        return { id: s.id, label: s.label, note: s.note, available: reason === null, reason, booked, capacity: s.capacity };
      }),
    };
  });
  let first: SlotsResult['first_available'] = null;
  for (const d of days) {
    const s = d.slots.find((x) => x.available);
    if (s) { first = { date: d.date, slot_id: s.id }; break; }
  }
  return { shop_open: open, days, first_available: first };
}
