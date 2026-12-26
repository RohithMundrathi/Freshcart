# FreshKart Admin

Web admin for the FreshKart delivery app. Next.js 15 (App Router), TypeScript, Astryx design system, `@supabase/ssr`, TanStack
Query + Table, React Hook Form + Zod. Ships as a static site (`output: 'export'`) to Hostinger web hosting (Apache, no Node server). It talks to the same Supabase project as the mobile app
(`dnokmbhbrozqxizszxdc`); the backend (migrations, Edge Functions, RLS) lives in the mobile repo, not here.

## Rules

1. **Astryx only, styled through the theme.** All UI is Astryx components (`@astryxdesign/core/<Name>`, one import
   per entry) laid out with their props; follow the Astryx block at the end of this file. No Tailwind, no
   `className`, no `<div>`, no hard-coded colours or px. The look is the `freshkart` theme (`themes/freshkart/`,
   built with `npx astryx experimental theme editor`, wired by `src/astryx-themes.ts`, which is generated: never edit
   it). Change colours, fonts or corners in the theme, never with `:root` overrides. Charts use `var(--color-accent)`.
   Produce art and the logo are artwork (exempt): use `ProduceArt` from `src/ui/admin/ProduceArt.tsx`.
2. **Reuse the admin blocks.** `src/ui/admin/` holds the shared Astryx-based blocks: `Shell` (AppShell + SideNav),
   `PageHeader`, `DataTable` (TanStack + Astryx Table), `SidePanel` (Drawer), `KpiTile`, `StatusBadge`, `FilterBar`,
   `BarChart` (Recharts), `NotConnected`, `DisabledField`. Grid panels are `Card`s, not `Section`s (a Section bleeds
   into its parent's padding and overlaps its neighbours).
3. **Every write goes through an Edge Function or an RLS-checked RPC.** Never `insert`/`update`/`delete` a table from
   the browser, and never put the service role key in this app (only the anon key is public). Use
   `callFunction(name, body)` from `src/lib/functions.ts`. Today's write paths: `update-order-status`, `cancel-order`,
   `service-status`, `instant-delivery`, `update-product` (price, MRP, stock), `admin-products` (add, hide/restore, delete a never-ordered product), `update-signup-credit` (new-customer wallet credit), `update-fees` (delivery, free-delivery, handling and rain fees), `store-hours` (opening, last same-day order, closing), `refund-item` (refund an item of a delivered order to the original payment method or the wallet), `admin-coupons` (create, edit, pause/resume a coupon; no delete), `admin-support` (reply to, close or assign a customer support chat), `staff-enroll-confirm` (approve a new staff authenticator with the one-time setup code from `open_staff_enrollment`). Editing product details, photos, reorder levels, slots, approving customer refund requests, staff and customer credit have no write path yet:
   add the function in the mobile repo first. Until then the designed control stays visible but disabled (Astryx
   `isDisabled` with `tooltip`/`disabledMessage={NOT_CONNECTED}`) and a `NotConnectedNote` (`src/ui/admin/NotConnected.tsx`). Never fake a write and never
   show invented numbers; use an empty state or an en dash.
4. **Every page has loading, empty and error states and works at 1280px and on a phone (360px).** Use `Skeleton`,
   `EmptyState` (it offers a retry) and `DataTable`'s `loading`/`error`/`emptyTitle`. Check both widths and both themes.
5. **Staff only, by role, behind two-step sign-in.** The role is the `app_role` claim in the verified JWT
   (`super_admin | operations | inventory | support | finance`); `roleFromClaims` in `src/lib/rbac.ts` reads it, and
   `PERMISSIONS` there mirrors the Team & roles table. Nobody gets past `/login` below `aal2` (authenticator code).
   The static build has no server, so `StaffGate` (`src/ui/admin/StaffGate.tsx`, in the `(admin)` layout) checks the
   session in the browser and redirects, and `SectionView` checks `canOpen()` per section. That only decides which
   screen shows: the real guard is RLS and the Edge Functions, which check the staff member's token on every read and
   write, so every new table or function must check the role itself. Hide controls with `useCan(permission)`.
   Never add middleware, route handlers, server actions, `cookies()`/`headers()` or request-time `searchParams`: they
   don't exist in a static export (read query strings with `useSearchParams` inside `<Suspense>`). Customers and riders land on `/staff-only`. `?next=` goes through `safeNext` only.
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
- Forms: React Hook Form + Zod, with Astryx `TextInput` through `Controller` (prefer it to `NumberInput`, which only
  commits on blur/Enter; coerce numbers in the schema). Validation problems show next to the field (`status`);
  network or server failures show a toast (`useToast()` from `@/ui/admin/Providers`, Astryx toasts).
- Money is integer paise in the database. Show it with `inr()` from `src/lib/format.ts` (whole rupees, `₹1,240`).
- Copy: sentence case, buttons are verbs, errors say what to do next, no emoji.
- The app is wrapped once in the Astryx `<Theme>` by `ThemeRoot` (light/dark kept in the `fk-theme` cookie, read in the
  browser on load). `Shell` is the one `AppShell`; pages render inside it and never add their own `<main>`.

## Commands

- `npm run dev` dev server, `npm run build` static build into `out/`, `npm run typecheck`
- `npm run build:hostinger` builds and zips `out/` as `freshkart-admin-hostinger.zip` (upload and extract it into `public_html`)
- `npx astryx doctor --built out` after building; don't ship if it fails
- `npm run gen:types` regenerate Supabase types (needs `supabase login`)

## Environment

`.env.local` (copy `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. They are built into the
JavaScript at build time, so set them before building. Supabase Auth -> URL Configuration must list the site's
`https://<admin domain>/auth/callback/` as a redirect URL (magic-link sign-in). `public/.htaccess` (HTTPS, 404 page,
caching) is copied into the build.
Admins sign in with email and password; create one in the Supabase dashboard and set `app_metadata.role` to `admin`
(server-side only, never from the client).

<!-- ASTRYX:START -->
Astryx v0.7.16 · 174 components
CLI: run every command as `npx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx template <Block>` for parts it lacks; `astryx component <Name>` to read props before using one.
Changing an existing page? Keep it: skip step 2 and add blocks/components inside its sections.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then Tailwind utilities backed by tokens. No raw hex/px.
- THEMES: palettes and custom colors go through the theme, never :root overrides. To make or change a theme (colors, fonts, corners, spacing, a look from a picture), prefer the experimental theme editor over hand-written theme files: `astryx experimental theme editor new <name> --like neutral`, then `editor set <name> <thing> <value>` or `editor how "<what you want>"`; wire it with `astryx theme add <name>`; after each change look at it with `astryx experimental theme editor show <name> --png` and open the PNGs it writes (changes nothing in the app); a theme change is not done until you have looked at the pictures. In code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any style={{…}}, raw <div>/<span>, imported .css/@apply, or hardcoded/arbitrary value (bg-[#fff], p-[13px]) with the component or a token-backed utility.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
<!-- ASTRYX:END -->
