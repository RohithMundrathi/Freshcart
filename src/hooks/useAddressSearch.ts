import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { LatLng } from '../models/geo';
import type { PlaceAddress, PlaceSuggestion } from '../models/places';

export type SearchStatus = 'idle' | 'loading' | 'ready' | 'error';

const DEBOUNCE_MS = 350;
const MIN_CHARS = 3;
const newSession = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/**
 * Address suggestions as the person types (debounced, Google session-billed: one token per search, renewed after a pick).
 * `near` biases results to where the person is. `pick` resolves a suggestion to address fields, or null on failure.
 */
export function useAddressSearch(near: LatLng | null) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const session = useRef(newSession());
  const nearRef = useRef(near); nearRef.current = near;

  useEffect(() => {
    const text = q.trim();
    if (text.length < MIN_CHARS) { setResults([]); setStatus('idle'); return; }
    let live = true;
    setStatus('loading');
    const t = setTimeout(() => {
      api.places.autocomplete(text, session.current, nearRef.current ?? undefined).then(
        (r) => { if (live) { setResults(r); setStatus('ready'); } },
        () => { if (live) { setResults([]); setStatus('error'); } },
      );
    }, DEBOUNCE_MS);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const pick = useCallback(async (s: PlaceSuggestion): Promise<PlaceAddress | null> => {
    try {
      const a = await api.places.details(s.place_id, session.current);
      session.current = newSession();
      setQ(''); setResults([]); setStatus('idle');
      return a;
    } catch { return null; }
  }, []);

  return { q, setQ, results, status, pick };
}
