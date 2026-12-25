// Razorpay: create orders, refund payments, verify signatures. Secrets come from the environment.
import { HttpError } from './errors.ts';

const API = 'https://api.razorpay.com/v1';
const env = (k: string) => Deno.env.get(k) ?? '';
const enc = new TextEncoder();

export async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compares without stopping at the first difference. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checkout signature: HMAC-SHA256 of `order_id|payment_id` with the key secret. */
export async function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): Promise<boolean> {
  const secret = env('RAZORPAY_KEY_SECRET');
  return !!secret && safeEqual(await hmacHex(secret, `${orderId}|${paymentId}`), signature);
}

/** Webhook signature: HMAC-SHA256 of the raw body with the webhook secret. */
export async function verifyWebhookSignature(rawBody: string, signature: string): Promise<boolean> {
  const secret = env('RAZORPAY_WEBHOOK_SECRET');
  return !!secret && safeEqual(await hmacHex(secret, rawBody), signature);
}

/** A Razorpay failure. `retryable`: rate limited (429), a 5xx or no answer; anything else (a 4xx) won't succeed on retry. */
export class ProviderError extends HttpError {
  /** `detail`: Razorpay's own error description, for staff (never shown to customers). */
  constructor(message: string, readonly retryable: boolean, readonly rateLimited = false, readonly detail?: string) {
    super(502, 'PAYMENT_PROVIDER', message);
  }
}

async function call<T>(fetchFn: typeof fetch, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetchFn(`${API}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`)}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ProviderError('We couldn’t reach the payment provider. Try again in a moment.', true);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error('razorpay', path, res.status, text);
    let detail: string | undefined;
    try { detail = JSON.parse(text)?.error?.description; } catch { /* not JSON */ }
    throw new ProviderError('The payment provider couldn’t process that. Try again in a moment.', res.status === 429 || res.status >= 500, res.status === 429, detail);
  }
  return res.json() as Promise<T>;
}

export const razorpayKeyId = () => env('RAZORPAY_KEY_ID');

export const createRazorpayOrder = (fetchFn: typeof fetch, amountPaise: number, receipt: string, notes: Record<string, string> = {}) =>
  call<{ id: string }>(fetchFn, '/orders', { amount: amountPaise, currency: 'INR', receipt, notes });

export type RazorpayPayment = { id: string; status: string; amount: number; method?: string };

/** Every payment attempt on a Razorpay order (any status). */
export const orderPayments = async (fetchFn: typeof fetch, rzpOrderId: string) =>
  (await call<{ items?: RazorpayPayment[] }>(fetchFn, `/orders/${rzpOrderId}/payments`)).items ?? [];

/** One payment, for the instrument the customer actually used (they can switch method inside Razorpay). */
export const getPayment = (fetchFn: typeof fetch, paymentId: string) => call<{ method?: string }>(fetchFn, `/payments/${paymentId}`);

/** How orders.payment_method stores a Razorpay method: its 'wallet' (Paytm etc.) is 'mobile_wallet', since 'wallet' means the FreshKart wallet paid it all. */
export const storedMethod = (method: string) => (method === 'wallet' ? 'mobile_wallet' : method);

export type RazorpayRefund ={ id: string; amount: number; status: string; receipt?: string | null; notes?: unknown };

/** Refunds already made on a payment (any status). */
export const listRefunds = async (fetchFn: typeof fetch, paymentId: string) =>
  (await call<{ items?: RazorpayRefund[] }>(fetchFn, `/payments/${paymentId}/refunds`)).items ?? [];

/** Waits between refund attempts; tests set them to 0. */
export const RETRY_MS = [500, 1500];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Starts a refund and returns Razorpay's refund (its id is what refund.processed carries). Retries twice on 429, 5xx or
 * no answer, never on a 4xx. After a 5xx or no answer the first try may have gone through, so with a `receipt` (ours,
 * unique per refund) it looks for that refund before trying again instead of refunding twice.
 */
export async function refundPayment(fetchFn: typeof fetch, paymentId: string, amountPaise: number, notes: Record<string, string> = {}, receipt?: string): Promise<RazorpayRefund> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call<RazorpayRefund>(fetchFn, `/payments/${paymentId}/refund`, { amount: amountPaise, speed: 'normal', notes, ...(receipt ? { receipt } : {}) });
    } catch (e) {
      if (!(e instanceof ProviderError) || !e.retryable || attempt >= RETRY_MS.length) throw e;
      await sleep(RETRY_MS[attempt]);
      if (receipt && !e.rateLimited) {
        const done = (await listRefunds(fetchFn, paymentId).catch(() => [])).find((r) => r.receipt === receipt);
        if (done) return done;
      }
    }
  }
}
