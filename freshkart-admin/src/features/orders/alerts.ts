'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { inr } from '@/lib/format';
import { createClient } from '@/lib/supabase/browser';

export type NewOrder = { id: string; public_id: string; total_paise: number; items: string };

const SEEN_KEY = 'fk-alerted-orders';
const SEEN_MAX = 100;

/** "Tomato × 2, Onion × 1 +2 more". */
const itemsLine = (rows: { name: string; qty: number }[]) =>
  rows.slice(0, 2).map((i) => `${i.name} × ${i.qty}`).join(', ') + (rows.length > 2 ? ` +${rows.length - 2} more` : '');

export const newOrderMessage = (o: NewOrder) => `New order ${o.public_id} · ${inr(o.total_paise)}${o.items ? ` · ${o.items}` : ''}`;

/**
 * Claims the alert for an order across this browser's tabs: true for exactly one tab. The Web Lock serialises the
 * tabs, and the claimed ids live in localStorage. Without either (old browser, private mode), each tab alerts once.
 */
async function claim(id: string, local: Set<string>): Promise<boolean> {
  if (local.has(id)) return false;
  local.add(id);
  const mark = () => {
    try {
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
      if (seen.includes(id)) return false;
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id].slice(-SEEN_MAX)));
      return true;
    } catch { return true; }
  };
  return navigator.locks ? navigator.locks.request(SEEN_KEY, mark) : mark();
}

/** A short two-tone chime with WebAudio, only once the page has been interacted with (browser autoplay rules). */
function useChime() {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => {
    const unlock = () => {
      try { ctx.current ??= new AudioContext(); ctx.current.resume().catch(() => undefined); } catch { /* no WebAudio */ }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);
  return useCallback(() => {
    const c = ctx.current;
    if (!c || c.state !== 'running') return; // no interaction yet: the toast alone
    [880, 1320].forEach((hz, i) => {
      const t = c.currentTime + i * 0.18;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }, []);
}

/** Desktop alerts: off until the person clicks "Enable desktop alerts" (the browser asks only then). */
export function useDesktopAlerts() {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  useEffect(() => { if (supported) setPermission(Notification.permission); }, [supported]);
  const enable = useCallback(async () => { if (supported) setPermission(await Notification.requestPermission()); }, [supported]);
  return { permission, enable };
}

/**
 * New-order alerts for staff who can see orders: on each orders INSERT (Realtime; rows that already existed never
 * fire), one Astryx toast per order across tabs, a chime after the first interaction, and a desktop notification when
 * allowed and the tab is in the background.
 */
export function useNewOrderAlerts(enabled: boolean, onOrder: (o: NewOrder) => void) {
  const qc = useQueryClient();
  const chime = useChime();
  const local = useRef(new Set<string>());
  const notify = useRef(onOrder);
  notify.current = onOrder;

  useEffect(() => {
    if (!enabled) return;
    const db = createClient();
    const ch = db.channel('new-order-alerts')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, async (p) => {
        type Row = { id: string; public_id: string; total_paise: number };
        let row = p.new as Row | undefined;
        // An event sent while the socket's token was stale arrives without the record (errors: 401): read the newest order instead.
        // shortcut: assumes that newest order is this one; match on commit_timestamp if orders start arriving seconds apart.
        if (!row?.id) row = (await db.from('orders').select('id, public_id, total_paise').order('placed_at', { ascending: false }).limit(1).maybeSingle()).data as Row | undefined;
        if (!row) return;
        if (!(await claim(row.id, local.current))) return;
        const { data } = await db.from('order_items').select('name, qty').eq('order_id', row.id);
        const o: NewOrder = { id: row.id, public_id: row.public_id, total_paise: row.total_paise, items: itemsLine((data ?? []) as { name: string; qty: number }[]) };
        notify.current(o);
        chime();
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
          new Notification(newOrderMessage(o), { tag: `order-${o.id}` }).onclick = () => { window.focus(); };
        }
        qc.invalidateQueries({ queryKey: ['orders'] });
      })
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [enabled, qc, chime]);
}

/** "(2) FreshKart Admin" while orders wait for confirmation; Next resets the title on navigation, so `path` re-applies it. */
export function useTitleCount(n: number, path: string) {
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '');
    document.title = n > 0 ? `(${n}) ${base}` : base;
  }, [n, path]);
}
