import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, fakeFetch, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

Deno.env.set('INTERNAL_WEBHOOK_SECRET', 'internal-secret');
const call = () => new Request('http://x', { method: 'POST', headers: { 'x-internal-secret': 'internal-secret' }, body: '{}' });
const status = (o = {}) => ({ id: true, mode: 'normal', rain_area: 'Banjara Hills', rain_delay: '15–20 min', latitude: 17.41, longitude: 78.45, auto_rain: false, ...o });
const weather = (mm: number) => fakeFetch({ current: { precipitation: mm } });
const rpcs = { notify_rain: () => 3, clear_rain_notifications: () => 3 };
const withAuto = async (on: boolean, run: () => Promise<void>) => {
  if (on) Deno.env.set('WEATHER_AUTO', 'true'); else Deno.env.delete('WEATHER_AUTO');
  try { await run(); } finally { Deno.env.delete('WEATHER_AUTO'); }
};
const act = async (t: Record<string, unknown[]>, mm: number) => {
  const { fetch, requests } = weather(mm);
  const f = fakeDb(t as never, rpcs);
  const out = await (await handler(call(), testDeps(f.db, { fetch }))).json();
  return { out, requests, ...f };
};

Deno.test('weather-check rejects calls without the shared secret', async () => {
  const res = await handler(new Request('http://x', { method: 'POST', body: '{}' }), testDeps(fakeDb({ service_status: [status()] }).db));
  assertEquals(res.status, 401);
});

Deno.test('weather-check does nothing until a service area location is set', async () => {
  const r = await act({ service_status: [status({ latitude: null })] }, 5);
  assertEquals(r.out.action, 'disabled');
  assertEquals(r.requests.length, 0);
});

Deno.test('weather-check asks Open-Meteo for the service area', async () => {
  const r = await act({ service_status: [status()], rain_suggestions: [] }, 0);
  assertEquals(r.requests[0].url, 'https://api.open-meteo.com/v1/forecast?latitude=17.41&longitude=78.45&current=precipitation');
  assertEquals(r.out.action, 'none');
});

Deno.test('rain while normal writes a pending suggestion and leaves the mode alone', async () => {
  await withAuto(false, async () => {
    const t = { service_status: [status()], rain_suggestions: [] };
    const r = await act(t, 4.2);
    assertEquals(r.out.action, 'suggested');
    assertEquals((t.rain_suggestions[0] as { status: string; precipitation_mm: number }).status, 'pending');
    assertEquals(t.service_status[0].mode, 'normal');
    assertEquals(r.rpcCalls.length, 0);
  });
});

Deno.test('a second rainy check does not add another suggestion', async () => {
  const t = { service_status: [status()], rain_suggestions: [{ id: 'x', status: 'pending' }] };
  const r = await act(t, 4.2);
  assertEquals([r.out.action, t.rain_suggestions.length], ['pending_exists', 1]);
});

Deno.test('light rain under the threshold is ignored', async () => {
  const t = { service_status: [status()], rain_suggestions: [] };
  assertEquals((await act(t, 0.4)).out.action, 'none');
  assertEquals(t.rain_suggestions.length, 0);
});

Deno.test('WEATHER_AUTO=true switches rain mode on and records it', async () => {
  await withAuto(true, async () => {
    const t = { service_status: [status()], rain_suggestions: [], app_settings: [{ rain_fee_paise: 2000 }] };
    const r = await act(t, 6);
    assertEquals(r.out.action, 'auto_enabled');
    assertEquals([t.service_status[0].mode, t.service_status[0].auto_rain], ['rain', true]);
    assertEquals(r.rpcCalls[0].name, 'notify_rain');
    assertEquals((t.rain_suggestions[0] as { status: string }).status, 'auto');
  });
});

Deno.test('when the rain stops, pending suggestions expire', async () => {
  const t = { service_status: [status()], rain_suggestions: [{ id: 'x', status: 'pending' }] };
  await act(t, 0);
  assertEquals((t.rain_suggestions[0] as { status: string }).status, 'expired');
});

Deno.test('auto rain mode is switched off when the rain stops, but an admin-set rain mode is not', async () => {
  await withAuto(true, async () => {
    const auto = { service_status: [status({ mode: 'rain', auto_rain: true })], rain_suggestions: [] };
    assertEquals((await act(auto, 0)).out.action, 'auto_cleared');
    assertEquals(auto.service_status[0].mode, 'normal');

    const manual = { service_status: [status({ mode: 'rain', auto_rain: false })], rain_suggestions: [] };
    assertEquals((await act(manual, 0)).out.action, 'none');
    assertEquals(manual.service_status[0].mode, 'rain');
  });
});

Deno.test('weather-check reports an unreachable weather service as 502', async () => {
  const { fetch } = fakeFetch({}, 500);
  const res = await handler(call(), testDeps(fakeDb({ service_status: [status()] }, rpcs).db, { fetch }));
  assertEquals([res.status, (await res.json()).code], [502, 'WEATHER_UNAVAILABLE']);
});
