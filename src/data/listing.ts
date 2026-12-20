// Copy for the Categories (product listing) screen (shop.jsx · CategoriesScreen).

export const LISTING = {
  title: 'All products',
  loadingCount: 'Loading…',
  skeletons: 4,
  empty: {
    title: 'No matches found',
    withQuery: (q: string) => `We couldn’t find anything for “${q}”. Try another word or clear filters.`,
    withoutQuery: 'No products match these filters right now.',
    action: 'Clear filters',
  },
  error: { title: 'We couldn’t load products', message: 'Check your connection and try again.', action: 'Try again' },
} as const;

export const itemCount = (n: number) => `${n} item${n === 1 ? '' : 's'}`;
