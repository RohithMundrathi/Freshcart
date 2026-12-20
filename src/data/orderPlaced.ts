// Copy for the Order Placed screen (orders.jsx · OrderPlacedScreen).

export const ORDER_PLACED = {
  title: { normal: 'Order placed!', preorder: 'Pre-order confirmed!' },
  sub: 'We’re picking the freshest produce for you. You’ll get updates as your order moves.',
  arriving: 'Arriving',
  order: (id: string) => `Order #${id}`,
  meta: (n: number, payment: string) => `${n} item${n === 1 ? '' : 's'} · ${payment}`,
  notify: 'We’ll notify you when it’s packed',
  continue: 'Continue shopping',
  track: 'Track order',
  rainDelay: (delay: string) => `+${delay}`,
} as const;
