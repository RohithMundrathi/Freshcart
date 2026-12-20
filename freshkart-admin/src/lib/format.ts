import { formatINR } from '@/ui/models/product.js';

/** Money is integer paise in the database; the UI shows whole rupees. */
export const inr = (paise: number) => formatINR(paise / 100);
export const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
