// Supabase Realtime Broadcast over HTTP, so a function can publish without holding a WebSocket.
export interface RealtimeConfig { url: string; serviceKey: string }

/**
 * Publishes one message to a PRIVATE topic (only clients allowed by the `realtime.messages` policies receive it).
 * Never throws: a missed live update is harmless because the next one (or the 30 s checkpoint) replaces it, and it must
 * not turn a good location post into an error for the rider.
 */
export async function broadcast(fetchFn: typeof fetch, cfg: RealtimeConfig, topic: string, event: string, payload: unknown): Promise<boolean> {
  if (!cfg.url || !cfg.serviceKey) return false;
  try {
    const res = await fetchFn(`${cfg.url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { apikey: cfg.serviceKey, Authorization: `Bearer ${cfg.serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic, event, payload, private: true }] }),
    });
    if (!res.ok) console.error('realtime broadcast failed', res.status);
    return res.ok;
  } catch {
    console.error('realtime broadcast unreachable');
    return false;
  }
}
