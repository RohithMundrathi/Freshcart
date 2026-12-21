// Copy for the Customer support screen (account.jsx · SupportScreen).
import type { IconName } from '../components/Icon';
import type { SupportAction, SupportStatus } from '../models/types';

export const SUPPORT = {
  header: { name: 'FreshKart Support', avatar: 'FreshKart Support' },
  status: (s: SupportStatus | null) => (s === 'waiting' ? 'Waiting for a team member' : 'Instant answers, people when you need them'),
  /** Demo number for the call button (the reference has none). */
  phone: '+91 80000 12345',
  callFailed: 'Couldn’t open the dialler',
  /** Shown before the first message; not saved. */
  greeting: (first: string) => `Hi${first ? ` ${first}` : ''}! Ask about an order, a refund or your wallet and I’ll answer right away.`,
  now: 'Now',
  faqTitle: 'Frequently asked',
  faqError: 'Couldn’t load the FAQs',
  chatError: 'Couldn’t load your messages',
  retry: 'Try again',
  earlier: 'Show earlier messages',
  typing: 'FreshKart is replying…',
  topicsTitle: 'Choose a topic',
  placeholder: 'Type your message…',
  sendFailed: 'Message not delivered',
  waiting: 'A FreshKart team member will reply here. We’ll notify you.',
  author: { bot: 'FreshKart assistant', agent: 'FreshKart team' },
  orderPicker: 'About an order?',
  /** How many recent orders the picker offers (in-progress ones first). */
  pickerOrders: 5,
  skeletonFaqs: 4,
  actions: { track: 'Track order', cancel: 'Cancel order', human: 'Talk to a person' } as Record<SupportAction['kind'], string>,
  actionIcons: { track: 'truck', cancel: 'x', human: 'chat' } as Record<SupportAction['kind'], IconName>,
  /** What tapping "Talk to a person" sends. */
  humanMsg: 'Talk to a person',
  topics: [
    { id: 'order', icon: 'package', label: 'Order issue', msg: 'I have an issue with my order' },
    { id: 'refund', icon: 'rupee', label: 'Refund', msg: 'Where is my refund?' },
    { id: 'delivery', icon: 'truck', label: 'Delivery', msg: 'Where is my order?' },
    { id: 'wallet', icon: 'wallet', label: 'Wallet', msg: 'What is my wallet balance?' },
  ] as { id: string; icon: IconName; label: string; msg: string }[],
} as const;
