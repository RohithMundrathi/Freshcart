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
