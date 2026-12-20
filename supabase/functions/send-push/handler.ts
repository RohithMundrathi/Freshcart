import { z } from '../_shared/deps.ts';
import { handleRaw, parseJson } from '../_shared/http.ts';
import { requireInternalSecret } from '../_shared/internal.ts';

const hook = z.object({
  type: z.literal('INSERT'),
  table: z.literal('notifications'),
  record: z.object({
    id: z.string(), user_id: z.string(), kind: z.string(), title: z.string(), body: z.string(), deep_link: z.string().nullish(),
    data: z.record(z.unknown()).nullish(),
  }),
});

/** Which notif_prefs switch governs each notification kind. */
const PREF: Record<string, string> = { order: 'orders', delivery: 'orders', offer: 'offers', arrival: 'arrivals' };
const EXPO = 'https://exp.host/--/api/v2/push/send';

/**
 * Internal: called by the database when a notifications row is inserted (shared secret in `x-internal-secret`, no JWT).
 * Sends an Expo push to the person's token unless their notif_prefs mute that kind. Tokens Expo reports as not
 * registered (or that are not Expo tokens) are removed.
 */
export const handler = handleRaw(async (req, raw, deps) => {
  requireInternalSecret(req);

  const { record: n } = parseJson(raw, hook);
  const admin = deps.admin();
  const { data: profile } = await admin.from('profiles').select('push_token, notif_prefs').eq('user_id', n.user_id).maybeSingle();
  const token: string | null = profile?.push_token ?? null;
  if (!token) return { sent: false, skipped: 'no_token' };
  if (profile?.notif_prefs?.[PREF[n.kind] ?? 'orders'] === false) return { sent: false, skipped: 'muted' };

  const clear = () => admin.from('profiles').update({ push_token: null }).eq('user_id', n.user_id).eq('push_token', token);
  if (!/^Expo(nent)?PushToken\[.+\]$/.test(token)) {
    await clear();
    return { sent: false, skipped: 'invalid_token' };
  }

  const access = Deno.env.get('EXPO_ACCESS_TOKEN');
  const res = await deps.fetch(EXPO, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    body: JSON.stringify({ to: token, title: n.title, body: n.body, sound: 'default', data: { ...(n.data ?? {}), notification_id: n.id, kind: n.kind, deep_link: n.deep_link ?? null } }),
  });
  if (!res.ok) throw new Error(`expo push failed: ${res.status}`);
  const answer = (await res.json()) as { data?: { status?: string; details?: { error?: string } } | { status?: string; details?: { error?: string } }[] };
  const ticket = Array.isArray(answer.data) ? answer.data[0] : answer.data;
  if (ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
    await clear();
    return { sent: false, skipped: 'device_not_registered' };
  }
  return { sent: ticket?.status === 'ok' };
});
