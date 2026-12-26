import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler, suggestTag, toAddress } from './handler.ts';

const comp = (long_name: string, ...types: string[]) => ({ long_name, short_name: long_name, types });
const home = {
  formatted_address: 'Flat 402, Lotus Residency, Road No. 12, Banjara Hills, Hyderabad 500034', types: ['street_address'],
  geometry: { location: { lat: 17.41, lng: 78.44 } },
  address_components: [comp('402', 'subpremise'), comp('Lotus Residency', 'premise'), comp('Road No. 12', 'route'), comp('Banjara Hills', 'sublocality_level_1', 'sublocality'), comp('Hyderabad', 'locality'), comp('Telangana', 'administrative_area_level_1'), comp('500034', 'postal_code')],
};

Deno.test('toAddress maps Google components to the form fields', () => {
  assertEquals(toAddress(home), {
    line1: '402, Lotus Residency, Road No. 12', line2: 'Banjara Hills', city: 'Hyderabad', state: 'Telangana', pincode: '500034',
    lat: 17.41, lng: 78.44, formatted: home.formatted_address, tag: 'Home',
  });
});

Deno.test('suggestTag: offices are Work, homes and named residences are Home', () => {
  assertEquals(suggestTag(['establishment', 'point_of_interest'], 'WaveMaker Technologies'), 'Work');
  assertEquals(suggestTag(['establishment', 'point_of_interest'], 'Lotus Residency'), 'Home');
  assertEquals(suggestTag(['premise']), 'Home');
  assertEquals(suggestTag(['street_address', 'establishment']), 'Home');
  assertEquals(suggestTag([]), 'Home');
});

Deno.test('places needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('places rejects a short search and an unknown action', async () => {
  const deps = testDeps(fakeDb(baseTables()).db);
  assertEquals((await handler(post({ action: 'autocomplete', input: 'a' }), deps)).status, 400);
  assertEquals((await handler(post({ action: 'nope' }), deps)).status, 400);
});

Deno.test('places without a key says to enter the address by hand', async () => {
  Deno.env.delete('GOOGLE_MAPS_API_KEY');
  const res = await handler(post({ action: 'reverse', lat: 17.4, lng: 78.4 }), testDeps(fakeDb(baseTables()).db));
  assertEquals(res.status, 503);
  assertEquals((await res.json()).code, 'PLACES_UNAVAILABLE');
});

Deno.test('places autocomplete, details and reverse go through Google with the key', async () => {
  Deno.env.set('GOOGLE_MAPS_API_KEY', 'test-key');
  const urls: string[] = [];
  const fetchFn = ((u: string) => {
    urls.push(u);
    const body = u.includes('autocomplete')
      ? { status: 'OK', predictions: [{ place_id: 'p1', description: 'Lotus Residency, Hyderabad', structured_formatting: { main_text: 'Lotus Residency', secondary_text: 'Hyderabad' } }] }
      : u.includes('place/details') ? { status: 'OK', result: home } : { status: 'OK', results: [home] };
    return Promise.resolve(new Response(JSON.stringify(body)));
  }) as unknown as typeof fetch;
  const deps = { ...testDeps(fakeDb(baseTables()).db), fetch: fetchFn };

  const a = await (await handler(post({ action: 'autocomplete', input: 'lotus', session: 's1', lat: 17.4, lng: 78.4 }), deps)).json();
  assertEquals(a.predictions, [{ place_id: 'p1', primary: 'Lotus Residency', secondary: 'Hyderabad' }]);
  assertEquals(urls[0].includes('components=country%3Ain') && urls[0].includes('key=test-key') && urls[0].includes('sessiontoken=s1') && urls[0].includes('radius='), true);

  assertEquals((await (await handler(post({ action: 'details', place_id: 'place-1' }), deps)).json()).pincode, '500034');
  assertEquals((await (await handler(post({ action: 'reverse', lat: 17.41, lng: 78.44 }), deps)).json()).city, 'Hyderabad');
  Deno.env.delete('GOOGLE_MAPS_API_KEY');
});

Deno.test('places maps a Google error status to PLACES_UNAVAILABLE without leaking it', async () => {
  Deno.env.set('GOOGLE_MAPS_API_KEY', 'test-key');
  const fetchFn = (() => Promise.resolve(new Response(JSON.stringify({ status: 'REQUEST_DENIED', error_message: 'key restricted' })))) as unknown as typeof fetch;
  const res = await handler(post({ action: 'reverse', lat: 17.4, lng: 78.4 }), { ...testDeps(fakeDb(baseTables()).db), fetch: fetchFn });
  assertEquals(res.status, 502);
  assertEquals((await res.json()).message.includes('key restricted'), false);
  Deno.env.delete('GOOGLE_MAPS_API_KEY');
});

Deno.test('places stops a user who keeps calling it (429)', async () => {
  const deps = testDeps(fakeDb(baseTables(), { take_rate_token: () => false }).db);
  const res = await handler(post({ action: 'reverse', lat: 17.4, lng: 78.4 }), deps);
  assertEquals([res.status, (await res.json()).code], [429, 'RATE_LIMITED']);
});
