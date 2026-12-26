export type Tint = 'neutral' | 'red' | 'orange' | 'green' | 'cream';
export type ArtName =
  | 'tomato' | 'potato' | 'onion' | 'carrot' | 'cucumber' | 'spinach' | 'chilli' | 'cauliflower' | 'capsicum'
  | 'broccoli' | 'apple' | 'banana' | 'lemon' | 'beetroot' | 'coriander' | 'basket' | 'organic' | 'essentials';
export type Unit = 'kg' | '500g' | '250g' | 'piece' | 'bunch' | 'dozen';
export type ServiceMode = 'normal' | 'rain' | 'closed';

export interface RawProduct {
  id: string; name: string; art: ArtName; tint?: Tint; category: string[]; price: number; mrp?: number; unit: Unit;
  rating?: number; reviews?: number; stock?: number; organic?: boolean; fresh?: boolean; origin?: string;
  description?: string; quality?: string[]; tags?: string[]; popularity?: number;
}
export interface Product extends Required<Omit<RawProduct, 'organic' | 'fresh'>> {
  organic: boolean; fresh: boolean;
  /** Pack sizes: products sharing `variantGroup` are packs of one item; `pack` is this one's size ("5 kg"). Live mode only. */
  variantGroup?: string; pack?: string;
  /** Uploaded photos (public URLs, first is the main one). Live mode only; without them the drawing in `art` shows. */
  images?: string[];
}

export interface Category { id: string; label: string; art: ArtName; tint: Tint }
/** `value`: percent for pct, rupees for flat; `cap` and `min` are rupees. */
export interface Coupon { code: string; title: string; detail: string; type: 'pct' | 'flat' | 'delivery'; value: number; cap?: number; min: number }
export interface Address {
  id: string; tag: string; name: string; line1: string; line2: string; city: string; phone: string;
  /** The map pin the customer put on their door (both or neither); older addresses have none. */
  lat?: number; lng?: number;
}
export interface Slot { id: string; label: string; note: string; cutoff: number }
export interface PaymentMethod { id: string; label: string; detail: string; mono?: string; tone?: string; icon?: string }
/** `price` (rupees per unit) is what the server charged; server orders only. */
export interface OrderItem { id: string; qty: number; price?: number; /** Server orders: the name as it was when ordered. */ name?: string }
export interface Order {
  id: string; placedAt: string; status: number; items: OrderItem[]; total: number; slot: string; payment: string;
  addressId: string; deliveredAt?: string; cancelReason?: string;
  /** Server orders only: the row id (what the order functions take), the address as it was when ordered, and the assigned rider. */
  uuid?: string; address?: Address; rider?: { name: string; rating: number; vehicle: string; phone: string };
  /** Server orders only: when each step happened ('' if not yet), pre-order (delivered in `slot`, not minutes), and whether the money is in. */
  times?: string[]; preorder?: boolean; paid?: boolean;
  /** Server orders only: pending | paid | failed | cod_due | refund_pending | refunded (what the cancelled summary says about the money). */
  paymentStatus?: string;
  /** Server instant orders only: the latest promised arrival as a phone-local clock time ("10:42 PM"). */
  promisedBy?: string;
  /** Server orders only: the person has given the order stars (Rate your order is shown until then). */
  rated?: boolean;
  /** Server orders only: the stars the person gave the order and the delivery partner (either may come first), and whether they wrote a review. */
  rating?: { order?: number; rider?: number; commented?: boolean };
  /** Server orders only: when it was cancelled ("21 Dec, 1:33 PM"). */
  cancelledAt?: string;
  /** Server orders only: rupees paid from the wallet; `total` is still the whole bill. */
  wallet?: number;
  /** Server orders only: the long order number support uses ("2500000000000123"), a string to keep all 16 digits. */
  orderNumber?: string;
  /** Server orders only: the bill in rupees. `deliveryWaived` is the fee free delivery saved (0 if none or unknown). */
  bill?: { subtotal: number; mrpTotal: number; discount: number; delivery: number; handling: number; rain: number; deliveryWaived: number; coupon?: string };
  /** Server orders only: "December 20, 10:25 PM" in the phone's time zone. */
  deliveredOn?: string; cancelledOn?: string;
  /** Server orders only: delivered by the promised time (instant) or before the slot ended. Missing when unknown. */
  onTime?: boolean;
}
/** What the Rate screen sends for the order: only the parts given now (item stars are product reviews, sent separately). */
export interface OrderRating { order?: number; rider?: number; comment?: string }
/** `order`: the public id (FK-…) of the order it is about, when there is one. */
export interface Notification { id: string; kind: string; title: string; body: string; time: string; read: boolean; order?: string }
export interface Review { id: string; name: string; rating: number; date: string; text: string }
export interface Faq { id: string; topic: string; q: string; a: string }
/** A quick action under a support bot reply: open an order (track / cancel lives on its screen) or ask for a person. */
export type SupportAction = { kind: 'track' | 'cancel'; order: string } | { kind: 'human' };
/** One support chat message. `from`: me (customer), bot (smart reply) or agent (FreshKart staff). `at` is ISO time. */
export interface SupportMessage { id: string; from: 'me' | 'bot' | 'agent'; text: string; at: string; actions?: SupportAction[] }
/** open: the bot answers; waiting: handed to a person; closed: the next message starts a new conversation. */
export type SupportStatus = 'open' | 'waiting' | 'closed';
/** `role` comes from the account (app_metadata.role); missing means customer, so older saved profiles still load. */
export interface UserProfile { name: string; phone: string; email: string; memberSince: string; role?: 'customer' | 'rider' }

/** A delivery a rider is out with (the `rider-deliveries` function). Money is rupees. */
export interface Delivery { id: string; publicId: string; customer: string; phone: string; address: string; collect: number }
export interface ProductQuery {
  q?: string; category?: string; organic?: boolean; inStock?: boolean; minDiscount?: number; maxPrice?: number; sort?: string;
}
export type IllustrationName = 'farm' | 'quality' | 'delivery' | 'rain' | 'closed';
export interface OnboardingSlide { id: string; art: IllustrationName; title: string; body: string }

/** What Home shows, from the `home_feed` RPC (or the mock). Prices are rupees. */
export interface HomeFeed {
  categories: Category[];
  popular: Product[];
  best: Product[];
  arrival: Product[];
  deal: Product[];
  bundle: { products: Product[]; /** Rupees off the sum. */ discount: number };
}
/** Response of the `cart-quote` Edge Function. Money is paise. */
export interface ServerQuote {
  /** Added by the app, not the server: cart lines whose product was deleted from the catalogue (dropped from the cart). */
  gone?: string[];
  /** Each cart line at the server's current price; `available` is false when it can't be ordered (left out of the totals). */
  lines: { product_id: string; qty: number; price_paise: number; mrp_paise: number; available: boolean }[];
  subtotal_paise: number; mrp_total_paise: number; discount_paise: number; delivery_paise: number; handling_paise: number;
  rain_paise: number; total_paise: number; savings_paise: number; free_delivery: boolean; amount_to_free_delivery_paise: number;
  /** The delivery fee free delivery saved (0 when charged). */
  delivery_waived_paise?: number;
  coupon: { code: string; title: string; detail: string; type: Coupon['type']; discount_paise: number; free_delivery: boolean } | null;
  coupon_error: { code: string; message: string } | null;
  warnings: { product_id: string; name: string; code: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'UNAVAILABLE' | 'QTY_LIMIT'; message: string; available_qty: number }[];
  service_mode: ServiceMode;
}

/** Response of `delivery-slots`. */
export interface ServerSlots {
  shop_open: boolean;
  days: { date: string; label: string; slots: { id: string; label: string; note: string | null; available: boolean; reason: 'passed' | 'full' | 'closed' | null }[] }[];
  first_available: { date: string; slot_id: string } | null;
  /** Instant delivery when the admin has it on and the shop is open (place it with `slot_id: 'instant'`, today). Older servers omit it. */
  instant?: { id: string; label: string; note: string; min_minutes: number; max_minutes: number } | null;
}

/** Response of `place-order`. */
export interface PlacedOrder {
  order_id: string; public_id: string; status: string; payment_status: string; payment_method: string; total_paise: number; is_preorder: boolean;
  /** Paid from the wallet; `amount_paise` is what is left to pay (online or on delivery). */
  wallet_paise?: number;
  razorpay_order_id: string | null; key_id: string | null; amount_paise: number; currency: string;
}

/** What the product screen shows, from the `product_detail` RPC (or the mock). `histogram` is the % of ratings for 5 down to 1 stars. */
export interface ProductDetail { product: Product; related: Product[]; reviews: Review[]; histogram: number[] }
