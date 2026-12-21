// Copy for the Rate order screen (order stars, stars per item, detailed review, delivery partner).

export const RATE = {
  title: 'Rate order',
  titleDelivery: 'Rate delivery',
  itemsHeading: 'Items from FreshKart',
  orderQuestion: 'How was your order?',
  /** Word under the stars for 1 to 5. */
  words: ['Terrible', 'Bad', 'Okay', 'Good', 'Loved it'],
  line: (name: string, qty: number) => `${name} × ${qty}`,
  rateItem: (name: string) => `Rate ${name}`,
  review: 'Add a detailed review',
  reviewGiven: 'Your review',
  reviewLabel: 'Tell us more (optional)',
  reviewMax: 500,
  rider: (name: string) => `Rate your delivery partner (${name})`,
  riderQuestion: (name: string) => `How was ${name.split(' ')[0]}’s delivery?`,
  rated: 'Rated · ratings can’t be changed',
  submit: 'Submit',
  thanks: 'Thanks for rating!',
  failed: 'Couldn’t send your rating',
  empty: { title: 'Order not found', message: 'We couldn’t find this order. Check your orders list instead.', action: 'View orders' },
  notDelivered: 'You can rate an order once it’s delivered.',
} as const;
