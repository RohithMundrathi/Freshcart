/** An error the client can show: `{ code, message }` with the HTTP status it travels under. */
export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Business errors raised by the SQL functions ('CODE' or 'CODE:detail') and the words we show for them. */
const BUSINESS: Record<string, [number, string]> = {
  OUT_OF_STOCK: [409, 'An item in your cart just sold out. Update your cart and try again.'],
  PRODUCT_UNAVAILABLE: [409, 'An item in your cart isn’t available any more. Remove it and try again.'],
  PRICE_CHANGED: [409, 'A price changed while you were checking out. Review your cart and try again.'],
  SLOT_FULL: [409, 'That delivery slot just filled up. Pick another slot.'],
  SLOT_NOT_FOUND: [400, 'Pick a delivery slot to continue.'],
  ADDRESS_NOT_FOUND: [404, 'Choose a delivery address to continue.'],
  COUPON_INVALID: [400, 'This coupon code isn’t valid'],
  COUPON_EXPIRED: [400, 'This coupon has expired'],
  COUPON_EXHAUSTED: [400, 'This coupon has been fully claimed'],
  COUPON_USER_LIMIT: [400, 'You’ve already used this coupon'],
  COUPON_FIRST_ORDER: [400, 'This coupon is for your first order only'],
  ORDER_NOT_FOUND: [404, 'We couldn’t find that order.'],
  NOT_CANCELLABLE: [409, 'This order can’t be cancelled any more.'],
  STATUS_CONFLICT: [409, 'Someone else just updated this order. Refresh and try again.'],
  ITEM_NOT_FOUND: [404, 'We couldn’t find that item.'],
  NOT_REFUNDABLE: [409, 'Only items on a delivered, paid order can be refunded.'],
  QTY_TOO_HIGH: [409, 'That’s more than is left to refund on this item. Refresh and try again.'],
  REFUND_TOO_HIGH: [409, 'That would refund more than the items cost on this order.'],
};

/** Returns `data`, or throws: a known business error becomes an HttpError, anything else is rethrown (500). */
export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) {
    const key = res.error.message.split(':')[0].trim();
    const hit = BUSINESS[key];
    if (hit) throw new HttpError(hit[0], key, hit[1]);
    throw new Error(res.error.message);
  }
  return res.data as T;
}
