import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { buildInvoicePdf } from '../_shared/invoice.ts';
import type { Db } from '../_shared/supabase.ts';

const schema = z.object({ order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.') });

const EXPIRES_IN = 3600;

const signed = async (admin: Db, path: string) => {
  const { data } = await admin.storage.from('invoices').createSignedUrl(path, EXPIRES_IN);
  return data?.signedUrl ?? null;
};

/**
 * Returns a 1-hour signed URL for the PDF invoice of the person's own order. The PDF is built once, stored as
 * invoices/{user_id}/{order_id}.pdf and remembered in orders.invoice_path.
 */
export const handler = handle({
  schema,
  run: async ({ admin, user, body }) => {
    const { data: order } = await admin.from('orders').select('*').eq('id', body.order_id).eq('user_id', user.id).maybeSingle();
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');
    if (order.status === 'cancelled' || order.payment_status === 'pending') {
      throw new HttpError(409, 'INVOICE_UNAVAILABLE', 'Your invoice is ready once the order is confirmed.');
    }

    if (order.invoice_path) {
      const url = await signed(admin, order.invoice_path);
      if (url) return { url, expires_in: EXPIRES_IN };
    }

    const [{ data: items }, { data: profile }] = await Promise.all([
      admin.from('order_items').select('name, unit, qty, price_paise').eq('order_id', order.id),
      admin.from('profiles').select('name, phone').eq('user_id', user.id).maybeSingle(),
    ]);
    const bytes = await buildInvoicePdf({
      public_id: order.public_id, placed_at: order.placed_at,
      customer: { name: profile?.name ?? null, phone: profile?.phone ?? null },
      address: order.address, items: items ?? [],
      subtotal_paise: order.subtotal_paise, discount_paise: order.discount_paise, coupon_code: order.coupon_code,
      delivery_paise: order.delivery_paise, handling_paise: order.handling_paise, rain_paise: order.rain_paise, total_paise: order.total_paise,
      payment_method: order.payment_method, payment_status: order.payment_status, is_preorder: order.is_preorder,
    });

    const path = `${user.id}/${order.id}.pdf`;
    const up = await admin.storage.from('invoices').upload(path, bytes, { contentType: 'application/pdf', upsert: true });
    if (up.error) throw new Error(up.error.message);
    await admin.from('orders').update({ invoice_path: path }).eq('id', order.id);

    const url = await signed(admin, path);
    if (!url) throw new Error('could not sign the invoice url');
    return { url, expires_in: EXPIRES_IN };
  },
});
