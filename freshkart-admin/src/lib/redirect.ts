/**
 * `?next=` may only be a path on this site: no other origin, no `//host`, no backslash, and no tab, CR, LF or other control
 * character (the URL parser strips tab and newline, so `/<TAB>/evil.example` would become `//evil.example`).
 */
export function safeNext(next: string | null | undefined, fallback = '/dashboard') {
  if (!next || !next.startsWith('/') || next.startsWith('//') || /[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  try { if (new URL(next, 'http://x').origin !== 'http://x') return fallback; } catch { return fallback; }
  return next.startsWith('/login') || next.startsWith('/staff-only') ? fallback : next;
}
