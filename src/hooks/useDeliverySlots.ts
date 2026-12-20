import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { SLOTS } from '../data/catalog';
import { dayFromIso, defaultSlot, slotClock, upcomingDates, type DeliveryDay } from '../models/delivery';
import type { ServerSlots, Slot } from '../models/types';
import { useUI } from '../state';

export interface SlotsView {
  loading: boolean;
  failed: boolean;
  dates: DeliveryDay[];
  slots: Slot[];
  /** Set with Supabase: the server says which slots are passed, full or closed. Unset: the selector judges by the local clock. */
  unavailable?: (dateId: string, slotId: string) => boolean;
  /** No same-day delivery right now, so orders are pre-orders. */
  closed: boolean;
  /** The slot to preselect. */
  first: { dateId: string; slotId: string } | null;
  /** YYYY-MM-DD of a date pill (Supabase only). */
  dateString: (dateId: string) => string | undefined;
  reload: () => void;
}

const DAYS = 5;

/** Dates and slots for checkout: from the `delivery-slots` function with Supabase, from the local clock and sample slots without it. */
export function useDeliverySlots(): SlotsView {
  const ui = useUI();
  const live = !!supabase;
  const [data, setData] = useState<ServerSlots | null>(null);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!live) return;
    let on = true;
    setFailed(false);
    api.checkout.slots().then((d) => { if (on) setData(d); }, () => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [live, nonce]);

  return useMemo((): SlotsView => {
    if (!live) {
      const hour = slotClock(ui.closed);
      return {
        loading: false, failed: false, dates: upcomingDates(DAYS), slots: SLOTS, closed: ui.closed,
        first: { dateId: ui.closed ? 'd1' : 'd0', slotId: (ui.closed ? 's1' : defaultSlot(SLOTS, 0, hour)) ?? '' },
        dateString: () => undefined, reload,
      };
    }
    if (!data) return { loading: !failed, failed, dates: upcomingDates(DAYS), slots: [], closed: ui.closed, first: null, dateString: () => undefined, reload };
    const dates = data.days.map((d, i) => dayFromIso(d.date, i, d.label));
    const idx = (dateId: string) => dates.findIndex((d) => d.id === dateId);
    const f = data.first_available;
    return {
      loading: false, failed: false, dates,
      slots: (data.days[0]?.slots ?? []).map((s): Slot => ({ id: s.id, label: s.label, note: s.note ?? '', cutoff: 0 })),
      unavailable: (dateId, slotId) => data.days[idx(dateId)]?.slots.find((s) => s.id === slotId)?.available === false,
      closed: !data.shop_open,
      first: f ? { dateId: `d${data.days.findIndex((d) => d.date === f.date)}`, slotId: f.slot_id } : null,
      dateString: (dateId) => data.days[idx(dateId)]?.date,
      reload,
    };
  }, [live, data, failed, ui.closed, reload]);
}
