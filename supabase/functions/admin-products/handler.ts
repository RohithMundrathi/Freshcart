import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

// What the mobile app can draw: ArtName, Tint and Unit in src/models/types.ts. Keep in step with them.
export const ARTS = ['tomato', 'potato', 'onion', 'carrot', 'cucumber', 'spinach', 'chilli', 'cauliflower', 'capsicum', 'broccoli',
  'apple', 'banana', 'lemon', 'beetroot', 'coriander', 'basket', 'organic', 'essentials'] as const;
export const TINTS = ['neutral', 'red', 'orange', 'green', 'cream'] as const;
export const UNITS = ['kg', '500g', '250g', 'piece', 'bunch', 'dozen'] as const;
export const TAGS = ['bestseller', 'arrival', 'deal'] as const;

/** "Baby Spinach (Organic)" -> "baby-spinach-organic". Empty when the name has no letters or digits. */
export const slugify = (name: string) =>
  name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const paise = (what: string) =>
  z.number({ required_error: `Enter the ${what}.`, invalid_type_error: `Enter the ${what} in paise.` }).int(`Enter the ${what} as a whole number.`).positive(`The ${what} must be above ₹0.`);
const optText = (what: string, max: number) => z.string().trim().max(max, `Keep the ${what} under ${max} characters.`).optional();
// Pack sizes: products sharing a variant_group are offered as one item in the cart's pack dropdown.
export const variantGroup = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,40}$/, 'Use up to 40 lowercase letters, digits or dashes for the pack group.');
export const packLabel = z.string().trim().min(1, 'Enter the pack size, e.g. 5 kg.').max(20, 'Keep the pack size under 20 characters.');
const productId = z.string({ required_error: 'Missing product.' }).min(1, 'Missing product.');

const create = z.object({
  action: z.literal('create'),
  name: z.string({ required_error: 'Enter the product name.' }).trim().min(2, 'The name needs at least 2 characters.').max(60, 'Keep the name under 60 characters.'),
  category_id: z.string({ required_error: 'Choose a category.' }).min(1, 'Choose a category.'),
  unit: z.enum(UNITS, { errorMap: () => ({ message: 'Choose how it is sold.' }) }),
  price_paise: paise('price'),
  mrp_paise: paise('MRP'),
  stock: z.number({ required_error: 'Enter the opening stock.', invalid_type_error: 'Enter the opening stock.' }).int('Enter whole units.').min(0, 'Stock can’t be below 0.').max(100_000, 'That’s more stock than we can hold.'),
  art: z.enum(ARTS, { errorMap: () => ({ message: 'Choose a picture from the list.' }) }).default('basket'),
  tint: z.enum(TINTS, { errorMap: () => ({ message: 'Choose a tile colour from the list.' }) }).default('neutral'),
  origin: optText('farm origin', 80),
  description: optText('description', 500),
  organic: z.boolean().default(false),
  fresh: z.boolean().default(false),
  tags: z.array(z.enum(TAGS)).max(TAGS.length).default([]),
  is_active: z.boolean().default(true),
  variant_group: variantGroup.optional(),
  pack_label: packLabel.optional(),
});

// discriminatedUnion (not union) so a bad field reports its own message instead of a generic union error.
const schema = z.discriminatedUnion('action', [
  create,
  z.object({ action: z.literal('set_active'), product_id: productId, is_active: z.boolean({ required_error: 'Say whether to show or hide it.' }) }),
  z.object({ action: z.literal('delete'), product_id: productId }),
], { errorMap: (issue, ctx) => ({ message: issue.code === 'invalid_union_discriminator' ? 'Unknown product action.' : ctx.defaultError }) });

const failed = (what: string) => new HttpError(500, 'UPDATE_FAILED', `We couldn’t ${what} the product. Try again.`);

/**
 * Adds, hides/restores and permanently deletes catalogue products (admins only). Hiding (is_active = false) takes the
 * product off every catalogue RPC and makes checkout refuse it; past orders keep their snapshot. Deleting is only for
 * products nobody has ordered or reviewed; carts, wishlists and category links go with it (ON DELETE CASCADE).
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.products,
  run: async ({ admin, body }) => {
    if (body.action === 'create') {
      if (body.price_paise > body.mrp_paise) throw new HttpError(400, 'PRICE_ABOVE_MRP', 'The price can’t be above the MRP.');
      const id = slugify(body.name);
      if (!id) throw new HttpError(400, 'VALIDATION', 'Use letters or numbers in the name.');
      const [{ data: clash }, { data: cat }] = await Promise.all([
        admin.from('products').select('id').eq('id', id).maybeSingle(),
        admin.from('categories').select('id').eq('id', body.category_id).maybeSingle(),
      ]);
      if (clash) throw new HttpError(409, 'PRODUCT_EXISTS', `A product with the id “${id}” already exists. Use a different name.`);
      if (!cat) throw new HttpError(400, 'CATEGORY_NOT_FOUND', 'That category doesn’t exist. Refresh and choose another.');

      const { action: _a, category_id, ...fields } = body;
      const { error } = await admin.from('products').insert({ id, ...fields, origin: fields.origin || null, description: fields.description || null, variant_group: fields.variant_group ?? null, pack_label: fields.pack_label ?? null });
      // 23505: someone created the same id between the check and the insert.
      if (error) throw error.code === '23505' ? new HttpError(409, 'PRODUCT_EXISTS', `A product with the id “${id}” already exists. Use a different name.`) : failed('save');
      const link = await admin.from('product_categories').insert({ product_id: id, category_id });
      if (link.error) {
        await admin.from('products').delete().eq('id', id); // no half-made product without a category
        throw failed('save');
      }
      return { product_id: id, name: body.name, is_active: body.is_active };
    }

    const { data: p } = await admin.from('products').select('id, name, image_paths').eq('id', body.product_id).maybeSingle();
    if (!p) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'We couldn’t find that product. Refresh the list.');

    if (body.action === 'set_active') {
      const { error } = await admin.from('products').update({ is_active: body.is_active }).eq('id', p.id);
      if (error) throw failed(body.is_active ? 'restore' : 'hide');
      return { product_id: p.id, name: p.name, is_active: body.is_active };
    }

    const [orders, reviews] = await Promise.all([
      admin.from('order_items').select('id', { count: 'exact', head: true }).eq('product_id', p.id),
      admin.from('reviews').select('id', { count: 'exact', head: true }).eq('product_id', p.id),
    ]);
    if (orders.error || reviews.error) throw failed('delete');
    if ((orders.count ?? 0) > 0 || (reviews.count ?? 0) > 0) {
      throw new HttpError(409, 'PRODUCT_IN_USE', 'This product has orders or reviews. Hide it instead.');
    }
    const { error } = await admin.from('products').delete().eq('id', p.id);
    if (error) throw failed('delete');
    // Best effort: a leftover photo is harmless, so a storage failure doesn't undo the delete.
    if (p.image_paths?.length) await admin.storage.from('product-images').remove(p.image_paths).catch(() => {});
    return { product_id: p.id, name: p.name, deleted: true };
  },
});
