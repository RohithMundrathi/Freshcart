import { z, type ZodTypeAny } from './deps.ts';
import { verifyJwt, type AuthedUser, type Role } from './auth.ts';
import { HttpError } from './errors.ts';
import { adminClient, userClient, type Db } from './supabase.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

/** Everything a handler touches outside its own code. Tests replace these. */
export interface Deps {
  verifyJwt: (req: Request) => Promise<AuthedUser>;
  admin: () => Db;
  userDb: (token: string) => Db;
  fetch: typeof fetch;
  now: () => Date;
}
export const defaultDeps: Deps = { verifyJwt, admin: adminClient, userDb: userClient, fetch: (...a) => fetch(...a), now: () => new Date() };

export type Handler = (req: Request, deps?: Partial<Deps>) => Promise<Response>;

export interface Ctx<S extends ZodTypeAny> {
  req: Request;
  body: z.infer<S>;
  user: AuthedUser;
  /** Service role: filter every query by `user.id` yourself. */
  admin: Db;
  /** Acts as the caller, so RLS applies. */
  db: Db;
  deps: Deps;
}

const fail = (status: number, code: string, message: string) => json({ code, message }, status);

function toResponse(e: unknown): Response {
  if (e instanceof HttpError) return fail(e.status, e.code, e.message);
  console.error(e);
  return fail(500, 'INTERNAL', 'Something went wrong on our side. Try again in a moment.');
}

function validate<S extends ZodTypeAny>(raw: unknown, schema: S): z.infer<S> {
  const r = schema.safeParse(raw ?? {});
  if (!r.success) throw new HttpError(400, 'VALIDATION', r.error.issues[0]?.message ?? 'Check the details and try again.');
  return r.data;
}

/**
 * A POST function behind a verified JWT. Order: CORS preflight, method, JWT, role, zod body, `run`.
 * `run` returns data (sent as 200 JSON) or a Response. Errors become `{ code, message }`.
 */
export function handle<S extends ZodTypeAny>(opts: {
  schema: S;
  /** Roles allowed to call it; default is any signed-in person. */
  roles?: Role[];
  /** Staff roles (app_role) allowed when the caller is an admin; see `STAFF`. Riders and customers are not affected. */
  staff?: readonly string[];
  run: (ctx: Ctx<S>) => Promise<unknown>;
}): Handler {
  return async (req, overrides) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    const deps = { ...defaultDeps, ...overrides };
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Use POST for this request.');
      const user = await deps.verifyJwt(req);
      if (opts.roles && !opts.roles.includes(user.role)) throw new HttpError(403, 'FORBIDDEN', 'You don’t have access to do that.');
      if (opts.staff && user.role === 'admin' && !opts.staff.includes(user.staffRole ?? 'super_admin')) throw new HttpError(403, 'FORBIDDEN', 'Your role can’t do that.');
      const body = validate(await req.json().catch(() => ({})), opts.schema);
      const out = await opts.run({ req, body, user, admin: deps.admin(), db: deps.userDb(user.token), deps });
      return out instanceof Response ? out : json(out);
    } catch (e) {
      return toResponse(e);
    }
  };
}

/** A POST function that authenticates itself (webhooks, internal calls): `run` gets the raw body text. */
export function handleRaw(run: (req: Request, raw: string, deps: Deps) => Promise<unknown>): Handler {
  return async (req, overrides) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    const deps = { ...defaultDeps, ...overrides };
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Use POST for this request.');
      const out = await run(req, await req.text(), deps);
      return out instanceof Response ? out : json(out);
    } catch (e) {
      return toResponse(e);
    }
  };
}

/** Parses `raw` as JSON and validates it; for `handleRaw` functions. */
export function parseJson<S extends ZodTypeAny>(raw: string, schema: S): z.infer<S> {
  let v: unknown;
  try { v = JSON.parse(raw); } catch { throw new HttpError(400, 'VALIDATION', 'Send a JSON body.'); }
  return validate(v, schema);
}
