// Search query helpers: pure functions, no UI.
import { SEARCH_ALIASES } from '../data/searchAliases';

const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const LATIN = /^[a-z ]+$/;
const ENTRIES = Object.entries(SEARCH_ALIASES).flatMap(([en, names]) => names.map((n) => [norm(n), en] as const));

/**
 * The catalogue's English word for a Hindi or Telugu name ("aloo", "ఉల్లిపాయ"), so search works in any of the three; any
 * other query comes back unchanged. Matches whole names and, from 3 Latin letters (2 in Devanagari or Telugu script), the
 * start of one, so results show while the word is still being typed.
 */
export function searchTerm(q: string): string {
  const s = norm(q);
  if (!s) return q;
  const min = LATIN.test(s) ? 3 : 2;
  // An English word (or the start of one) is already what the catalogue uses: "egg" must not become "eggplant".
  if (Object.keys(SEARCH_ALIASES).some((en) => en.startsWith(s))) return q;
  const exact = ENTRIES.find(([n]) => n === s);
  if (exact) return exact[1];
  if (s.length < min) return q;
  const prefix = ENTRIES.find(([n]) => n.startsWith(s));
  return prefix ? prefix[1] : q;
}

// Self-check: local names map to the catalogue word; English and unknown words pass through.
if (__DEV__) {
  const cases: [string, string][] = [['aloo', 'potato'], ['Alugadda', 'potato'], ['బంగాళాదుంప', 'potato'], ['आलू', 'potato'], ['pyaz', 'onion'], ['tomato', 'tomato'], ['carrot', 'carrot'], ['bhin', 'okra'], ['egg', 'egg'], ['xyz', 'xyz']];
  for (const [q, want] of cases) if (searchTerm(q) !== want) console.warn(`searchTerm(${q}) = ${searchTerm(q)}, expected ${want}`);
}
