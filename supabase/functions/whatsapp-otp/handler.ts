import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handleRaw, json, parseJson } from '../_shared/http.ts';
import { sendAuthTemplate, verifyStandardWebhook } from '../_shared/whatsapp.ts';

const hookBody = z.object({
  user: z.object({ phone: z.string().min(8) }),
  sms: z.object({ otp: z.string().regex(/^\d{4,15}$/) }),
});

const env = (k: string, fallback = '') => Deno.env.get(k) || fallback;

/** Supabase Auth expects failures as { error: { http_code, message } }; the message is shown to the person signing in. */
const hookError = (status: number, message: string) => json({ error: { http_code: status, message } }, status);

/**
 * Supabase "Send SMS" auth hook: Auth makes the code and checks it later (so the app still calls signInWithOtp and
 * verifyOtp unchanged); this function only delivers it, as a WhatsApp authentication template. No JWT: the hook
 * signature (Standard Webhooks, secret SEND_SMS_HOOK_SECRET) is the authentication.
 */
export const handler = handleRaw(async (req, raw, deps) => {
  if (!(await verifyStandardWebhook(raw, req.headers, env('SEND_SMS_HOOK_SECRET'), deps.now()))) return hookError(401, 'Signature check failed.');
  const { user, sms } = parseJson(raw, hookBody);
  try {
    await sendAuthTemplate(deps.fetch, {
      token: env('WHATSAPP_ACCESS_TOKEN'),
      phoneNumberId: env('WHATSAPP_PHONE_NUMBER_ID'),
      template: env('WHATSAPP_TEMPLATE_NAME'),
      language: env('WHATSAPP_TEMPLATE_LANGUAGE', 'en_US'),
      version: env('WHATSAPP_GRAPH_VERSION', 'v27.0'),
    }, user.phone, sms.otp);
  } catch (e) {
    if (e instanceof HttpError) return hookError(e.status, e.message);
    throw e;
  }
  return {};
});
