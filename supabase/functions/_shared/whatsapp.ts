// WhatsApp Business Cloud API (Meta): send an authentication template, and verify Supabase's Send SMS hook signature.
// Pure functions: configuration is passed in, so tests need no environment.
import { HttpError } from './errors.ts';

const enc = new TextEncoder();
const b64decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64encode = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const TOLERANCE_S = 300;

/**
 * Supabase signs hook calls with the Standard Webhooks scheme: HMAC-SHA256 over `id.timestamp.body`, keyed with the
 * base64 part of the secret (`v1,whsec_<base64>`), sent as `webhook-signature: v1,<base64>` (several, space separated).
 * Fails closed when the secret is unset, the headers are missing, or the timestamp is more than 5 minutes off.
 */
export async function verifyStandardWebhook(raw: string, headers: Headers, secret: string, now: Date): Promise<boolean> {
  const id = headers.get('webhook-id'), ts = headers.get('webhook-timestamp'), sigs = headers.get('webhook-signature');
  if (!secret || !id || !ts || !sigs) return false;
  if (!/^\d+$/.test(ts) || Math.abs(now.getTime() / 1000 - Number(ts)) > TOLERANCE_S) return false;

  let keyBytes: Uint8Array;
  try { keyBytes = b64decode(secret.replace(/^v1,whsec_/, '').replace(/^whsec_/, '')); } catch { return false; }
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = b64encode(await crypto.subtle.sign('HMAC', key, enc.encode(`${id}.${ts}.${raw}`)));
  return sigs.split(' ').some((s) => s.startsWith('v1,') && safeEqual(s.slice(3), expected));
}

export interface WhatsAppConfig { token: string; phoneNumberId: string; template: string; language: string; version: string }

/**
 * Sends the approved authentication template. The code appears twice in the payload on purpose: once in the body and once
 * in the template's one-time-password button (Meta rejects the message otherwise). `to` is digits only, no `+`.
 */
export async function sendAuthTemplate(fetchFn: typeof fetch, cfg: WhatsAppConfig, phone: string, code: string): Promise<void> {
  if (!cfg.token || !cfg.phoneNumberId || !cfg.template) throw new HttpError(500, 'NOT_CONFIGURED', 'WhatsApp sending is not set up.');
  const res = await fetchFn(`https://graph.facebook.com/${cfg.version}/${cfg.phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: phone.replace(/\D/g, ''),
      type: 'template',
      template: {
        name: cfg.template,
        language: { code: cfg.language },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ],
      },
    }),
  }).catch(() => null);
  if (!res) throw new HttpError(502, 'WHATSAPP_UNREACHABLE', 'We could not reach WhatsApp. Try again in a moment.');
  if (!res.ok) {
    const e = await res.json().catch(() => null);
    // Never log the code or the number; Meta's error code and message are enough to debug a template or token problem.
    console.error('whatsapp send failed', res.status, e?.error?.code, e?.error?.message);
    throw new HttpError(502, 'WHATSAPP_REJECTED', e?.error?.code === 131026 ? 'That number is not on WhatsApp.' : 'We could not send the WhatsApp code. Try again.');
  }
}
