// Test helpers: an in-memory stand-in for the Supabase client and request builders. Not used at runtime.
import type { Db } from './supabase.ts';
import type { AuthedUser, Role } from './auth.ts';
import type { Deps } from './http.ts';

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
export interface Call { op: string; table: string; payload?: unknown; filters: [string, unknown][] }

/**
 * Tiny query-builder fake. `tables` are the rows each `from()` sees; filters (eq, neq, in, is, gte, lte) narrow them,
 * everything else (select columns, order, limit) is ignored. Writes are recorded in `calls` and applied in memory.
 * `rpcs` answer `rpc(name, args)`.
 */
export function fakeDb(
  tables: Record<string, Row[]> = {},
  rpcsIn: Record<string, (args: Row) => unknown> = {},
  storage: { signedUrl?: string; uploads?: string[] } = {},
) {
  const rpcs = { take_rate_token: () => true, ...rpcsIn }; // rate limits never trip unless a test says so
  const calls: Call[] = [];
  const rpcCalls: { name: string; args: Row }[] = [];

  function from(table: string) {
    const filters: [string, unknown][] = [];
    let op = 'select';
    let payload: unknown;
    let count = false;
    let head = false;
    const rows = () => (tables[table] ??= []);
    const match = (r: Row) => filters.every(([k, v]) => (k.startsWith('in:') ? (v as unknown[]).includes(r[k.slice(3)]) : k.startsWith('neq:') ? r[k.slice(4)] !== v : k.startsWith('gte:') ? r[k.slice(4)] >= (v as never) : k.startsWith('lte:') ? r[k.slice(4)] <= (v as never) : v === null ? r[k] == null : r[k] === v));
    const run = () => {
      calls.push({ op, table, payload, filters: [...filters] });
      const hit = rows().filter(match);
      if (op === 'update') { hit.forEach((r) => Object.assign(r, payload)); return { data: hit, error: null, count: hit.length }; }
      if (op === 'delete') { tables[table] = rows().filter((r) => !match(r)); return { data: hit, error: null, count: hit.length }; }
      if (op === 'insert' || op === 'upsert') {
        const added = ((Array.isArray(payload) ? payload : [payload]) as Row[]).map((r) => ({ id: crypto.randomUUID(), ...r }));
        added.forEach((r) => rows().push(r));
        return { data: added.map((r) => ({ ...r })), error: null, count: added.length };
      }
      // Copies, like a real response: a later update must not change rows already read.
      return { data: head ? null : hit.map((r) => ({ ...r })), error: null, count: count ? hit.length : null };
    };
    // deno-lint-ignore no-explicit-any
    const q: any = {
      select: (_c?: string, o?: { count?: string; head?: boolean }) => { count = !!o?.count; head = !!o?.head; return q; },
      insert: (p: unknown) => { op = 'insert'; payload = p; return q; },
      upsert: (p: unknown) => { op = 'upsert'; payload = p; return q; },
      update: (p: unknown) => { op = 'update'; payload = p; return q; },
      delete: () => { op = 'delete'; return q; },
      eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
      is: (k: string, v: unknown) => { filters.push([k, v]); return q; },
      neq: (k: string, v: unknown) => { filters.push([`neq:${k}`, v]); return q; },
      gte: (k: string, v: unknown) => { filters.push([`gte:${k}`, v]); return q; },
      lte: (k: string, v: unknown) => { filters.push([`lte:${k}`, v]); return q; },
      in: (k: string, v: unknown[]) => { filters.push([`in:${k}`, v]); return q; },
      order: () => q,
      limit: () => q,
      single: () => { const r = run(); const d = (r.data as Row[] | null)?.[0] ?? null; return Promise.resolve({ ...r, data: d, error: d ? null : { message: 'no rows' } }); },
      maybeSingle: () => { const r = run(); return Promise.resolve({ ...r, data: (r.data as Row[] | null)?.[0] ?? null }); },
      // deno-lint-ignore no-explicit-any
      then: (ok: (v: any) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
    };
    return q;
  }

  const db = {
    from,
    rpc: (name: string, args: Row = {}) => {
      rpcCalls.push({ name, args });
      const fn = rpcs[name];
      if (!fn) return Promise.resolve({ data: null, error: { message: `unexpected rpc ${name}` } });
      try { return Promise.resolve({ data: fn(args), error: null }); } catch (e) { return Promise.resolve({ data: null, error: { message: (e as Error).message } }); }
    },
    storage: {
      from: (_bucket: string) => ({
        createSignedUrl: (path: string) => Promise.resolve(storage.signedUrl ? { data: { signedUrl: `${storage.signedUrl}/${path}` }, error: null } : { data: null, error: { message: 'Object not found' } }),
        upload: (path: string) => { storage.uploads?.push(path); return Promise.resolve({ data: { path }, error: null }); },
      }),
    },
  };
  return { db: db as unknown as Db, tables, calls, rpcCalls };
}

export const USER_ID = '11111111-1111-4111-8111-111111111111';
export const ORDER_ID = '22222222-2222-4222-8222-222222222222';

/** Deps for a handler test: a fixed caller (or `null` for a failed JWT) and the given database. */
export function testDeps(db: Db, opts: { role?: Role; staffRole?: string; fetch?: typeof fetch; now?: Date; userId?: string } = {}): Partial<Deps> {
  const user: AuthedUser = { id: opts.userId ?? USER_ID, role: opts.role ?? 'user', token: 'test-token', ...(opts.role === 'admin' ? { staffRole: opts.staffRole ?? 'super_admin' } : {}) };
  return {
    verifyJwt: () => Promise.resolve(user),
    admin: () => db,
    userDb: () => db,
    fetch: opts.fetch ?? (() => Promise.reject(new Error('unexpected fetch'))),
    now: () => opts.now ?? new Date('2026-12-14T05:30:00Z'), // 11:00 IST, shop open
  };
}

export const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/fn', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-token', ...headers }, body: JSON.stringify(body) });

/** A fetch that records requests and answers with the given JSON. */
export function fakeFetch(answer: unknown = {}, status = 200) {
  const requests: { url: string; init?: RequestInit }[] = [];
  const fn = ((url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), init });
    return Promise.resolve(new Response(JSON.stringify(answer), { status }));
  }) as typeof fetch;
  return { fetch: fn, requests };
}

/** The standard rows most tests need. */
export const baseTables = (): Record<string, Row[]> => ({
  app_settings: [{ delivery_fee_paise: 2500, free_above_paise: 29900, handling_fee_paise: 500, rain_fee_paise: 2000 }],
  service_status: [{ mode: 'normal', opens_at: '06:00:00', closes_at: '23:00:00', last_order_at: '21:30:00', rain_area: 'Banjara Hills', rain_delay: '15–20 min', message: null }],
  delivery_slots: [
    { id: 's1', label: '7 – 9 AM', note: 'Early morning', cutoff_hour: 7, capacity: 2, sort: 0 },
    { id: 's3', label: '12 – 2 PM', note: 'Afternoon', cutoff_hour: 12, capacity: 2, sort: 2 },
    { id: 's5', label: '6 – 8 PM', note: 'Evening', cutoff_hour: 18, capacity: 2, sort: 4 },
  ],
});
