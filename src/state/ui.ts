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
  toasts: Toast[];
  notifications: Notification[];
  prefs: Record<NotifPref, boolean>;
  setThemeMode: (mode: ThemeMode) => void;
  setService: (service: ServiceMode) => void;
  showToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  markRead: (id: string | 'all') => void;
  togglePref: (key: NotifPref) => void;
}

let toastSeq = 0;

export const useUIStore = create<UIState>((set, get) => ({
  themeMode: 'system',
  service: 'normal',
  toasts: [],
  notifications: NOTIFICATIONS,
  prefs: { orders: true, offers: true, arrivals: false },
  setThemeMode: (themeMode) => set({ themeMode }),
  setService: (service) => set({ service }),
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
