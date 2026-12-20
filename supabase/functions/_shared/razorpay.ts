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

async function call<T>(fetchFn: typeof fetch, path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetchFn(`${API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`)}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new HttpError(502, 'PAYMENT_PROVIDER', 'We couldn’t reach the payment provider. Try again in a moment.');
  }
  if (!res.ok) {
    console.error('razorpay', path, res.status, await res.text().catch(() => ''));
    throw new HttpError(502, 'PAYMENT_PROVIDER', 'The payment provider couldn’t process that. Try again in a moment.');
  }
  return res.json() as Promise<T>;
}

export const razorpayKeyId = () => env('RAZORPAY_KEY_ID');

export const createRazorpayOrder = (fetchFn: typeof fetch, amountPaise: number, receipt: string, notes: Record<string, string> = {}) =>
  call<{ id: string }>(fetchFn, '/orders', { amount: amountPaise, currency: 'INR', receipt, notes });

export const refundPayment = (fetchFn: typeof fetch, paymentId: string, amountPaise: number, notes: Record<string, string> = {}) =>
  call<{ id: string }>(fetchFn, `/payments/${paymentId}/refund`, { amount: amountPaise, speed: 'normal', notes });
