# FreshKart Admin

Web admin for the FreshKart delivery app. Next.js 15 (App Router), TypeScript, Tailwind v4, `@supabase/ssr`, TanStack
Query + Table, React Hook Form + Zod. Deploys to Vercel. It talks to the same Supabase project as the mobile app
(`dnokmbhbrozqxizszxdc`); the backend (migrations, Edge Functions, RLS) lives in the mobile repo, not here.

## Rules

1. **Only token values.** No hard-coded colours, font sizes, radii, shadows, spacing or durations, and no Tailwind
   palette classes (`bg-green-500`, `p-[13px]`). Use the token utilities generated from `src/design/tokens.json`:
   `bg-surface text-ink border-border`, `p-s2 gap-s1-5`, `rounded-lg shadow-sm`, `text-title text-body-sm`,
   `min-h-touch-min h-control-h`. A missing value goes into `tokens.json`, then `npm run gen:tokens`. Never edit
   `src/styles/tokens.generated.css`. Charts use `var(--brand)`.
2. **Reuse FreshKart components.** Buttons, chips, tabs, switches, text fields, badges, dialogs, toasts, skeletons,
   empty states, the order timeline and the service banner come from `@/ui/fk` (copied unmodified from
   `design-system/components/src/components`). Do not edit `src/ui/fk/*.jsx`; re-copy it when the design system
   changes. Admin-only blocks live in `src/ui/admin/` (DataTable, KpiTile, BarChart, SidePanel, FilterBar, StatusBadge).
3. **Every write goes through an Edge Function or an RLS-checked RPC.** Never `insert`/`update`/`delete` a table from
   the browser, and never put the service role key in this app (only the anon key is public). Use
   `callFunction(name, body)` from `src/lib/functions.ts`. Today's write paths: `update-order-status`, `cancel-order`,
   `service-status`. Products, coupons, slots, fees, stock, refunds, staff and customer credit have no write path yet:
   add the function in the mobile repo first. Until then the designed control stays visible but disabled with
   `title={NOT_CONNECTED}` and a `NotConnectedNote` (`src/ui/admin/NotConnected.tsx`). Never fake a write and never
   show invented numbers; use an empty state or an en dash.
4. **Every page has loading, empty and error states and works at 1280px and on a phone (360px).** Use `Skeleton`,
   `EmptyState` (it offers a retry) and `DataTable`'s `loading`/`error`/`emptyTitle`. Check both widths and both themes.
5. **Staff only, by role, behind two-step sign-in.** The role is the `app_role` claim in the verified JWT
   (`super_admin | operations | inventory | support | finance`); `roleFromClaims` in `src/lib/rbac.ts` reads it, and
   `PERMISSIONS` there mirrors the Team & roles table. Nobody gets past `/login` below `aal2` (authenticator code).
   Enforce on the server every time: `src/middleware.ts`, `requireStaff()` in layouts and pages, and `canOpen()` per
   section. Hide controls with `useCan(permission)`, but hidden UI is never the guard: RLS and the Edge Functions
   must re-check. Customers and riders land on `/staff-only`. `?next=` goes through `safeNext` only.
   (Until the backend's access-token hook issues `app_role`, legacy `app_metadata.role = 'admin'` counts as
   `super_admin`; remove that fallback in `roleFromClaims` afterwards.)
6. **Types come from the database.** `npm run gen:types` writes `src/types/database.types.ts`; never edit it.
   Regenerate after every backend migration.

## Conventions

- Layout: `app/(auth)/login`, `app/(admin)/[section]`. `[section]` maps a key in `src/features/registry.ts` to a view in
  `app/(admin)/[section]/page.tsx`. A new section is: registry entry, `src/features/<section>/{queries,mutations,components}`,
  one line in `VIEWS`.
- Reads are TanStack Query hooks in `queries.ts` using the browser client (RLS decides what an admin sees). Writes are
  hooks in `mutations.ts` that call `callFunction` and invalidate the matching query keys.
- Forms: React Hook Form + Zod, with the fk `TextField` through `Controller`. Validation problems show next to the
  field; network or server failures show a toast (`useToast()` from `@/ui/admin/Providers`).
- Money is integer paise in the database. Show it with `inr()` from `src/lib/format.ts` (whole rupees, `₹1,240`).
- Copy: sentence case, buttons are verbs, errors say what to do next, no emoji. Badges are uppercase through the
  `text-overline` style, never typed in caps.
- The app is wrapped once in `<div className="fk-root" data-theme>` (`ThemeRoot`, theme kept in the `fk-theme` cookie).
  It is `h-dvh overflow-hidden` because fk overlays are absolutely positioned inside it; scroll inside `<main>`.
- Server Components may not import `src/ui/fk/*.jsx` directly: go through the `@/ui/fk` barrel (a client boundary).

## Commands

- `npm run dev` dev server, `npm run build` production build, `npm run typecheck`
- `npm run gen:tokens` regenerate the Tailwind theme and CSS variables from `src/design/tokens.json`
- `npm run gen:types` regenerate Supabase types (needs `supabase login`)

## Environment

`.env.local` (copy `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Set the same two in Vercel.
Admins sign in with email and password; create one in the Supabase dashboard and set `app_metadata.role` to `admin`
(server-side only, never from the client).
