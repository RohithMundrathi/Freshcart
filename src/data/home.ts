// Copy and sample choices for the Home screen (shop.jsx · HomeScreen).

export type RecTab = 'best' | 'arrival' | 'deal';

export const HOME = {
  eta: '18 min',
  /** Header ETA when the admin has instant delivery on (minutes from the server). */
  instantEta: (min: number, max: number) => (min === max ? `${min} min` : `${min}–${max} min`),
  /** Past the last same-day order: the first slot tomorrow. */
  tomorrowEta: (slot: string) => `Tomorrow, ${slot}`,
  opensEta: (time: string) => `Opens ${time}`,
  /** By the phone's clock: before noon, before 5 pm, then evening. */
  greeting: (hour: number) => (hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening'),
  tagline: { normal: 'What’s cooking today?', rain: 'Rainy day? We’ll bring the veggies to you.', closed: 'Plan tomorrow’s basket tonight.' },
  trending: ['Tomato', 'Spinach', 'Broccoli'],
  wallet: (amount: string | null) => (amount ? `FreshKart wallet, ${amount}. Open your profile` : 'FreshKart wallet. Open your profile'),
  firstOrder: {
    title: (amount: string) => `${amount} off your first order`,
    message: 'It’s in your FreshKart wallet and comes off at checkout.',
    action: 'Order now',
  },
  promo: { badge: 'Today only', title: 'Farm Fresh Vegetables', lead: 'Up to', offer: '30% OFF', action: 'Shop Now' },
  recommended: [
    { value: 'best', label: 'Best Sellers' },
    { value: 'arrival', label: 'Fresh Arrivals' },
    { value: 'deal', label: 'Today’s Deals' },
  ] as { value: RecTab; label: string }[],
  /** Frequently-bought-together bundle: product ids and the rupees knocked off the sum. */
  bundle: { ids: ['tomato', 'onion', 'coriander'], discount: 10 },
  empty: { title: 'Our shelves are empty right now', message: 'Fresh stock is on its way. Check back in a moment.' },
  error: { title: 'We couldn’t load the shelves', message: 'Check your connection and try again.' },
} as const;
