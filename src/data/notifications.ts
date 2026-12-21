// Copy and kind styling for the Notifications screen (account.jsx · NotificationsScreen).
import type { IconName } from '../components/Icon';
import type { ColorName } from '../theme';

export type NotifKind = 'order' | 'offer' | 'delivery' | 'arrival' | 'support';

export const KINDS: Record<NotifKind, { icon: IconName; bg: ColorName; fg: ColorName; label: string }> = {
  order: { icon: 'package', bg: 'infoSubtle', fg: 'info', label: 'Orders' },
  offer: { icon: 'percent', bg: 'accentSubtle', fg: 'accentInk', label: 'Offers' },
  delivery: { icon: 'truck', bg: 'brandSubtle', fg: 'brandInk', label: 'Delivery' },
  arrival: { icon: 'sparkle', bg: 'tileGreen', fg: 'brandInk', label: 'New arrivals' },
  support: { icon: 'chat', bg: 'infoSubtle', fg: 'info', label: 'Support' },
};

export const NOTIFICATIONS_COPY = {
  title: 'Notifications',
  markAll: 'Mark all read',
  markFailed: 'Couldn’t mark as read. Check your connection.',
  all: 'All',
  empty: { title: 'You’re all caught up', message: 'We’ll let you know about order updates, offers and fresh arrivals.' },
  /** Product opened by an arrival notification (the reference's fixed demo target). */
  arrivalProduct: 'broccoli',
} as const;

export const PUSH = {
  channel: 'FreshKart',
  title: 'Turn on push notifications',
  message: 'Get order updates and delivery alerts the moment they happen.',
  deniedMessage: 'Notifications are off for FreshKart. Turn them on in your phone’s settings.',
  action: 'Turn on',
  settings: 'Open settings',
  enabled: 'Notifications are on',
  failed: 'Couldn’t change notification settings',
} as const;
