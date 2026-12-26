import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { rateLimit } from '../_shared/rate.ts';

const GOOGLE = 'https://maps.googleapis.com/maps/api';

type Comp = { long_name: string; short_name: string; types: string[] };
type GResult = {
  address_components?: Comp[]; formatted_address?: string; name?: string; types?: string[];
  geometry?: { location?: { lat: number; lng: number } };
};

const pick = (c: Comp[], ...types: string[]) => {
  for (const t of types) { const m = c.find((x) => x.types.includes(t)); if (m) return m.long_name; }
  return '';
};

// Names that say "someone lives here", even though Google files them as establishments.
const RESIDENTIAL = /\b(apartments?|residency|residences?|villas?|heights|towers?|enclave|society|colony|nilayam|gardens?|homes?|flats?)\b/i;

/** Suggests Home or Work from Google's place types. Only a hint: the person always confirms the tag. */
export function suggestTag(types: string[] = [], name = ''): 'Home' | 'Work' {
  const residential = types.some((t) => ['premise', 'subpremise', 'street_address', 'route', 'neighborhood'].includes(t));
  const business = types.some((t) => ['establishment', 'point_of_interest', 'corporate_office', 'office'].includes(t));
  return business && !residential && !RESIDENTIAL.test(name) ? 'Work' : 'Home';
}

/** One Google result as the fields the app's address form takes. */
export function toAddress(r: GResult) {
  const c = r.address_components ?? [];
  const tag = suggestTag(r.types, r.name);
  const line1 = [tag === 'Work' ? r.name : '', pick(c, 'subpremise'), pick(c, 'premise', 'street_number'), pick(c, 'route')].filter(Boolean).join(', ');
  return {
    line1,
    line2: pick(c, 'sublocality_level_1', 'sublocality', 'neighborhood'),
    city: pick(c, 'locality', 'administrative_area_level_3', 'administrative_area_level_2'),
    state: pick(c, 'administrative_area_level_1'),
    pincode: pick(c, 'postal_code'),
    lat: r.geometry?.location?.lat ?? null,
    lng: r.geometry?.location?.lng ?? null,
    formatted: r.formatted_address ?? '',
    tag,
  };
}

async function google<T extends { status: string; error_message?: string }>(fetchFn: typeof fetch, path: string, params: Record<string, string>): Promise<T> {
  const key = Deno.env.get('GOOGLE_MAPS_API_KEY');
  if (!key) throw new HttpError(503, 'PLACES_UNAVAILABLE', 'Address search isn’t set up yet. Enter the address by hand.');
  let res: Response;
  try { res = await fetchFn(`${GOOGLE}/${path}?${new URLSearchParams({ ...params, key })}`); }
  catch { throw new HttpError(502, 'PLACES_UNAVAILABLE', 'Address search couldn’t be reached. Try again or enter the address by hand.'); }
  const body = (await res.json().catch(() => null)) as T | null;
  if (!body || (body.status !== 'OK' && body.status !== 'ZERO_RESULTS')) {
    console.error('google maps', path, body?.status, body?.error_message);
    throw new HttpError(502, 'PLACES_UNAVAILABLE', 'Address search isn’t available right now. Enter the address by hand.');
  }
  return body;
}

/**
 * Address search for the app, so the Google key stays on the server. `autocomplete` (suggestions as you type, India only),
 * `details` (one suggestion as address fields) and `reverse` (a GPS point as address fields). Signed-in people only.
 */
export const handler = handle({
  schema: z.discriminatedUnion('action', [
    z.object({ action: z.literal('autocomplete'), input: z.string().trim().min(2).max(120), session: z.string().max(64).optional(), lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() }),
    z.object({ action: z.literal('details'), place_id: z.string().min(5).max(400), session: z.string().max(64).optional() }),
    z.object({ action: z.literal('reverse'), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  ]),
  run: async ({ admin, user, body, deps }) => {
    await rateLimit(admin, `places:${user.id}`, 60, 60); // billed per call: 60 a minute is far above typing speed
    if (body.action === 'autocomplete') {
      const near = body.lat != null && body.lng != null ? { location: `${body.lat},${body.lng}`, radius: '30000' } : {};
      const r = await google<{ status: string; predictions: { place_id: string; structured_formatting?: { main_text: string; secondary_text?: string }; description: string }[] }>(
        deps.fetch, 'place/autocomplete/json', { input: body.input, components: 'country:in', ...(body.session ? { sessiontoken: body.session } : {}), ...near });
      return { predictions: r.predictions.slice(0, 6).map((p) => ({ place_id: p.place_id, primary: p.structured_formatting?.main_text ?? p.description, secondary: p.structured_formatting?.secondary_text ?? '' })) };
    }
    if (body.action === 'details') {
      const r = await google<{ status: string; result?: GResult }>(deps.fetch, 'place/details/json',
        { place_id: body.place_id, fields: 'address_component,geometry,type,name,formatted_address', ...(body.session ? { sessiontoken: body.session } : {}) });
      if (!r.result) throw new HttpError(404, 'NOT_FOUND', 'We couldn’t find that place. Try another search.');
      return toAddress(r.result);
    }
    const r = await google<{ status: string; results: GResult[] }>(deps.fetch, 'geocode/json', { latlng: `${body.lat},${body.lng}` });
    if (!r.results[0]) throw new HttpError(404, 'NOT_FOUND', 'We couldn’t work out an address for this spot. Search for it instead.');
    return toAddress(r.results[0]);
  },
});
