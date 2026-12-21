import { create } from 'zustand';
import { NOTIFICATIONS } from '../data/catalog';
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
  /** Instant delivery window from the server (minutes), or null when it is off or there is no server. */
  instant: { min: number; max: number } | null;
  toasts: Toast[];
  notifications: Notification[];
  prefs: Record<NotifPref, boolean>;
  /** Bumped when product numbers change on the server (a rating): shelves refetch. */
  catalogVersion: number;
  bumpCatalog: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  setService: (service: ServiceMode) => void;
  setInstant: (instant: { min: number; max: number } | null) => void;
  showToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  markRead: (id: string | 'all') => void;
  togglePref: (key: NotifPref) => void;
}

let toastSeq = 0;

export const useUIStore = create<UIState>((set, get) => ({
  themeMode: 'system',
  service: 'normal',
  instant: null,
  toasts: [],
  notifications: NOTIFICATIONS,
  prefs: { orders: true, offers: true, arrivals: false },
  catalogVersion: 0,
  bumpCatalog: () => set((s) => ({ catalogVersion: s.catalogVersion + 1 })),
  setThemeMode: (themeMode) => set({ themeMode }),
  setService: (service) => set({ service }),
  setInstant: (instant) => set({ instant }),
  showToast: (toast) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, ...toast }] }));
    setTimeout(() => get().dismissToast(id), toast.duration || 2400);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  markRead: (id) => set((s) => ({
    notifications: s.notifications.map((n) => (id === 'all' || n.id === id ? { ...n, read: true } : n)),
  })),
  togglePref: (key) => set((s) => ({ prefs: { ...s.prefs, [key]: !s.prefs[key] } })),
}));

export const useUnreadCount = () => useUIStore((s) => s.notifications.filter((n) => !n.read).length);
