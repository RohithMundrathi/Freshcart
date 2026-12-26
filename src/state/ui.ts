import { create } from 'zustand';
import { supabase } from '../api/supabase';
import { NOTIFICATIONS } from '../data/catalog';
import type { StoreHours } from '../models/delivery';
import type { Notification, ServiceMode } from '../models/types';
import type { ThemeMode } from '../theme/theme';

export interface Toast {
  id: number;
  type?: 'success' | 'info' | 'warning' | 'error';
  message: string;
  detail?: string;
  /** Text-link action shown on the toast, with its handler. */
  action?: string;
  onAction?: () => void;
  /** Auto-dismiss delay in ms (default 2400). */
  duration?: number;
}
export type NotifPref = 'orders' | 'offers' | 'arrivals';

interface UIState {
  /** 'system' follows the OS; 'light' / 'dark' is a manual override. */
  themeMode: ThemeMode;
  service: ServiceMode;
  /** Staff message for the rain / closed banner (service_status.message), or null to use the built-in copy. */
  serviceMessage: string | null;
  /** Instant delivery window from the server (minutes), or null when it is off or there is no server. */
  instant: { min: number; max: number } | null;
  /** Store hours and the first slot from the server (null in mock mode): the delivery time turns to next-day after the last order. */
  hours: StoreHours | null;
  /** Where orders leave from (service_status.latitude/longitude): the store pin on the tracking map. */
  store: { lat: number; lng: number } | null;
  toasts: Toast[];
  /** The signed-in person's notifications (live: loaded by useNotificationsSync; mock: the sample). */
  notifications: Notification[];
  /** Unread on the server, including older ones than the loaded page (null: count the list, as in mock mode). */
  unreadTotal: number | null;
  prefs: Record<NotifPref, boolean>;
  /** Bumped when product numbers change on the server (a rating): shelves refetch. */
  catalogVersion: number;
  bumpCatalog: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  setService: (service: ServiceMode) => void;
  setServiceMessage: (message: string | null) => void;
  setInstant: (instant: { min: number; max: number } | null) => void;
  setHours: (hours: StoreHours | null) => void;
  setStore: (store: { lat: number; lng: number } | null) => void;
  showToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  setNotifications: (notifications: Notification[], unreadTotal: number | null) => void;
  /** Local only; the screen also tells the server (api.notifications.markRead). */
  markRead: (id: string | 'all') => void;
  togglePref: (key: NotifPref) => void;
}

let toastSeq = 0;

export const useUIStore = create<UIState>((set, get) => ({
  themeMode: 'system',
  service: 'normal',
  serviceMessage: null,
  instant: null,
  hours: null,
  store: null,
  toasts: [],
  notifications: supabase ? [] : NOTIFICATIONS,
  unreadTotal: null,
  prefs: { orders: true, offers: true, arrivals: false },
  catalogVersion: 0,
  bumpCatalog: () => set((s) => ({ catalogVersion: s.catalogVersion + 1 })),
  setThemeMode: (themeMode) => set({ themeMode }),
  setService: (service) => set({ service }),
  setInstant: (instant) => set({ instant }),
  setHours: (hours) => set({ hours }),
  setServiceMessage: (serviceMessage) => set({ serviceMessage }),
  setStore: (store) => set({ store }),
  showToast: (toast) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, ...toast }] }));
    setTimeout(() => get().dismissToast(id), toast.duration || 2400);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setNotifications: (notifications, unreadTotal) => set({ notifications, unreadTotal }),
  markRead: (id) => set((s) => ({
    notifications: s.notifications.map((n) => (id === 'all' || n.id === id ? { ...n, read: true } : n)),
    unreadTotal: s.unreadTotal === null ? null
      : id === 'all' ? 0 : Math.max(0, s.unreadTotal - (s.notifications.some((n) => n.id === id && !n.read) ? 1 : 0)),
  })),
  togglePref: (key) => set((s) => ({ prefs: { ...s.prefs, [key]: !s.prefs[key] } })),
}));

export const useUnreadCount = () => useUIStore((s) => s.unreadTotal ?? s.notifications.filter((n) => !n.read).length);
