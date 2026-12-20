import { create } from 'zustand';
import type { ServerQuote } from '../models/types';

/** The server's price for the cart (live mode). Not persisted: it is recomputed whenever the cart or coupon changes. */
interface QuoteState {
  /** What the stored quote was computed for: the cart items and coupon code. */
  key: string;
  status: 'idle' | 'loading' | 'ready' | 'error';
  quote: ServerQuote | null;
  error: string;
  set: (p: Partial<Pick<QuoteState, 'key' | 'status' | 'quote' | 'error'>>) => void;
}

export const useQuoteStore = create<QuoteState>((set) => ({
  key: '', status: 'idle', quote: null, error: '',
  set: (p) => set(p),
}));
