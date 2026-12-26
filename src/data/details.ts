// Copy for the Product details screen (shop.jsx · ProductDetailsScreen).
import type { Product } from '../models/types';

export const DETAILS = {
  notFound: { title: 'Product not found', message: 'This item may have been removed. Browse the shelves instead.', action: 'Browse products' },
  error: { title: 'We couldn’t load this product', message: 'Check your connection and try again.', action: 'Try again' },
  errorToast: 'Couldn’t load the product',
  delivery: { label: 'Delivery', value: (eta: string) => (/^(Opens|Tomorrow)/.test(eta) ? eta : `Today, ${eta}`) },
  origin: 'Farm origin',
  aboutTitle: 'About this item',
  more: ' Stored at 4–8 °C from farm gate to our hub and delivered in breathable, plastic-free crates. Best consumed within 4–5 days of delivery.',
  readMore: 'Read more',
  showLess: 'Show less',
  qualityTitle: 'Quality promise',
  reviewsTitle: 'Ratings & reviews',
  /** Shown instead of stars when a product has no real ratings yet. */
  newProduct: 'New',
  ratings: (n: number) => `${n.toLocaleString('en-IN')} rating${n === 1 ? '' : 's'}`,
  noRatings: 'No ratings yet',
  noRatingsHint: 'Ratings come from customers who bought it. Order it and be the first to rate it.',
  /** Share of ratings per star, 5 down to 1 (web reference). */
  histogram: [68, 21, 7, 3, 1],
  rateTitle: 'Rate this product',
  rated: 'Thanks for rating!',
  ratedToast: 'Thanks for your rating!',
  rateFailed: 'Couldn’t save your rating',
  relatedTitle: 'You may also like',
  addToCart: 'Add to Cart',
  update: 'Update',
  buyNow: 'Buy Now',
  slideNames: { closeUp: (n: string) => `${n}, close-up`, photo: (n: string, i: number) => `${n}, photo ${i}`, crate: 'Packed fresh in a FreshKart crate' },
  shareFailed: 'Couldn’t open the share sheet',
  cartUpdated: (qty: number, name: string) => `Cart updated · ${qty} × ${name}`,
  share: (p: Product, eta: string) => ({ title: p.name, message: `${p.name} on FreshKart: fresh, delivered ${/^(Opens|Tomorrow)/.test(eta) ? 'to your door' : `in ${eta.replace(' · Rain', '')}`}. https://freshkart.app/p/${p.id}` }),
} as const;
