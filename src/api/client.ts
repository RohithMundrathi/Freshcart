// API integration layer. Every screen talks to the backend ONLY through these functions.
// By default they resolve against local sample data with simulated latency. To go live, set
// EXPO_PUBLIC_API_URL or call `configureApi({ baseUrl: 'https://…' })`: methods that have a live
// branch then use `http()`; the rest keep mocking until their endpoint exists.
import type { AuthError, User } from '@supabase/supabase-js';
import * as db from '../data/catalog';
import { DELIVERY } from '../data/catalog';
import { DETAILS } from '../data/details';
import { HOME } from '../data/home';
import { discountPct, toProduct, queryProducts } from '../models/product';
import type {
  Address, ArtName, Category, Coupon, Delivery, HomeFeed, Order, PlacedOrder, Product, ProductDetail, ProductQuery, Review, ServerQuote, ServerSlots,
  Tint, Unit, UserProfile,
} from '../models/types';
import { supabase } from './supabase';

/** `validation`: the input was rejected (show it next to the field). `network`: the call itself failed (show a Toast). */
export class ApiError extends Error {
  constructor(message: string, readonly kind: 'validation' | 'network' = 'validation', readonly code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiConfig {
  /** Empty string = mock mode. */
  baseUrl: string;
  latency: number;
  failRate: number;
  /** Mock only: make catalog calls return nothing, to exercise empty states. */
  empty: boolean;
  /** Mock only: extra milliseconds added to every call, to exercise loading states. */
  delay: number;
  fetch: typeof fetch | null;
}
const config: ApiConfig = { baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '', latency: 450, failRate: 0, empty: false, delay: 0, fetch: null };

export function configureApi(opts: Partial<ApiConfig>) { Object.assign(config, opts); }
export const isLive = () => config.baseUrl !== '';

const wait = (ms = config.latency) => new Promise<void>((r) => setTimeout(r, ms));
async function mock<T>(fn: () => T, ms?: number): Promise<T> {
  await wait((ms ?? config.latency) + config.delay);
  if (config.failRate && Math.random() < config.failRate) throw new ApiError('Network error. Please try again.', 'network');
  return fn();
}

/** Live transport, used once baseUrl is set. */
export async function http<T>(path: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await (config.fetch || fetch)(config.baseUrl + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new ApiError(`Request failed (${res.status})`, 'network');
  return res.json() as Promise<T>;
}

/** Matches Supabase Auth "SMS OTP Expiry" (see BACKEND.md). */
const OTP_EXPIRY_S = 300;

const AUTH_MESSAGES: Record<string, string> = {
  otp_expired: 'This code has expired. Request a new one.',
  over_sms_send_rate_limit: 'Too many codes requested. Try again in a minute.',
  over_request_rate_limit: 'Too many attempts. Try again in a minute.',
};

/** 4xx from Auth means the input was wrong (next to the field); no status or 5xx means the call failed (Toast). */
function authError(e: AuthError | null, fallback: string): ApiError {
  if (!e || !e.status || e.status >= 500) return new ApiError(e?.message ?? fallback, 'network');
  return new ApiError(AUTH_MESSAGES[e.code ?? ''] ?? fallback);
}

async function profileOf(u: User): Promise<UserProfile> {
  const { data } = await supabase!.from('profiles').select('name').eq('user_id', u.id).maybeSingle();
  return {
    name: data?.name ?? u.user_metadata?.full_name ?? '',
    phone: u.phone ? `+${u.phone}` : '',
    email: u.email ?? '',
    memberSince: String(new Date(u.created_at).getFullYear()),
    role: u.app_metadata?.role === 'rider' ? 'rider' : 'customer',
  };
}

export interface LocationAck { ok: boolean; watched: boolean; arrived: boolean; nextMs: number }

interface DeliveryRow {
  id: string; public_id: string; total_paise: number; payment_method: string; payment_status: string;
  address: { name?: string; phone?: string; line1?: string; line2?: string; city?: string; pincode?: string } | null;
}
/** Cash on delivery still owed is what the rider collects; paid orders collect nothing. */
const toDelivery = (r: DeliveryRow): Delivery => {
  const a = r.address ?? {};
  return {
    id: r.id, publicId: r.public_id, customer: a.name ?? '', phone: a.phone ?? '',
    address: [a.line1, a.line2, [a.city, a.pincode].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    collect: r.payment_status === 'cod_due' ? Math.round(r.total_paise / 100) : 0,
  };
};

/** Picks the live call when a baseUrl is configured, otherwise the mock. */
const route = <T>(live: () => Promise<T>, fake: () => Promise<T>) => (isLive() ? live() : fake());

const MOCK_PRODUCTS: Product[] = db.PRODUCTS.map(toProduct);

/**
 * Products the app has seen, by id. Cart and wishlist resolve through it (state/selectors.ts). Mock mode starts full;
 * live mode starts empty and fills as RPC results arrive (Splash loads the catalog first).
 */
export const productCache: Record<string, Product> = supabase ? {} : Object.fromEntries(MOCK_PRODUCTS.map((p) => [p.id, p]));

// ---- Live catalog: the RPCs in supabase/migrations/*_catalog_rpc.sql. Money arrives as paise; the UI uses rupees.

interface ProductRow {
  id: string; name: string; art: string | null; tint: string | null; unit: string; price_paise: number; mrp_paise: number;
  stock: number; organic: boolean; fresh: boolean; popularity: number; tags: string[]; origin: string | null;
  description: string | null; quality: string[]; rating: number | string; review_count: number; categories: string[];
}
interface ReviewRow { id: string; author_name: string | null; rating: number; body: string | null; created_at: string }

/** Row to Product; also remembers it in `productCache`. */
function fromRow(r: ProductRow): Product {
  const p = toProduct({
    id: r.id, name: r.name, art: (r.art ?? 'basket') as ArtName, tint: (r.tint ?? undefined) as Tint | undefined,
    category: r.categories, price: r.price_paise / 100, mrp: r.mrp_paise / 100, unit: r.unit as Unit,
    rating: Number(r.rating), reviews: r.review_count, stock: r.stock, organic: r.organic, fresh: r.fresh,
    origin: r.origin ?? '', description: r.description ?? '', quality: r.quality, tags: r.tags, popularity: r.popularity,
  });
  productCache[p.id] = p;
  return p;
}

const cards = (rows: ProductRow[] | null) => (rows ?? []).map(fromRow);

/** "Today", "3 days ago", "2 weeks ago", "5 months ago". */
function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  const unit = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'} ago`;
  if (days < 1) return 'Today';
  if (days < 7) return unit(days, 'day');
  if (days < 30) return unit(Math.floor(days / 7), 'week');
  if (days < 365) return unit(Math.floor(days / 30), 'month');
  return unit(Math.floor(days / 365), 'year');
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase!.rpc(fn, args);
  if (error) throw new ApiError(error.message, 'network');
  return data as T;
}

/** Every match, fetched 100 rows (the RPC maximum) at a time: the listing screens show the whole result. */
async function liveProducts(q: ProductQuery): Promise<Product[]> {
  const out: Product[] = [];
  for (let page = 1; ; page++) {
    const rows = await rpc<{ product: ProductRow; total_count: number }[]>('search_products', {
      q: q.q || null,
      category_slug: q.category && q.category !== 'all' ? q.category : null,
      organic: !!q.organic,
      in_stock: !!q.inStock,
      min_discount: q.minDiscount ?? 0,
      max_price_paise: q.maxPrice !== undefined && Number.isFinite(q.maxPrice) ? Math.round(q.maxPrice * 100) : null,
      sort: q.sort ?? 'popular',
      page,
      page_size: 100,
    });
    out.push(...rows.map((r) => fromRow(r.product)));
    if (!rows.length || out.length >= Number(rows[0].total_count)) return out;
  }
}

// ---- Cart and checkout: Edge Functions (supabase/functions). Prices are computed on the server; the app only sends ids and codes.

/** Calls an Edge Function. `{ code, message }` errors become ApiError (4xx: next to the field, otherwise a Toast). */
async function callFn<T>(name: string, body: Record<string, unknown>, headers?: Record<string, string>): Promise<T> {
  const { data, error } = await supabase!.functions.invoke(name, { body, headers });
  if (error) {
    const res = (error as { context?: Response }).context;
    const e = res && typeof res.json === 'function' ? ((await res.json().catch(() => null)) as { code?: string; message?: string } | null) : null;
    if (e?.message) throw new ApiError(e.message, res!.status >= 500 ? 'network' : 'validation', e.code);
    throw new ApiError('Couldn’t reach FreshKart. Check your connection and try again.', 'network');
  }
  return data as T;
}

/** The server prices cart_items, so the local cart is copied there first (upsert what is in the cart, delete the rest). */
async function syncCart(items: Record<string, number>) {
  const uid = (await supabase!.auth.getSession()).data.session?.user.id;
  if (!uid) throw new ApiError('Log in to continue.', 'validation', 'UNAUTHORIZED');
  const rows = Object.entries(items).filter(([, qty]) => qty > 0).map(([product_id, qty]) => ({ user_id: uid, product_id, qty }));
  if (rows.length) {
    const up = await supabase!.from('cart_items').upsert(rows, { onConflict: 'user_id,product_id' });
    if (up.error) throw new ApiError(up.error.message, 'network');
  }
  const del = supabase!.from('cart_items').delete().eq('user_id', uid);
  const { error } = rows.length ? await del.not('product_id', 'in', `(${rows.map((r) => `"${r.product_id}"`).join(',')})`) : await del;
  if (error) throw new ApiError(error.message, 'network');
}

interface AddressRow { id: string; tag: string; name: string; line1: string; line2: string | null; city: string; pincode: string; phone: string }
/** The app keeps city and pincode together ("Hyderabad 500034"); the table keeps them apart. */
const toAddress = (r: AddressRow): Address => ({ id: r.id, tag: r.tag, name: r.name, line1: r.line1, line2: r.line2 ?? '', city: `${r.city} ${r.pincode}`, phone: r.phone });

const ORDER_STATUS: Record<string, number> = { placed: 0, confirmed: 1, packed: 2, out_for_delivery: 3, delivered: 4, cancelled: -1 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Today, 9:42 AM", "18 Nov, 6:10 PM" in the phone's time zone. */
function when(iso: string): string {
  const d = new Date(iso);
  const t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  return d.toDateString() === new Date().toDateString() ? `Today, ${t}` : `${d.getDate()} ${MONTHS[d.getMonth()]}, ${t}`;
}

/** "Today", "Tomorrow" or "19 Nov" for a YYYY-MM-DD delivery date. */
function dayName(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const days = Math.round((new Date(y, m - 1, d).getTime() - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) / 86_400_000);
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${d} ${MONTHS[m - 1]}`;
}

interface OrderRow {
  id: string; public_id: string; status: string; placed_at: string; delivered_at: string | null; slot_label: string; slot_date: string;
  payment_method: string; total_paise: number; cancel_reason: string | null; address: (Partial<Address> & { pincode?: string }) | null;
  riders: { name: string; rating: number | string; vehicle: string | null; phone: string | null } | null;
  order_items: { product_id: string | null; qty: number }[];
}

/** An orders row (with items and rider) in the shape the order screens use. */
function toOrder(r: OrderRow): Order {
  const a = r.address;
  return {
    id: r.public_id, uuid: r.id, placedAt: when(r.placed_at), status: ORDER_STATUS[r.status] ?? 0,
    items: r.order_items.flatMap((i) => (i.product_id ? [{ id: i.product_id, qty: i.qty }] : [])),
    total: r.total_paise / 100, slot: `${dayName(r.slot_date)} · ${r.slot_label}`,
    payment: db.PAYMENT_METHODS.find((m) => m.id === r.payment_method)?.label ?? r.payment_method, addressId: '',
    ...(r.delivered_at ? { deliveredAt: when(r.delivered_at) } : {}),
    ...(r.cancel_reason ? { cancelReason: r.cancel_reason } : {}),
    ...(a ? { address: { id: '', tag: a.tag ?? '', name: a.name ?? '', line1: a.line1 ?? '', line2: a.line2 ?? '', city: `${a.city ?? ''} ${a.pincode ?? ''}`.trim(), phone: a.phone ?? '' } as Address } : {}),
    ...(r.riders ? { rider: { name: r.riders.name, rating: Number(r.riders.rating), vehicle: r.riders.vehicle ?? '', phone: r.riders.phone ?? '' } } : {}),
  };
}

/** Thrown when the person closes Razorpay checkout without paying. */
export class PaymentCancelled extends Error {
  constructor() { super('Payment cancelled'); this.name = 'PaymentCancelled'; }
}

export const api = {
  catalog: {
    categories: async (): Promise<Category[]> => {
      if (!supabase) return mock(() => (config.empty ? [] : db.CATEGORIES), 200);
      const { data, error } = await supabase.from('categories').select('id,label,art,tint').order('sort');
      if (error) throw new ApiError(error.message, 'network');
      return data as Category[];
    },
    products: (query: ProductQuery = {}): Promise<Product[]> =>
      supabase ? liveProducts(query) : mock(() => (config.empty ? [] : queryProducts(MOCK_PRODUCTS, query)), 350),
    /** One product with its related shelf, reviews and rating histogram. `undefined` when it does not exist. */
    detail: async (id: string): Promise<ProductDetail | undefined> => {
      if (!supabase) {
        return mock(() => {
          const p = MOCK_PRODUCTS.find((x) => x.id === id);
          if (!p) return undefined;
          const related = MOCK_PRODUCTS.filter((x) => x.id !== p.id && x.category.some((c) => p.category.includes(c))).slice(0, 6);
          return { product: p, related, reviews: db.REVIEWS, histogram: [...DETAILS.histogram] };
        }, 400);
      }
      const d = await rpc<{ product: ProductRow; related: ProductRow[]; histogram: number[]; reviews: ReviewRow[] } | null>('product_detail', { slug: id });
      if (!d) return undefined;
      const reviews: Review[] = d.reviews.map((r) => ({
        id: r.id, name: r.author_name || 'FreshKart customer', rating: r.rating, date: ago(r.created_at), text: r.body ?? '',
      }));
      return { product: fromRow(d.product), related: cards(d.related), reviews, histogram: d.histogram };
    },
    /** Home shelves. */
    home: async (): Promise<HomeFeed> => {
      if (!supabase) {
        return mock(() => {
          if (config.empty) return { categories: [], popular: [], best: [], arrival: [], deal: [], bundle: { products: [], discount: 0 } };
          const tagged = (t: string) => MOCK_PRODUCTS.filter((p) => p.tags.includes(t));
          return {
            categories: db.CATEGORIES,
            popular: [...MOCK_PRODUCTS].sort((a, b) => b.popularity - a.popularity).slice(0, 6),
            best: tagged('bestseller'),
            arrival: tagged('arrival'),
            deal: tagged('deal').sort((a, b) => discountPct(b) - discountPct(a)),
            bundle: {
              products: HOME.bundle.ids.map((id) => MOCK_PRODUCTS.find((p) => p.id === id)).filter((p): p is Product => !!p),
              discount: HOME.bundle.discount,
            },
          };
        }, 350);
      }
      const f = await rpc<{
        categories: Category[]; popular: ProductRow[]; bestsellers: ProductRow[]; arrivals: ProductRow[]; deals: ProductRow[];
        bundle: { discount_paise: number; products: ProductRow[] };
      }>('home_feed');
      return {
        categories: f.categories, popular: cards(f.popular), best: cards(f.bestsellers), arrival: cards(f.arrivals), deal: cards(f.deals),
        bundle: { products: cards(f.bundle.products), discount: f.bundle.discount_paise / 100 },
      };
    },
    /** Search dropdown. Slim rows, not cached: the product screen loads the full record. */
    suggestions: async (q: string): Promise<Product[]> => {
      if (!supabase) return mock(() => queryProducts(MOCK_PRODUCTS, { q }).slice(0, 5), 120);
      const rows = await rpc<Pick<ProductRow, 'id' | 'name' | 'art' | 'tint' | 'unit' | 'price_paise'>[]>('search_suggestions', { q });
      return rows.map((r) => toProduct({
        id: r.id, name: r.name, art: (r.art ?? 'basket') as ArtName, tint: (r.tint ?? undefined) as Tint | undefined,
        category: [], price: r.price_paise / 100, unit: r.unit as Unit,
      }));
    },
  },
  content: {
    onboarding: () => route(
      () => http<typeof db.ONBOARDING_SLIDES>('/content/onboarding'),
      () => mock(() => (config.empty ? [] : db.ONBOARDING_SLIDES), 350),
    ),
  },
  // Supabase when EXPO_PUBLIC_SUPABASE_URL/ANON_KEY are set, otherwise the mock.
  auth: {
    sendOtp: async (phone: string): Promise<{ requestId: string; expiresIn: number }> => {
      if (!/^\d{10}$/.test(phone)) throw new ApiError('Enter a valid 10-digit mobile number');
      if (!supabase) return mock(() => ({ requestId: 'otp_' + phone.slice(-4), expiresIn: OTP_EXPIRY_S }), 700);
      const { error } = await supabase.auth.signInWithOtp({ phone: `+91${phone}` });
      if (error) throw authError(error, 'Couldn’t send the code. Check the number and try again.');
      return { requestId: phone, expiresIn: OTP_EXPIRY_S };
    },
    verifyOtp: async (requestId: string, code: string): Promise<{ user: UserProfile }> => {
      if (!supabase) {
        return mock(() => {
          // Demo rule: any 6 digits verify except 000000, which shows the error state.
          if (code.length !== 6 || code === '000000') throw new ApiError('Incorrect OTP. Try again.');
          return { user: db.USER };
        }, 700);
      }
      const { data, error } = await supabase.auth.verifyOtp({ phone: `+91${requestId}`, token: code, type: 'sms' });
      if (error || !data.user) throw authError(error, 'Incorrect OTP. Try again.');
      return { user: await profileOf(data.user) };
    },
    signOut: async () => { await supabase?.auth.signOut(); },
    /** Profile shown in the app for a Supabase user (profiles row is created by the signup trigger). */
    profile: (user: User) => profileOf(user),
  },
  /** The delivery partner's side. Live mode only: in mock mode nobody is a rider. */
  rider: {
    /** Orders assigned to this rider that are out for delivery. */
    deliveries: async (): Promise<Delivery[]> => {
      if (!supabase) return [];
      const r = await callFn<{ deliveries: DeliveryRow[] }>('rider-deliveries', {});
      return r.deliveries.map(toDelivery);
    },
    /**
     * One position fix for one active delivery. `checkpoint` asks the server to save it and run the arrival check.
     * The answer paces the rider: `watched` says a customer is looking, `nextMs` is how soon to send the next fix.
     */
    sendLocation: (orderId: string, fix: { lat: number; lng: number; heading?: number | null; speed?: number | null }, checkpoint: boolean) =>
      callFn<LocationAck>('rider-location', { order_id: orderId, ...fix, checkpoint }),
    /** Riders may only take an order they carry from out for delivery to delivered. */
    markDelivered: (orderId: string) => callFn<{ status: string }>('update-order-status', { order_id: orderId }),
  },
  cart: {
    /** The cart priced by the server (live mode only). */
    quote: async (items: Record<string, number>, couponCode: string | null): Promise<ServerQuote> => {
      await syncCart(items);
      return callFn<ServerQuote>('cart-quote', { coupon_code: couponCode });
    },
  },
  coupons: {
    /** Offers shown under the coupon field. */
    list: async (): Promise<Coupon[]> => {
      if (!supabase) return mock(() => db.COUPONS, 150);
      const { data, error } = await supabase.from('coupons_public').select('code, title, detail, min_paise');
      if (error) throw new ApiError(error.message, 'network');
      // The public view hides type and value; the chips only need code, title and detail.
      return (data ?? []).map((c): Coupon => ({ code: c.code, title: c.title, detail: c.detail, type: 'flat', value: 0, min: c.min_paise / 100 }));
    },
    validate: async (code: string, subtotal: number, items: Record<string, number> = {}): Promise<Coupon> => {
      if (!supabase) {
        return mock((): Coupon => {
          const c = db.COUPONS.find((x) => x.code === code.trim().toUpperCase());
          if (!c) throw new ApiError('This coupon code isn’t valid');
          if (subtotal < c.min) throw new ApiError(`Add ₹${c.min - subtotal} more to use ${c.code}`);
          return c;
        }, 500);
      }
      await syncCart(items);
      const c = await callFn<{ code: string; title: string; detail: string; type: Coupon['type'] }>('validate-coupon', { code });
      // The discount itself always comes from cart-quote; value and min are not needed on the device.
      return { code: c.code, title: c.title, detail: c.detail, type: c.type, value: 0, min: 0 };
    },
  },
  checkout: {
    /** Delivery dates and slots with availability from the server (live mode only). */
    slots: () => callFn<ServerSlots>('delivery-slots', {}),
  },
  addresses: {
    list: async (): Promise<Address[]> => {
      const { data, error } = await supabase!.from('addresses').select('id, tag, name, line1, line2, city, pincode, phone').order('created_at');
      if (error) throw new ApiError(error.message, 'network');
      return (data as AddressRow[]).map(toAddress);
    },
    add: async (a: Address): Promise<Address> => {
      const uid = (await supabase!.auth.getSession()).data.session?.user.id;
      if (!uid) throw new ApiError('Log in to continue.', 'validation', 'UNAUTHORIZED');
      const m = a.city.match(/^(.*?)\s*(\d{6})$/);
      const { data, error } = await supabase!.from('addresses')
        .insert({ user_id: uid, tag: a.tag, name: a.name, line1: a.line1, line2: a.line2, city: m ? m[1] : a.city, pincode: m ? m[2] : '000000', phone: a.phone })
        .select('id, tag, name, line1, line2, city, pincode, phone').single();
      if (error) throw new ApiError(error.message, 'network');
      return toAddress(data as AddressRow);
    },
  },
  orders: {
    place: (payload: Pick<Order, 'items' | 'total' | 'slot' | 'payment' | 'addressId'>) =>
      mock((): Order => ({ id: 'FK-' + (20500 + Math.floor(Math.random() * 400)), placedAt: 'Just now', status: 0, ...payload }), 1100),
    /** Places the order on the server. A retry with the same `idempotencyKey` returns the same order. */
    placeLive: (o: { addressId: string; slotId: string; slotDate: string; payment: string; couponCode: string | null; idempotencyKey: string }) =>
      callFn<PlacedOrder>(
        'place-order',
        { address_id: o.addressId, slot_id: o.slotId, slot_date: o.slotDate, payment_method: o.payment, coupon_code: o.couponCode },
        { 'Idempotency-Key': o.idempotencyKey },
      ),
    verifyPayment: (orderId: string, p: { razorpay_payment_id: string; razorpay_signature: string }) =>
      callFn<{ payment_status: string }>('verify-payment', { order_id: orderId, ...p }),
    /** The tracking screen is open: the rider publishes live positions while this heartbeat is fresh (about 45 s). */
    heartbeat: async (orderId: string): Promise<void> => { if (supabase) await supabase.rpc('watch_order', { p_order: orderId }); },
    /** The customer's phone geocoded the address; the server uses it for the arrival check. First report wins. */
    setDestination: async (orderId: string, lat: number, lng: number): Promise<void> => {
      if (supabase) await supabase.rpc('set_order_destination', { p_order: orderId, p_lat: lat, p_lng: lng });
    },
    /** Cancels an order that has not been packed (used to release an order whose payment was abandoned). */
    cancel: (orderId: string, reason: string) => callFn<{ status: string }>('cancel-order', { order_id: orderId, reason }),
    invoice: (id: string) => mock(() => ({ url: `#invoice-${id}` }), 600),
    /** The person's orders, newest first (live mode). */
    list: async (): Promise<Order[]> => {
      const { data, error } = await supabase!.from('orders')
        .select('id, public_id, status, placed_at, delivered_at, slot_label, slot_date, payment_method, total_paise, cancel_reason, address, riders(name, rating, vehicle, phone), order_items(product_id, qty)')
        .order('placed_at', { ascending: false });
      if (error) throw new ApiError(error.message, 'network');
      return (data as unknown as OrderRow[]).map(toOrder);
    },
    /** Calls `onChange` whenever one of the person's orders changes (Realtime). Returns an unsubscribe. */
    watch: (onChange: () => void): (() => void) => {
      if (!supabase) return () => undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const ch = supabase.channel('orders')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => { clearTimeout(timer); timer = setTimeout(onChange, 300); })
        .subscribe();
      return () => { clearTimeout(timer); supabase!.removeChannel(ch); };
    },
    /** Puts an earlier order back in the cart on the server and says what was added and skipped. */
    reorder: (orderId: string) => callFn<{
      added: { product_id: string; name: string; qty: number; cart_qty: number; capped: boolean }[];
      skipped: { product_id: string | null; name: string; reason: string }[];
    }>('reorder', { order_id: orderId }),
    /** A 1-hour link to the PDF invoice. */
    invoiceUrl: (orderId: string) => callFn<{ url: string }>('generate-invoice', { order_id: orderId }),
  },
  payments: {
    /** Opens Razorpay checkout. Rejects with PaymentCancelled if the person backs out. */
    checkout: async (o: { keyId: string; razorpayOrderId: string; amountPaise: number; name: string; email: string; contact: string; color: string }) => {
      const { default: Razorpay } = await import('react-native-razorpay');
      try {
        return await Razorpay.open({
          key: o.keyId, amount: String(o.amountPaise), currency: 'INR', order_id: o.razorpayOrderId, name: 'FreshKart', description: 'Your fresh groceries',
          prefill: { name: o.name, email: o.email, contact: o.contact }, theme: { color: o.color },
        });
      } catch (e) {
        const err = e as { code?: number; description?: string };
        if (err?.code === 0 || /cancel/i.test(err?.description ?? '')) throw new PaymentCancelled();
        throw new ApiError(err?.description || 'The payment didn’t go through.', 'validation', 'PAYMENT_FAILED');
      }
    },
  },
  service: {
    /** Current service mode, then live changes (Realtime). Returns an unsubscribe. */
    watch: (onMode: (mode: 'normal' | 'rain' | 'closed') => void): (() => void) => {
      if (!supabase) return () => undefined;
      supabase.from('service_status').select('mode').single().then(({ data }) => { if (data) onMode(data.mode); });
      const ch = supabase.channel('service_status')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_status' }, (p) => {
          const m = (p.new as { mode?: 'normal' | 'rain' | 'closed' }).mode;
          if (m) onMode(m);
        })
        .subscribe();
      return () => { supabase!.removeChannel(ch); };
    },
  },
  user: {
    update: (patch: Partial<UserProfile>) => mock(() => patch, 600),
  },
  support: {
    reply: (text: string) => mock(() => supportReply(text), 900),
    faqs: () => route(() => http<typeof db.FAQS>('/support/faqs'), () => mock(() => (config.empty ? [] : db.FAQS), 300)),
  },
  pricing: { delivery: DELIVERY },
};

function supportReply(text: string): string {
  const t = text.toLowerCase();
  if (/refund|money|charged/.test(t)) return 'I can help with that. Refunds for missing or damaged items go back to your original payment method — UPI within 2–4 hours. Which order is this about?';
  if (/late|where|track|deliver/.test(t)) return 'Your order FK-20481 is out for delivery with Ravi and should arrive by 1:30 PM. Want me to share his number?';
  if (/fresh|bad|rotten|quality|damaged/.test(t)) return 'Sorry about that! Send a photo of the item and I’ll arrange a replacement or refund right away.';
  if (/cancel/.test(t)) return 'Orders can be cancelled until they’re packed. FK-20481 is already out for delivery, but I can help with a return at the door.';
  return 'Thanks for reaching out! A FreshKart specialist will join shortly. Meanwhile, you can pick a topic below.';
}
