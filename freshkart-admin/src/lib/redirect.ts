/** `?next=` may only be a path on this site: no other origin, no protocol-relative `//host`, no backslash tricks. */
export const safeNext = (next: string | null | undefined, fallback = '/dashboard') =>
  next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') && !next.startsWith('/login') && !next.startsWith('/staff-only') ? next : fallback;
