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
export interface Product extends Required<Omit<RawProduct, 'organic' | 'fresh'>> { organic: boolean; fresh: boolean }

export interface Category { id: string; label: string; art: ArtName; tint: Tint }
export interface Coupon { code: string; title: string; detail: string; type: 'pct' | 'flat' | 'delivery'; value: number; cap?: number; min: number }
export interface Address { id: string; tag: string; name: string; line1: string; line2: string; city: string; phone: string }
export interface Slot { id: string; label: string; note: string; cutoff: number }
export interface PaymentMethod { id: string; label: string; detail: string; mono?: string; tone?: string; icon?: string }
export interface OrderItem { id: string; qty: number }
export interface Order {
  id: string; placedAt: string; status: number; items: OrderItem[]; total: number; slot: string; payment: string;
  addressId: string; deliveredAt?: string; cancelReason?: string;
  /** Server orders only: the row id (what the order functions take), the address as it was when ordered, and the assigned rider. */
  uuid?: string; address?: Address; rider?: { name: string; rating: number; vehicle: string; phone: string };
}
export interface Notification { id: string; kind: string; title: string; body: string; time: string; read: boolean }
export interface Review { id: string; name: string; rating: number; date: string; text: string }
export interface Faq { id: string; topic: string; q: string; a: string }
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
  subtotal_paise: number; mrp_total_paise: number; discount_paise: number; delivery_paise: number; handling_paise: number;
  rain_paise: number; total_paise: number; savings_paise: number; free_delivery: boolean; amount_to_free_delivery_paise: number;
  coupon: { code: string; title: string; detail: string; type: Coupon['type']; discount_paise: number; free_delivery: boolean } | null;
  coupon_error: { code: string; message: string } | null;
  warnings: { product_id: string; name: string; code: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'UNAVAILABLE'; message: string; available_qty: number }[];
  service_mode: ServiceMode;
}

/** Response of `delivery-slots`. */
export interface ServerSlots {
  shop_open: boolean;
  days: { date: string; label: string; slots: { id: string; label: string; note: string | null; available: boolean; reason: 'passed' | 'full' | 'closed' | null }[] }[];
  first_available: { date: string; slot_id: string } | null;
}

/** Response of `place-order`. */
export interface PlacedOrder {
  order_id: string; public_id: string; status: string; payment_status: string; payment_method: string; total_paise: number; is_preorder: boolean;
  razorpay_order_id: string | null; key_id: string | null; amount_paise: number; currency: string;
}

/** What the product screen shows, from the `product_detail` RPC (or the mock). `histogram` is the % of ratings for 5 down to 1 stars. */
export interface ProductDetail { product: Product; related: Product[]; reviews: Review[]; histogram: number[] }
