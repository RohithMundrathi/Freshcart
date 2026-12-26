/** One line in the address search results. */
export interface PlaceSuggestion { place_id: string; primary: string; secondary: string }

/** A place as the address form's fields. `tag` is Google's best guess (Home or Work); the person confirms it. */
export interface PlaceAddress {
  line1: string; line2: string; city: string; state: string; pincode: string;
  lat: number | null; lng: number | null; formatted: string; tag: 'Home' | 'Work';
}

/** The parts of a Nominatim (OpenStreetMap) reverse-geocode reply the address form uses. */
export interface OsmPlace {
  name?: string; display_name?: string; lat?: string; lon?: string; category?: string; type?: string;
  address?: Partial<Record<'house_number' | 'house_name' | 'building' | 'amenity' | 'road' | 'neighbourhood' | 'suburb' | 'quarter' | 'residential' | 'city_district' | 'city' | 'town' | 'village' | 'county' | 'state_district' | 'state' | 'postcode', string>>;
}

const join = (...xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x && !!x.trim()))].join(', ');

/** A Nominatim reply as the address form's fields. Offices and shops suggest Work; everything else Home. */
export function fromOsm(r: OsmPlace): PlaceAddress {
  const a = r.address ?? {};
  const street = join([a.house_number, a.road].filter(Boolean).join(' ') || undefined);
  const area = a.neighbourhood ?? a.suburb ?? a.quarter ?? a.residential;
  return {
    line1: join(a.house_name ?? a.building ?? a.amenity ?? (r.name && r.name !== a.road ? r.name : undefined), street) || area || '',
    line2: join(area !== undefined && street ? area : undefined, a.city_district !== area ? a.city_district : undefined),
    city: a.city ?? a.town ?? a.village ?? a.county ?? a.state_district ?? '',
    state: a.state ?? '',
    pincode: (a.postcode ?? '').replace(/\D/g, '').slice(0, 6),
    lat: r.lat ? Number(r.lat) : null, lng: r.lon ? Number(r.lon) : null,
    formatted: r.display_name ?? '',
    tag: r.category === 'office' || r.category === 'shop' || r.category === 'amenity' ? 'Work' : 'Home',
  };
}
