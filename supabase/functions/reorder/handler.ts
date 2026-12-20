import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';

const schema = z.object({ order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.') });

interface Added { product_id: string; name: string; qty: number; cart_qty: number; capped: boolean }
interface Skipped { product_id: string | null; name: string; reason: string }

/**
 * Copies the items of the person's own earlier order into their cart. Items that are out of stock or no longer sold are
 * skipped; quantities are added to what is already in the cart, up to the stock on hand. Returns what was added and skipped.
 */
export const handler = handle({
  schema,
  run: async ({ admin, user, body }) => {
    const { data: order } = await admin.from('orders').select('id, public_id').eq('id', body.order_id).eq('user_id', user.id).maybeSingle();
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');

    const { data: items } = await admin.from('order_items').select('product_id, name, qty').eq('order_id', order.id);
    const lines = (items ?? []) as { product_id: string | null; name: string; qty: number }[];
    const ids = lines.map((l) => l.product_id).filter((id): id is string => !!id);

    const [{ data: products }, { data: cart }] = await Promise.all([
      admin.from('products').select('id, stock, is_active').in('id', ids),
      admin.from('cart_items').select('product_id, qty').eq('user_id', user.id).in('product_id', ids),
    ]);
    const stock = new Map((products ?? []).map((p: { id: string; stock: number; is_active: boolean }) => [p.id, p]));
    const inCart = new Map((cart ?? []).map((c: { product_id: string; qty: number }) => [c.product_id, c.qty]));

    const added: Added[] = [];
    const skipped: Skipped[] = [];
    for (const l of lines) {
      const p = l.product_id ? stock.get(l.product_id) : undefined;
      if (!l.product_id || !p || !p.is_active) { skipped.push({ product_id: l.product_id, name: l.name, reason: 'No longer available' }); continue; }
      if (p.stock <= 0) { skipped.push({ product_id: l.product_id, name: l.name, reason: 'Out of stock' }); continue; }
      const have = inCart.get(l.product_id) ?? 0;
      const qty = Math.min(have + l.qty, p.stock);
      if (qty <= have) { skipped.push({ product_id: l.product_id, name: l.name, reason: 'Your cart already has all we have' }); continue; }
      added.push({ product_id: l.product_id, name: l.name, qty: qty - have, cart_qty: qty, capped: have + l.qty > p.stock });
    }

    if (added.length) {
      const { error } = await admin.from('cart_items')
        .upsert(added.map((a) => ({ user_id: user.id, product_id: a.product_id, qty: a.cart_qty })), { onConflict: 'user_id,product_id' });
      if (error) throw new Error(error.message);
    }

    const n = (k: number) => `${k} item${k === 1 ? '' : 's'}`;
    const message = added.length === 0
      ? `Nothing from ${order.public_id} is available right now.`
      : `Added ${n(added.length)} from ${order.public_id}.${skipped.length ? ` ${n(skipped.length)} couldn’t be added.` : ''}`;
    return { order_id: order.id, added, skipped, message };
  },
});
