// Copy for the Customer support screen (account.jsx · SupportScreen).
import type { IconName } from '../components/Icon';

export const SUPPORT = {
  agent: 'Tara',
  header: { name: 'FreshKart Support', status: 'Online · replies in ~1 min', avatar: 'Tara Support' },
  /** Demo number for the call button (the reference has none). */
  phone: '+91 80000 12345',
  callFailed: 'Couldn’t open the dialler',
  greeting: (first: string) => `Hi ${first}! I’m Tara from FreshKart. How can I help you today?`,
  greetingTime: '1:02 PM',
  now: 'Now',
  faqTitle: 'Frequently asked',
  faqError: 'Couldn’t load the FAQs',
  retry: 'Try again',
  today: 'Today',
  typing: 'Tara is typing…',
  topicsTitle: 'Choose a topic',
  placeholder: 'Type your message…',
  sendFailed: 'Message not delivered',
  /** Topic cards hide once the conversation has this many messages. */
  topicsUntil: 3,
  skeletonFaqs: 4,
  topics: [
    { id: 'order', icon: 'package', label: 'Order issue', msg: 'I have an issue with my order FK-20481' },
    { id: 'refund', icon: 'rupee', label: 'Refund', msg: 'I want a refund for a missing item' },
    { id: 'delivery', icon: 'truck', label: 'Delivery', msg: 'Where is my delivery?' },
    { id: 'quality', icon: 'leaf', label: 'Quality', msg: 'Some vegetables were not fresh' },
  ] as { id: string; icon: IconName; label: string; msg: string }[],
} as const;
