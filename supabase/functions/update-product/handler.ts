import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { packLabel, variantGroup } from '../admin-products/handler.ts';
import { STAFF } from '../_shared/staff.ts';

const paise = (what: string) => z.number({ invalid_type_error: `Enter the ${what} in rupees.` }).int(`Enter the ${what} in whole rupees.`);

const schema = z.object({
  product_id: z.string({ required_error: 'Missing product.' }).min(1, 'Missing product.'),
  price_paise: paise('price').positive('The price must be above ₹0.').optional(),
  mrp_paise: paise('MRP').positive('The MRP must be above ₹0.').optional(),
  stock: z.number({ invalid_type_error: 'Enter the units on hand.' }).int('Enter whole units.').min(0, 'Stock can’t be below 0.').max(100_000, 'That’s more stock than we can hold.').optional(),
  // null takes the product out of its pack group / clears its pack size.
  variant_group: variantGroup.nullable().optional(),
  pack_label: packLabel.nullable().optional(),
}).refine((b) => [b.price_paise, b.mrp_paise, b.stock, b.variant_group, b.pack_label].some((v) => v !== undefined), { message: 'Nothing to change.' });

/**
 * Sets a product's selling price, MRP, units on hand and pack group / size (admins only). Customers see the change on their next
 * catalogue load or cart quote; a cart whose price moved shows "now ₹x (was ₹y)", and stock at 0 shows Sold out.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.products,
  run: async ({ admin, body }) => {
    const { data: p } = await admin.from('products').select('id, name, price_paise, mrp_paise, stock').eq('id', body.product_id).maybeSingle();
    if (!p) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'We couldn’t find that product.');

    const next = { price_paise: body.price_paise ?? p.price_paise, mrp_paise: body.mrp_paise ?? p.mrp_paise, stock: body.stock ?? p.stock };
    if (next.price_paise > next.mrp_paise) throw new HttpError(400, 'PRICE_ABOVE_MRP', 'The price can’t be above the MRP.');
    const pack = Object.fromEntries((['variant_group', 'pack_label'] as const).filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

    const { error } = await admin.from('products').update({ ...next, ...pack }).eq('id', p.id);
    if (error) throw new HttpError(500, 'UPDATE_FAILED', 'We couldn’t save the product. Try again.');
    return { product_id: p.id, name: p.name, ...next, ...pack };
  },
});
