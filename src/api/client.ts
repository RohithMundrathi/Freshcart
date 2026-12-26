// API integration layer. Every screen talks to the backend ONLY through these functions.
// By default they resolve against local sample data with simulated latency. To go live, set
// EXPO_PUBLIC_API_URL or call `configureApi({ baseUrl: 'https://…' })`: methods that have a live
// branch then use `http()`; the rest keep mocking until their endpoint exists.
import { requestCaptcha } from '../services/captcha';
import type { StoreHours } from '../models/delivery';
import type { LatLng } from '../models/geo';
import type { AuthError, User } from '@supabase/supabase-js';
import * as db from '../data/catalog';
import { DELIVERY } from '../data/catalog';
import { DETAILS } from '../data/details';
import { HOME } from '../data/home';
import { PROFILE, WALLET_SAMPLE_PAISE } from '../data/profile';
import { discountPct, toProduct, queryProducts } from '../models/product';
import { fromOsm, type OsmPlace, type PlaceAddress, type PlaceSuggestion } from '../models/places';
import type {
  Address, ArtName, Category, Coupon, Delivery, HomeFeed, Notification, Order, OrderRating, PlacedOrder, Product, ProductDetail, ProductQuery, Review, ServerQuote, ServerSlots,
  SupportMessage, SupportStatus, Tint, Unit, UserProfile,
} from '../models/types';
import { supabase } from './supabase';
import { searchTerm } from '../models/search';

/** `validation`: the input was rejected (show it next to the field). `network`: the call itself failed (show a Toast). */
/** What a person sees when the phone can't reach the server, instead of the platform's own text. */
export const OFFLINE_MESSAGE = 'You’re offline or the connection is weak. Check your internet and try again.';
// Transport failures from fetch/OkHttp/NSURLSession ("java.net.UnknownHostException: Unable to resolve host …").
const TRANSPORT = /java\.|UnknownHost|Unable to resolve host|Network request failed|Failed to fetch|fetch failed|NSURLError|ECONN|ETIMEDOUT|timed? ?out|SocketException|SSL/i;

export class ApiError extends Error {
  constructor(message: string, readonly kind: 'validation' | 'network' = 'validation', readonly code?: string) {
    super(TRANSPORT.test(message) ? OFFLINE_MESSAGE : message);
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
  // Supabase sends otp_expired for a wrong code too, so the message covers both.
  otp_expired: 'That code is wrong or has expired. Check it, or request a new one.',
  over_sms_send_rate_limit: 'Too many codes requested. Try again in a minute.',
  over_request_rate_limit: 'Too many attempts. Try again in a minute.',
};

/** 4xx from Auth means the input was wrong (next to the field); no status or 5xx means the call failed (Toast). */
function authError(e: AuthError | null, fallback: string): ApiError {
  if (!e || !e.status || e.status >= 500) return new ApiError(e?.message ?? fallback, 'network');
  return new ApiError(AUTH_MESSAGES[e.code ?? ''] ?? fallback);
}

async function profileOf(u: User): Promise<UserProfile> {
  const { data } = await supabase!.from('profiles').select('name, email').eq('user_id', u.id).maybeSingle();
  return {
    name: data?.name ?? u.user_metadata?.full_name ?? '',
    phone: u.phone ? `+${u.phone}` : '',
    // Phone-OTP accounts have no auth email; the one saved on the profile prefills Razorpay (wallets ask for it otherwise).
    email: data?.email || u.email || '',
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
  variant_group?: string | null; pack_label?: string | null; image_paths?: string[] | null;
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
  if (r.variant_group) { p.variantGroup = r.variant_group; p.pack = r.pack_label ?? undefined; }
  if (r.image_paths?.length && supabase) { const s = supabase; p.images = r.image_paths.map((path) => s.storage.from('product-images').getPublicUrl(path).data.publicUrl); }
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

/** orders.payment_method as the customer reads it ('wallet' is the FreshKart wallet; Razorpay instruments have their own labels). */
export const methodLabel = (m: string): string =>
  m === 'wallet' ? PROFILE.rows.wallet.label : db.PAYMENT_METHODS.find((x) => x.id === m)?.label ?? db.RAZORPAY_METHOD_LABELS[m] ?? m;

/**
 * A fresh name per postgres_changes subscription: removeChannel is async, and a remount that asks for the same name too soon
 * gets the old, already-subscribed channel back, where `.on()` throws (crashed the app on launch).
 */
const topic = (name: string) => `${name}:${Math.random().toString(36).slice(2)}`;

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

/**
 * The server prices cart_items, so the local cart is copied there first (upsert what is in the cart, delete the rest).
 * Returns the ids of lines whose product was deleted from the catalogue (the foreign key refuses them); the caller drops them.
 */
async function syncCart(items: Record<string, number>): Promise<string[]> {
  const uid = (await supabase!.auth.getSession()).data.session?.user.id;
  if (!uid) throw new ApiError('Log in to continue.', 'validation', 'UNAUTHORIZED');
  let rows = Object.entries(items).filter(([, qty]) => qty > 0).map(([product_id, qty]) => ({ user_id: uid, product_id, qty }));
  const gone: string[] = [];
  if (rows.length) {
    const up = await supabase!.from('cart_items').upsert(rows, { onConflict: 'user_id,product_id' });
    if (up.error?.code === '23503') {
      // One row at a time to find which products no longer exist.
      for (const r of rows) {
        const one = await supabase!.from('cart_items').upsert(r, { onConflict: 'user_id,product_id' });
        if (one.error?.code === '23503') gone.push(r.product_id);
        else if (one.error) throw new ApiError(one.error.message, 'network');
      }
      rows = rows.filter((r) => !gone.includes(r.product_id));
    } else if (up.error) throw new ApiError(up.error.message, 'network');
  }
  const del = supabase!.from('cart_items').delete().eq('user_id', uid);
  const { error } = rows.length ? await del.not('product_id', 'in', `(${rows.map((r) => `"${r.product_id}"`).join(',')})`) : await del;
  if (error) throw new ApiError(error.message, 'network');
  return gone;
}

interface AddressRow { id: string; tag: string; name: string; line1: string; line2: string | null; city: string; pincode: string; phone: string; lat: number | null; lng: number | null }
/** The app keeps city and pincode together ("Hyderabad 500034"); the table keeps them apart. */
const toAddress = (r: AddressRow): Address => ({
  id: r.id, tag: r.tag, name: r.name, line1: r.line1, line2: r.line2 ?? '', city: `${r.city} ${r.pincode}`, phone: r.phone,
  ...(r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : {}),
});
const ADDRESS_COLS = 'id, tag, name, line1, line2, city, pincode, phone, lat, lng';

const ORDER_STATUS: Record<string, number> = { placed: 0, confirmed: 1, packed: 2, out_for_delivery: 3, delivered: 4, cancelled: -1 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Today, 9:42 AM", "18 Nov, 6:10 PM" in the phone's time zone. */
function when(iso: string): string {
  const d = new Date(iso);
  const t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  return d.toDateString() === new Date().toDateString() ? `Today, ${t}` : `${d.getDate()} ${MONTHS[d.getMonth()]}, ${t}`;
}

/** "December 20, 10:25 PM" in the phone's time zone. */
const longWhen = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-US', { month: 'long' })} ${d.getDate()}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()}`;
};

/** When a slot order's window closes: the hour at the end of "7 – 9 AM" on its date, in shop time (IST). */
export function slotEnd(ymd: string, label: string): Date | null {
  const m = /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*$/i.exec(label);
  if (!m) return null;
  const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  return new Date(`${ymd}T${String(h).padStart(2, '0')}:${m[2] ?? '00'}:00+05:30`);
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
  order_items: { product_id: string | null; qty: number; price_paise: number; name?: string }[];
  status_history: { status: string; at: string }[] | null; is_preorder: boolean; payment_status: string;
  promised_by?: string | null;
  wallet_paise?: number;
  order_number?: string | null; slot_id?: string | null; coupon_code?: string | null;
  subtotal_paise?: number; mrp_total_paise?: number; discount_paise?: number; delivery_paise?: number; handling_paise?: number; rain_paise?: number;
  delivery_fee_waived_paise?: number;
  order_ratings: { order_rating: number | null; rider_rating?: number | null; comment?: string | null } | null;
}

/** Postgres refusals from the rating writes, in words: RLS (not delivered to you yet) and the one-rating-per-order key. */
function ratingError(e: { code?: string; message: string }, notYet: string): ApiError {
  if (e.message.includes('RATING_FINAL')) return new ApiError('You’ve already rated this.');
  if (e.code === '42501') return new ApiError(notYet);
  if (e.code === '23505') return new ApiError('You’ve already rated this order.');
  return new ApiError(e.message, 'network');
}

const STEP_STATUSES = ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered'];
/** "9:42 AM" in the phone's time zone. */
const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();

/** An orders row (with items and rider) in the shape the order screens use. */
function toOrder(r: OrderRow): Order {
  const a = r.address;
  return {
    id: r.public_id, uuid: r.id, placedAt: when(r.placed_at), status: ORDER_STATUS[r.status] ?? 0,
    items: r.order_items.flatMap((i) => (i.product_id ? [{ id: i.product_id, qty: i.qty, price: i.price_paise / 100, ...(i.name ? { name: i.name } : {}) }] : [])),
    times: STEP_STATUSES.map((s) => { const h = r.status_history?.find((e) => e.status === s); return h ? clock(h.at) : ''; }),
    preorder: r.is_preorder, paid: r.payment_status === 'paid', paymentStatus: r.payment_status,
    ...(r.promised_by ? { promisedBy: clock(r.promised_by) } : {}),
    rated: !!r.order_ratings?.order_rating,
    ...(r.order_ratings ? {
      rating: {
        ...(r.order_ratings.order_rating ? { order: r.order_ratings.order_rating } : {}),
        ...(r.order_ratings.rider_rating ? { rider: r.order_ratings.rider_rating } : {}),
        ...(r.order_ratings.comment ? { commented: true } : {}),
      },
    } : {}),
    ...(() => { const c = r.status_history?.findLast((e) => e.status === 'cancelled'); return c ? { cancelledAt: when(c.at), cancelledOn: longWhen(c.at) } : {}; })(),
    total: r.total_paise / 100, slot: `${dayName(r.slot_date)} · ${r.slot_label}`,
    ...(r.wallet_paise ? { wallet: r.wallet_paise / 100 } : {}),
    payment: methodLabel(r.payment_method), addressId: '',
    ...(r.delivered_at ? { deliveredAt: when(r.delivered_at), deliveredOn: longWhen(r.delivered_at) } : {}),
    ...(() => {
      // On time: by the promised minute (instant) or before the slot window closed. Unknown (no promise, odd label): left out.
      const by = r.promised_by ? new Date(r.promised_by) : r.slot_id ? slotEnd(r.slot_date, r.slot_label) : null;
      return r.delivered_at && by ? { onTime: new Date(r.delivered_at) <= by } : {};
    })(),
    ...(r.order_number ? { orderNumber: String(r.order_number) } : {}),
    ...(r.subtotal_paise !== undefined ? {
      bill: {
        subtotal: r.subtotal_paise / 100, mrpTotal: (r.mrp_total_paise ?? r.subtotal_paise) / 100, discount: (r.discount_paise ?? 0) / 100, delivery: (r.delivery_paise ?? 0) / 100,
        handling: (r.handling_paise ?? 0) / 100, rain: (r.rain_paise ?? 0) / 100, deliveryWaived: (r.delivery_fee_waived_paise ?? 0) / 100,
        ...(r.coupon_code ? { coupon: r.coupon_code } : {}),
      },
    } : {}),
    ...(r.cancel_reason ? { cancelReason: r.cancel_reason } : {}),
    ...(a ? { address: {
      id: '', tag: a.tag ?? '', name: a.name ?? '', line1: a.line1 ?? '', line2: a.line2 ?? '', city: `${a.city ?? ''} ${a.pincode ?? ''}`.trim(), phone: a.phone ?? '',
      ...(a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng } : {}),
    } as Address } : {}),
    ...(r.riders ? { rider: { name: r.riders.name, rating: Number(r.riders.rating), vehicle: r.riders.vehicle ?? '', phone: r.riders.phone ?? '' } } : {}),
  };
}

/** Thrown when the person closes Razorpay checkout without paying. */
export class PaymentCancelled extends Error {
  constructor() { super('Payment cancelled'); this.name = 'PaymentCancelled'; }
}

const OFFLINE_PLACES = 'Address search needs a connection to FreshKart. Fill the details in by hand.';
const LOOKUP_FAILED = 'We couldn’t find this spot. Move the pin a little or fill the details in by hand.';

// OpenStreetMap reverse geocoding (Nominatim). Its usage policy allows at most 1 request a second and asks for an app
// User-Agent, so lookups are spaced out and cached per ~10 m (4 decimals); a pin dropped back on a spot is instant.
// shortcut: the public Nominatim server is for light use; at real order volume, self-host Nominatim or use a paid OSM geocoder.
const OSM_REVERSE = 'https://nominatim.openstreetmap.org/reverse';
const OSM_GAP_MS = 1000;
const osmCache = new Map<string, PlaceAddress>();
let osmLast = 0;
async function osmReverse(lat: number, lng: number, signal?: AbortSignal): Promise<PlaceAddress> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = osmCache.get(key);
  if (hit) return hit;
  const wait = osmLast + OSM_GAP_MS - Date.now();
  if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
  if (signal?.aborted) throw new ApiError('Cancelled', 'network', 'ABORTED');
  osmLast = Date.now();
  let res: Response;
  try {
    res = await fetch(`${OSM_REVERSE}?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`, {
      signal, headers: { 'User-Agent': 'FreshKart-app/1.0', 'Accept-Language': 'en' },
    });
  } catch (e) {
    if (signal?.aborted) throw new ApiError('Cancelled', 'network', 'ABORTED');
    throw new ApiError(e instanceof Error ? e.message : OFFLINE_MESSAGE, 'network');
  }
  if (!res.ok) throw new ApiError(LOOKUP_FAILED, 'network');
  const place = fromOsm((await res.json()) as OsmPlace);
  if (!place.line1 && !place.city) throw new ApiError(LOOKUP_FAILED, 'validation');
  // Keep the spot the person chose, not the nearest address point Nominatim matched.
  const out = { ...place, lat, lng };
  osmCache.set(key, out);
  return out;
}

export const api = {
  catalog: {
    categories: async (): Promise<Category[]> => {
      if (!supabase) return mock(() => (config.empty ? [] : db.CATEGORIES), 200);
      const { data, error } = await supabase.from('categories').select('id,label,art,tint').order('sort');
      if (error) throw new ApiError(error.message, 'network');
      return data as Category[];
    },
    /** Hindi and Telugu names ("aloo") are searched as the catalogue's English word (see searchTerm). */
    products: (query: ProductQuery = {}): Promise<Product[]> => {
      const q = query.q ? { ...query, q: searchTerm(query.q) } : query;
      return supabase ? liveProducts(q) : mock(() => (config.empty ? [] : queryProducts(MOCK_PRODUCTS, q)), 350);
    },
    /** One product with its related shelf, reviews and rating histogram. `undefined` when it does not exist. */
    detail: async (id: string): Promise<ProductDetail | undefined> => {
      if (!supabase) {
        return mock(() => {
          const p = MOCK_PRODUCTS.find((x) => x.id === id);
          if (!p) return undefined;
          const related = MOCK_PRODUCTS.filter((x) => x.id !== p.id && x.category.some((c) => p.category.includes(c))).slice(0, 6);
          return { product: p, related, reviews: [], histogram: [...DETAILS.histogram] };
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
    /** Pack sizes: the active products in each of `groups` (live mode; the mock catalogue has none). */
    packs: async (groups: string[]): Promise<Product[]> => {
      if (!supabase || !groups.length) return [];
      const { data, error } = await supabase.from('products').select('id').in('variant_group', groups).eq('is_active', true);
      if (error) throw new ApiError(error.message, 'network');
      return cards(await rpc<ProductRow[]>('product_cards', { ids: (data ?? []).map((r) => r.id) }));
    },
    /** Search dropdown. Slim rows, not cached: the product screen loads the full record. */
    suggestions: async (typed: string): Promise<Product[]> => {
      const q = searchTerm(typed);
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
      let captchaToken: string | undefined;
      try { captchaToken = await requestCaptcha(); } catch (e) { throw new ApiError((e as Error).message); }
      const { error } = await supabase.auth.signInWithOtp({ phone: `+91${phone}`, options: { captchaToken } });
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
    signOut: async () => {
      // Stop pushes to this phone for the account that's leaving (while the session can still write its profile).
      const uid = (await supabase?.auth.getSession())?.data.session?.user.id;
      // A failure is logged, not fatal: useAuthSync also ends the device's push registration, and the next account to
      // save this phone's token takes it off this profile (push_token_single_owner).
      if (uid) {
        const { error } = await supabase!.from('profiles').update({ push_token: null }).eq('user_id', uid).then((r) => r, (e) => ({ error: e }));
        if (error) console.warn('push token not cleared at sign-out', error);
      }
      await supabase?.auth.signOut();
    },
    /** Profile shown in the app for a Supabase user (profiles row is created by the signup trigger). */
    profile: (user: User) => profileOf(user),
    /** Whether this account has seen onboarding (`profiles.onboarded`); null when signed out or in mock mode. */
    onboarded: async (): Promise<boolean | null> => {
      const uid = supabase && (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) return null;
      const { data } = await supabase!.from('profiles').select('onboarded').eq('user_id', uid).maybeSingle();
      return data?.onboarded ?? null;
    },
    /** Records that this account finished onboarding. No-op when signed out or in mock mode. */
    setOnboarded: async (): Promise<void> => {
      const uid = supabase && (await supabase.auth.getSession()).data.session?.user.id;
      if (uid) await supabase!.from('profiles').update({ onboarded: true }).eq('user_id', uid);
    },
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
      const gone = await syncCart(items);
      return { ...(await callFn<ServerQuote>('cart-quote', { coupon_code: couponCode })), gone };
    },
    /** Empties the person's server cart (the local cart became empty), so another device or a later quote never sees old lines. */
    clear: async (): Promise<void> => { await syncCart({}); },
  },
  coupons: {
    /** Offers shown under the coupon field. */
    list: async (): Promise<Coupon[]> => {
      if (!supabase) return mock(() => db.COUPONS, 150);
      const { data, error } = await supabase.from('coupons_public').select('code, title, detail, min_paise, type, value, cap_paise, starts_at, expires_at');
      if (error) throw new ApiError(error.message, 'network');
      const now = Date.now();
      // The view lists every active coupon; drop the ones not live yet or expired (validate-coupon would refuse them).
      return (data ?? [])
        .filter((c) => (!c.starts_at || Date.parse(c.starts_at) <= now) && (!c.expires_at || Date.parse(c.expires_at) > now))
        .map((c): Coupon => ({
          code: c.code, title: c.title, detail: c.detail, type: c.type as Coupon['type'], value: c.type === 'flat' ? c.value / 100 : c.value,
          cap: c.cap_paise != null ? c.cap_paise / 100 : undefined, min: c.min_paise / 100,
        }));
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
      const { data, error } = await supabase!.from('addresses').select(ADDRESS_COLS).order('created_at');
      if (error) throw new ApiError(error.message, 'network');
      return (data as AddressRow[]).map(toAddress);
    },
    add: async (a: Address): Promise<Address> => {
      const uid = (await supabase!.auth.getSession()).data.session?.user.id;
      if (!uid) throw new ApiError('Log in to continue.', 'validation', 'UNAUTHORIZED');
      const m = a.city.match(/^(.*?)\s*(\d{6})$/);
      const { data, error } = await supabase!.from('addresses')
        .insert({
          user_id: uid, tag: a.tag, name: a.name, line1: a.line1, line2: a.line2, city: m ? m[1] : a.city, pincode: m ? m[2] : '000000', phone: a.phone,
          lat: a.lat ?? null, lng: a.lng ?? null,
        })
        .select(ADDRESS_COLS).single();
      if (error) throw new ApiError(error.message, 'network');
      return toAddress(data as AddressRow);
    },
    /** Deletes a saved address (RLS: only the owner's rows). Orders keep their own copy, so past orders are unaffected. */
    remove: async (id: string): Promise<void> => {
      const { error } = await supabase!.from('addresses').delete().eq('id', id);
      if (error) throw new ApiError(error.message, 'network');
    },
    /** Saves an edited address (RLS: only the owner's rows). Orders already placed keep their own copy. */
    update: async (a: Address): Promise<Address> => {
      const m = a.city.match(/^(.*?)\s*(\d{6})$/);
      const { data, error } = await supabase!.from('addresses')
        .update({ tag: a.tag, name: a.name, line1: a.line1, line2: a.line2, city: m ? m[1] : a.city, pincode: m ? m[2] : '000000', phone: a.phone, lat: a.lat ?? null, lng: a.lng ?? null })
        .eq('id', a.id)
        .select(ADDRESS_COLS).single();
      if (error) throw new ApiError(error.message, 'network');
      return toAddress(data as AddressRow);
    },
  },
  /** Address search (Google Places behind the `places` function; the key stays on the server) and reverse lookups (OpenStreetMap). */
  places: {
    autocomplete: (input: string, session: string, near?: { lat: number; lng: number }): Promise<PlaceSuggestion[]> =>
      supabase
        ? callFn<{ predictions: PlaceSuggestion[] }>('places', { action: 'autocomplete', input, session, ...near }).then((r) => r.predictions)
        : mock(() => [], 300),
    details: (placeId: string, session: string): Promise<PlaceAddress> =>
      supabase ? callFn<PlaceAddress>('places', { action: 'details', place_id: placeId, session }) : Promise.reject(new ApiError(OFFLINE_PLACES, 'network')),
    /** "Use my location" and the map pin: OpenStreetMap (Nominatim), works in mock mode too. Pass `signal` to drop a lookup the pin has moved past. */
    reverse: (lat: number, lng: number, signal?: AbortSignal): Promise<PlaceAddress> => osmReverse(lat, lng, signal),
  },
  orders: {
    place: (payload: Pick<Order, 'items' | 'total' | 'slot' | 'payment' | 'addressId'>) =>
      mock((): Order => ({ id: 'FK-' + (20500 + Math.floor(Math.random() * 400)), placedAt: 'Just now', status: 0, ...payload }), 1100),
    /** Places the order on the server. A retry with the same `idempotencyKey` returns the same order. */
    placeLive: (o: { addressId: string; slotId: string; slotDate: string; payment: string; couponCode: string | null; useWallet: boolean; idempotencyKey: string; expectedTotalPaise: number }) =>
      callFn<PlacedOrder>(
        'place-order',
        // Only whether to use the wallet: the server decides how much (min of balance and total).
        // expected_total_paise: the total on the Pay button; the server refuses (PRICE_CHANGED) if prices moved since.
        { address_id: o.addressId, slot_id: o.slotId, slot_date: o.slotDate, payment_method: o.payment, coupon_code: o.couponCode, use_wallet: o.useWallet, expected_total_paise: o.expectedTotalPaise },
        { 'Idempotency-Key': o.idempotencyKey },
      ),
    verifyPayment: (orderId: string, p: { razorpay_payment_id: string; razorpay_signature: string }) =>
      callFn<{ payment_status: string; payment_method: string | null }>('verify-payment', { order_id: orderId, ...p }),
    /** The order's payment status and method as the server sees them (the Razorpay webhook sets 'paid' and the method used); null if unreadable. */
    paymentStatus: async (orderId: string): Promise<{ status: string; method: string } | null> => {
      const { data } = await supabase!.from('orders').select('payment_status, payment_method').eq('id', orderId).maybeSingle();
      return data ? { status: data.payment_status as string, method: data.payment_method as string } : null;
    },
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
        .select('id, public_id, status, placed_at, delivered_at, slot_label, slot_date, payment_method, total_paise, cancel_reason, address, riders(name, rating, vehicle, phone), order_items(product_id, qty, price_paise, name), status_history, is_preorder, payment_status, promised_by, wallet_paise, order_number::text, slot_id, coupon_code, subtotal_paise, discount_paise, delivery_paise, handling_paise, rain_paise, delivery_fee_waived_paise, mrp_total_paise')
        .order('placed_at', { ascending: false });
      if (error) throw new ApiError(error.message, 'network');
      // Rated orders, asked separately so the order list still loads on a database without the ratings migration.
      const rated = await supabase!.from('order_ratings').select('order_id, order_rating, rider_rating, comment');
      type R = { order_id: string; order_rating: number | null; rider_rating: number | null; comment: string | null };
      const byOrder = new Map(((rated.data ?? []) as R[]).map((r) => [r.order_id, r]));
      return (data as unknown as OrderRow[]).map((r) => toOrder({ ...r, order_ratings: byOrder.get(r.id) ?? null }));
    },
    /** Calls `onChange` whenever one of the person's orders changes (Realtime). Returns an unsubscribe. */
    watch: (onChange: () => void): (() => void) => {
      if (!supabase) return () => undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const ch = supabase.channel(topic('orders'))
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
    /** Rates a delivered order once: stars for the order, optionally the delivery partner, a comment and each item. */
    /**
     * Rates a delivered order: the parts given now (order stars, partner stars, review). The first
     * rating inserts the row; later ones only fill parts left empty (`exists` says a row is there). Stars already given are final.
     */
    rate: async (orderUuid: string | undefined, r: OrderRating, exists: boolean): Promise<void> => {
      if (!supabase || !orderUuid) return mock(() => undefined, 600);
      const uid = (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) throw new ApiError('Log in to continue.', 'validation', 'UNAUTHORIZED');
      const parts = {
        ...(r.order ? { order_rating: r.order } : {}), ...(r.rider ? { rider_rating: r.rider } : {}), ...(r.comment?.trim() ? { comment: r.comment.trim() } : {}),
      };
      if (Object.keys(parts).length) {
        const { error } = exists
          ? await supabase.from('order_ratings').update(parts).eq('order_id', orderUuid)
          : await supabase.from('order_ratings').insert({ order_id: orderUuid, user_id: uid, ...parts });
        if (error) throw ratingError(error, 'You can rate an order once it’s delivered.');
      }
    },
  },
  reviews: {
    /** Rates one product (one review per person, changeable). Only allowed once it has been delivered to them. */
    submit: async (productId: string, rating: number, author: string, body?: string): Promise<void> => {
      if (!supabase) return mock(() => undefined, 400);
      const uid = (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) throw new ApiError('Log in to rate this product.', 'validation', 'UNAUTHORIZED');
      const { error } = await supabase.from('reviews').upsert(
        { product_id: productId, user_id: uid, author_name: author || null, rating, ...(body?.trim() ? { body: body.trim() } : {}) },
        { onConflict: 'product_id,user_id' },
      );
      if (error) throw ratingError(error, 'You can rate this once it’s been delivered to you.');
    },
    /** The stars this person gave each of these products (product id to stars); empty in mock mode or signed out. */
    mine: async (productIds: string[]): Promise<Record<string, number>> => {
      if (!supabase || !productIds.length) return {};
      const uid = (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) return {};
      const { data, error } = await supabase.from('reviews').select('product_id, rating').eq('user_id', uid).in('product_id', productIds);
      if (error) throw new ApiError(error.message, 'network');
      return Object.fromEntries((data ?? []).map((r) => [r.product_id as string, r.rating as number]));
    },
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
  push: {
    /** Saves this phone's Expo push token on the signed-in person's profile; send-push reads it. */
    save: async (token: string): Promise<void> => {
      if (!supabase) return;
      const uid = (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) return;
      const { error } = await supabase.from('profiles').update({ push_token: token }).eq('user_id', uid);
      if (error) throw new ApiError(error.message, 'network');
    },
  },
  service: {
    /** Current service mode, instant-delivery window (null when off), store location and store hours, then live changes (Realtime). Returns an unsubscribe. */
    watch: (onStatus: (mode: 'normal' | 'rain' | 'closed', instant: { min: number; max: number } | null, store: LatLng | null, hours: StoreHours | null, message: string | null) => void): (() => void) => {
      if (!supabase) return () => undefined;
      type Row = {
        mode?: 'normal' | 'rain' | 'closed'; instant_enabled?: boolean; instant_min_minutes?: number; instant_max_minutes?: number;
        latitude?: number | null; longitude?: number | null; opens_at?: string; last_order_at?: string; message?: string | null;
      };
      let firstSlot = '';
      let last: Row | null = null;
      const emit = (r: Row | null) => {
        if (r) last = r;
        if (!r?.mode) return;
        onStatus(r.mode, r.instant_enabled && r.instant_min_minutes && r.instant_max_minutes ? { min: r.instant_min_minutes, max: r.instant_max_minutes } : null,
          r.latitude != null && r.longitude != null ? { lat: r.latitude, lng: r.longitude } : null,
          r.opens_at && r.last_order_at && firstSlot ? { opensAt: r.opens_at, lastOrderAt: r.last_order_at, firstSlot } : null,
          r.message?.trim() || null);
      };
      // `*` so a database without the instant-delivery migration still answers (instant then stays off).
      supabase.from('service_status').select('*').single().then(({ data }) => emit(data as Row | null));
      // The earliest slot, for "Tomorrow, 7 – 9 AM" after the last same-day order.
      supabase.from('delivery_slots').select('label').order('sort').limit(1).maybeSingle().then(({ data }) => {
        firstSlot = (data?.label as string | undefined) ?? '';
        if (last) emit(last);
      });
      const ch = supabase.channel(topic('service_status'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_status' }, (p) => emit(p.new as Row))
        .subscribe();
      return () => { supabase!.removeChannel(ch); };
    },
  },
  user: {
    /** Saves name and email (the phone is the sign-in identity and stays as it is). */
    update: async (patch: Partial<UserProfile>): Promise<Partial<UserProfile>> => {
      if (!supabase) return mock(() => patch, 600);
      const email = patch.email?.trim() ?? '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError('Enter a valid email address.', 'validation', 'BAD_EMAIL');
      const uid = (await supabase.auth.getSession()).data.session?.user.id;
      if (!uid) throw new ApiError('Log in to continue.', 'validation', 'UNAUTHORIZED');
      const row = { name: patch.name?.trim(), email: email || null };
      const { error } = await supabase.from('profiles').update(row).eq('user_id', uid);
      if (error) throw new ApiError(error.message, 'network');
      return { ...patch, email };
    },
  },
  wallet: {
    /** The signed-in customer's wallet balance in paise (the signup credit, for now). Mock: a sample balance. */
    balance: async (): Promise<number> => {
      if (!supabase) return mock(() => WALLET_SAMPLE_PAISE, 300);
      const { data, error } = await supabase.rpc('wallet_balance');
      if (error) throw new ApiError(error.message, 'network');
      return Number(data ?? 0); // bigint arrives as a JSON number
    },
  },
  support: {
    /** The person's support messages, newest last; `before` (ISO) pages back. Plus the status of their open conversation. */
    history: async (before?: string): Promise<{ messages: SupportMessage[]; status: SupportStatus | null; more: boolean }> => {
      if (!supabase) return mock(() => ({ messages: [], status: null, more: false }), 300);
      let q = supabase.from('support_messages').select(SUPPORT_MSG).order('created_at', { ascending: false }).limit(SUPPORT_PAGE);
      if (before) q = q.lt('created_at', before);
      const [msgs, thread] = await Promise.all([
        q, before ? null : supabase.from('support_threads').select('status').neq('status', 'closed').maybeSingle(),
      ]);
      if (msgs.error) throw new ApiError(msgs.error.message, 'network');
      const rows = (msgs.data ?? []) as SupportRow[];
      return { messages: rows.reverse().map(toSupportMessage), status: (thread?.data?.status as SupportStatus | undefined) ?? null, more: rows.length === SUPPORT_PAGE };
    },
    /** Saves a message on the server, which answers with the bot reply (none once a person has the conversation). */
    send: async (message: string, orderId?: string): Promise<{ messages: SupportMessage[]; status: SupportStatus }> => {
      if (!supabase) {
        return mock(() => ({ status: 'waiting' as const, messages: [
          { id: `m${Date.now()}`, from: 'me' as const, text: message, at: new Date().toISOString() },
          { id: `b${Date.now()}`, from: 'bot' as const, text: 'Thanks for your message. A FreshKart team member will reply here.', at: new Date().toISOString() },
        ] }), 600);
      }
      const r = await callFn<{ status: SupportStatus; messages: SupportRow[] }>('support-message', { message, ...(orderId ? { order_id: orderId } : {}) });
      return { status: r.status, messages: r.messages.map(toSupportMessage) };
    },
    /** New messages in the person's conversations (staff replies arrive here), live through Realtime. Returns an unsubscribe. */
    watch: (onMessage: (m: SupportMessage) => void): (() => void) => {
      if (!supabase) return () => undefined;
      const ch = supabase.channel(topic('support_messages'))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' }, (p) => onMessage(toSupportMessage(p.new as SupportRow)))
        .subscribe();
      return () => { supabase!.removeChannel(ch); };
    },
    faqs: async () => {
      if (!supabase) return route(() => http<typeof db.FAQS>('/support/faqs'), () => mock(() => (config.empty ? [] : db.FAQS), 300));
      const { data, error } = await supabase.from('faqs').select('id, topic, question, answer').order('sort');
      if (error) throw new ApiError(error.message, 'network');
      return (data ?? []).map((f) => ({ id: f.id as string, topic: f.topic as string, q: f.question as string, a: f.answer as string }));
    },
  },
  notifications: {
    /** The signed-in person's notifications, newest first (one page). Mock: the sample list. */
    /** Plus `unread`: every unread one on the server, not only those on this page. */
    list: async (): Promise<{ list: Notification[]; unread: number }> => {
      if (!supabase) return mock(() => ({ list: db.NOTIFICATIONS, unread: db.NOTIFICATIONS.filter((n) => !n.read).length }), 200);
      const [rows, unread] = await Promise.all([
        supabase.from('notifications').select(NOTIF_COLS).order('created_at', { ascending: false }).limit(NOTIF_PAGE),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
      ]);
      if (rows.error) throw new ApiError(rows.error.message, 'network');
      return { list: ((rows.data ?? []) as NotifRow[]).map(toNotification), unread: unread.count ?? 0 };
    },
    /** Marks one (or every unread) notification read on the server. RLS and a trigger let the owner change `read_at` only. */
    markRead: async (id: string | 'all'): Promise<void> => {
      if (!supabase) return;
      const q = supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
      const { error } = await (id === 'all' ? q : q.eq('id', id));
      if (error) throw new ApiError(error.message, 'network');
    },
    /** Calls `onChange` when a notification is added or changed (Realtime; RLS sends only the person's own). Returns an unsubscribe. */
    watch: (onChange: () => void): (() => void) => {
      if (!supabase) return () => undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const ch = supabase.channel(topic('notifications'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => { clearTimeout(timer); timer = setTimeout(onChange, 300); })
        .subscribe();
      return () => { clearTimeout(timer); supabase!.removeChannel(ch); };
    },
  },
  pricing: { delivery: DELIVERY },
};

// RLS returns only the person's own rows, so the Realtime feed needs no filter.
const SUPPORT_MSG = 'id, sender, body, actions, created_at';
const SUPPORT_PAGE = 30;
interface SupportRow { id: string; sender: 'user' | 'bot' | 'agent'; body: string; actions: SupportMessage['actions'] | null; created_at: string }
const toSupportMessage = (r: SupportRow): SupportMessage => ({
  id: r.id, from: r.sender === 'user' ? 'me' : r.sender, text: r.body, at: r.created_at, ...(r.actions?.length ? { actions: r.actions } : {}),
});

const NOTIF_COLS = 'id, kind, title, body, read_at, created_at, data, deep_link';
const NOTIF_PAGE = 50;
interface NotifRow { id: string; kind: string; title: string; body: string; read_at: string | null; created_at: string; data: { public_id?: string } | null; deep_link: string | null }
/** "Just now", "12 min ago", "3 hr ago", "Yesterday", "4 days ago", then the date. */
function since(iso: string): string {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} hr ago`;
  const days = Math.floor(min / (24 * 60));
  return days === 1 ? 'Yesterday' : days < 7 ? `${days} days ago` : when(iso);
}
const toNotification = (r: NotifRow): Notification => ({
  id: r.id, kind: r.kind, title: r.title, body: r.body, time: since(r.created_at), read: r.read_at != null,
  order: r.data?.public_id ?? /\/tracking\/(FK-\d+)/.exec(r.deep_link ?? '')?.[1],
});
