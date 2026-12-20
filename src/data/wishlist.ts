// Copy for the Wishlist screen (shop.jsx · WishlistScreen).

export const WISHLIST = {
  title: (n: number) => `Wishlist${n ? ` (${n})` : ''}`,
  skeletons: 4,
  note: 'Prices update daily. We’ll notify you when saved items drop in price.',
  addAll: 'Add all',
  addedAll: (n: number) => ({ message: `${n} item${n === 1 ? '' : 's'} added to cart` }),
  nothingToAdd: { message: 'Nothing to add', detail: 'Everything in stock is already in your cart.' },
  addToCart: 'Add to Cart',
  notify: 'Notify me',
  notified: (name: string) => ({ message: `We’ll notify you when ${name} is back` }),
  remove: (name: string) => `Remove ${name} from wishlist`,
  empty: { title: 'Your wishlist is empty', message: 'Tap the heart on any product to save it here for later.', action: 'Explore products' },
} as const;
