# FreshKart backend

Supabase (Postgres, Auth, Edge Functions). Local dev with the Supabase CLI (installed as a dev dependency, so use `npx supabase ...`).

```
supabase/
  config.jsonc          CLI + local stack config (phone OTP delivered on WhatsApp via the Send SMS hook)
  migrations/           timestamped SQL migrations: the only way the schema changes
  functions/
    _shared/            Supabase client, CORS, auth helpers, pricing (shared by every function)
    <function-name>/    one Edge Function per folder (Deno + TypeScript), index.ts
  .env.example          every secret key; copy to supabase/.env.local (git-ignored)
src/api/database.types.ts   generated types (never edit)
```

## Workflow

| Task | Command |
| --- | --- |
| Start local stack (needs Docker) | `npx supabase start` |
| New migration | `npx supabase migration new <name>` then write SQL |
| Apply locally from scratch | `npx supabase db reset` |
| Regenerate app types | `npm run gen:types` (`supabase gen types typescript --local`) |
| Serve functions | `npx supabase functions serve --env-file supabase/.env.local` |
| Deploy | `npx supabase db push`, `npx supabase functions deploy`, `npx supabase secrets set --env-file supabase/.env.local` |

Rules:

- Schema changes go in migrations only. Never edit the remote database by hand (no dashboard SQL editor or table editor).
- Re-run `npm run gen:types` after every migration and commit the result.
- Secrets live in `supabase/.env.local`. Add any new key to `supabase/.env.example` in the same change.
- Every table gets RLS enabled in the migration that creates it.

## Money

Integer paise everywhere (`bigint`/`integer` columns, `*_paise` names). The app shows whole rupees via `formatINR`; convert at the edge of the app only.

The server computes every price, fee and total. Clients send product ids, quantities, coupon code, slot and address ids, never amounts. Pricing logic lives once in `functions/_shared/pricing.ts` and covers: line totals from current prices, coupon (`pct` with cap, `flat`, `delivery`, minimum spend), delivery fee (free above threshold), handling fee, and the rain fee when service mode is `rain`. Mirror `DELIVERY` and `COUPONS` from `design-system/components/src/data/catalog.js`, but as database rows, not constants.

## Data model (see the migrations for the real schema)

Derived from `design-system/components/src/data/catalog.js` and the screens. Each is a future migration.

| Area | Needed for | Key fields |
| --- | --- | --- |
| `profiles` | Profile, greeting, member since | id (= auth.users.id), name, phone, email, created_at |
| `addresses` | AddressCard, checkout | user, tag (Home/Work), name, line1, line2, city, pincode, phone, default |
| `categories` | CategoryCard, Listing filter | id slug, label, art, tint, sort |
| `products` | ProductCard, Details, Listing, cart pack dropdown | slug, name, variant_group + pack_label (each pack size is its own row; same group = packs of one item), art, tint, unit, price_paise, mrp_paise, stock, organic, fresh, popularity, tags, origin, description, quality[] , rating and review count (maintained by trigger) |
| `product_categories` | product in many categories | product, category |
| `reviews` | Details reviews, tap-to-rate | product, user, rating 1-5, text, created_at (one per user per product) |
| `wishlist_items` | Wishlist | user, product |
| `cart_items` | Cart synced across devices | user, product, qty |
| `coupons` | CouponInput | code, title, detail, type (`pct` / `flat` / `delivery`), value, cap_paise, min_paise, active, validity, per-user use limit (WELCOME50 is first order only) |
| `delivery_slots` | DeliverySlotSelector | label, note, cutoff hour |
| `service_settings` | Service modes, store hours | single row: mode (`normal` / `rain` / `closed`), opens/closes, rain area, ETA, delay, fee_paise, delivery fee, free-above, handling fee |
| `orders` | Orders, Tracking | public id (`FK-20481`), user, status (placed, confirmed, packed, out_for_delivery, delivered, cancelled), address snapshot, slot and date, payment method, subtotal, discount, delivery, handling, rain fee, total (all paise), coupon, cancel reason, timestamps per step |
| `order_items` | Order detail, reorder | order, product, name/unit/price snapshot, qty |
| `payments` | Razorpay | order, method (upi, card, cod, ...), razorpay order and payment ids, status, amount_paise |
| `delivery_agents` | Tracking | name, rating, vehicle, phone, deliveries (assigned per order) |
| `notifications` | Notifications screen | user, kind (order, offer, arrival, delivery), title, body, read, created_at |
| `push_tokens` | Expo push | user, expo token, platform |
| `faqs` | Support | topic, question, answer |

Notes: order rows snapshot names, prices and address so later catalogue edits never change history. Order ids use a sequence formatted `FK-<n>`. Catalogue, slots, coupons, settings and FAQs are read-only to clients; users read and write only their own rows (RLS on `auth.uid()`). Order creation, coupon validation, payment and status changes go through Edge Functions with the service role, never direct table writes.

## Edge Functions

Functions in `supabase/functions/`, documented with curl examples in `supabase/functions/README.md`. Each verifies the JWT (except the two self-authenticating ones), validates with zod and answers `{ code, message }` errors. All pricing is in `_shared/pricing.ts`.

| Function | Who | What |
| --- | --- | --- |
| `cart-quote` | user | Cart + coupon + service mode to totals, savings, free-delivery gap, stock warnings |
| `validate-coupon` | user | Code, dates, minimum, max uses, per-user limit, first-order |
| `delivery-slots` | user | Next 5 days with availability (passed, full, shop closed) |
| `place-order` | user | Re-quote, then the `place_order` SQL function does the atomic part; `Idempotency-Key`; Razorpay order for online payment |
| `razorpay-webhook` | Razorpay (signature) | captured, failed, refund.processed / refund.failed (item refunds first, by refund id or `notes.item_refund_id`; only then the whole order, and only if it is `refund_pending`); idempotent |
| `verify-payment` | user | Checkout signature check, marks paid |
| `cancel-order` | owner | While placed or confirmed: stock, slot, coupon back; refund; notification |
| `update-order-status` | admin / rider | Next status, `status_history`, rider assignment |
| `rider-location` | rider | Latest position for the active order |
| `generate-invoice` | owner | PDF to the `invoices` bucket, 1-hour signed URL, cached in `orders.invoice_path` |
| `reorder` | owner | Orders items back into the cart, reports added and skipped |
| `support-message` | user | Saves the message to the customer's one open thread and a bot reply built from their real orders, refund status and wallet (keyword intents in `_shared/support.ts`); missing/damaged, "talk to a person" or unknown sets the thread `waiting` and the bot stays quiet after that; 20 messages a minute (429) |
| `admin-support` | admin | `reply` (staff message, takes the thread, `support` notification so the push fires), `close`, `assign` (to me) |
| `send-push` | database (shared secret) | Expo push for new notifications, honours `notif_prefs`, removes dead tokens |
| `service-status` | admin | normal / rain / closed; rain notifies the area, leaving rain clears it |
| `instant-delivery` | admin | Instant delivery on/off and its window in minutes (`service_status.instant_*`); `delivery-slots` then offers `instant` and `place-order` takes `slot_id: 'instant'` (migration `20261221120000_instant_delivery.sql`) |
| `update-fees` | admin | Delivery fee, free-delivery amount, handling fee and rain fee in `app_settings` (0 turns a fee off); pricing reads them on every quote |
| `store-hours` | admin | Opening, last same-day order and closing times on `service_status` (HH:MM, opens < last order ≤ closes, one day); slots and checkout read them on every request |
| `refund-item` | admin | Refunds one item line (or part of its qty) of a delivered, paid order: `refund_order_item_tx` (migration `20261222090000_item_refunds.sql`) locks the order, caps qty at what is left and the total at items-after-discount, and picks the destination: the original payment while the online part covers it (Razorpay refund, `pending` until the webhook), else the wallet (credited at once, `item_refund`). Rows in `order_item_refunds`; a Razorpay failure marks the row `failed` (502, nothing moved, retry) |
| `update-product` | admin | Price, MRP, units on hand, pack group / size (`variant_group`, `pack_label`; `null` clears) |
| `admin-products` | admin | `create` (slug id from the name, category link, optional `variant_group` + `pack_label`), `set_active` (hide / restore; hidden products leave every catalogue RPC and checkout refuses them), `delete` (only when no order items and no reviews, else `PRODUCT_IN_USE`; carts and wishlists cascade) |
| `admin-coupons` | admin | `upsert` (`is_new` true creates, refused with `COUPON_EXISTS` if the code exists; false edits, the code never changes) with the type rules pricing relies on: `pct` 1–90 % with optional `cap_paise` ₹1–₹1,000, `flat` ₹1–₹1,000 in paise, `delivery` value 0; only `pct` has a cap; min ₹0–₹10,000; max uses / per customer null or ≥ 1; ends after starts. `set_active` pauses / resumes. No delete (redemptions reference coupons) |
| `whatsapp-otp` | Auth (Send SMS hook) | Delivers the phone OTP as a WhatsApp authentication template; no JWT, the hook signature authenticates it |

Order of events: the order SQL lives in migration `20261213120500_orders_ops.sql` (`place_order`, `cancel_order_tx`, `mark_order_paid`, `mark_order_refunded`, `advance_order`, `notify_rain`, `clear_rain_notifications`), callable by the service role only. `place_order` locks product rows in id order, re-checks stock and price, books the slot, redeems the coupon, snapshots address and items, clears the cart and inserts the order in one transaction. Tests: `supabase/tests/database/orders_ops.test.sql` (SQL) and `deno test -A` in `supabase/functions` (128 tests, no database needed).

Known gaps: unpaid online orders keep their stock until the payment fails or the customer cancels (add an expiry job with pg_cron); the pending-payment window is not enforced; the push token is not registered by the app yet (it must write `profiles.push_token`); invoice GST treatment (fresh produce exempt, fees 18% inclusive) needs an accountant's confirmation.

## What each screen uses

| # | Screen | Tables / RPCs | Edge Functions | Realtime |
| --- | --- | --- | --- | --- |
| 1 | Splash | `service_status` (prefetch) | | |
| 2 | Onboarding | `profiles.onboarded` | | |
| 3 | Login | Auth, `profiles` | Supabase Auth only | |
| 4 | Home | `home_feed`, `search_suggestions`, `addresses` | `cart-quote` (floating cart) | `service_status`, `notifications` |
| 5 | Product Listing | `search_products`, `categories` | | |
| 6 | Product Details | `product_detail`, `reviews`, `wishlist_items` | | |
| 7 | Cart | `cart_items`, `coupons` | `cart-quote`, `validate-coupon` | `service_status` |
| 8 | Checkout | `addresses`, `delivery_slots` | `delivery-slots`, `cart-quote`, `place-order`, `verify-payment` | |
| 9 | Order Tracking | `orders`, `order_items`, `riders` | `cancel-order` | `orders`, `rider_locations` |
| 10 | My Orders | `orders`, `order_items` | `reorder`, `generate-invoice` | `orders` |
| 11 | Wishlist | `wishlist_items`, `products` | | |
| 12 | Profile | `profiles`, `addresses`, storage `avatars` | | |
| 13 | Notifications | `notifications` | `send-push` (server side) | `notifications` |
| 14 | Support | `support_threads`, `support_messages`, `faqs` | `support-message`, `admin-support` | `support_messages` |
| 15 | Rain Mode | `service_status`, `app_settings` | `service-status` (admin) | `service_status` |
| 16 | Shop Closed | `service_status`, `delivery_slots` | `delivery-slots` | `service_status` |

Backend status per row: every table, RPC, function and realtime table above exists. Reads of `coupons` go through `coupons_public` (the table itself is admin-only). Only the catalog screens (4 search/home, 5, 6) are wired in the app so far; the rest still use mocks (see "App wiring" notes above). `profiles.onboarded` is added by `20261213120700_profiles_onboarded.sql`.

## Live delivery tracking

Built so Realtime messages are spent only when a customer is looking (Pro plan: 5M messages included, then $2.50 per million; connections are not the constraint, 10,000 are allowed). Migration `20261213121000_live_tracking.sql`.

1. **Heartbeat.** The tracking screen calls `watch_order(order)` on open and every 30 s while visible; the server treats the order as watched for 45 s (`order_watch`, a table of its own so heartbeats never fire the `orders` publication).
2. **Rider post.** The rider's phone posts to `rider-location` (plain HTTP, no WebSocket: iOS and Android suspend sockets in the background). The function answers `{ watched, arrived, nextMs }`. Watched: `nextMs` is 4 s and each position is broadcast on the private topic `order:<order id>` (event `loc`, REST `POST /realtime/v1/api/broadcast`). Not watched: `nextMs` is 20 s and nothing is broadcast. The phone follows `nextMs` (clamped to 4 to 60 s), so the server can slow every rider down in one place. A parked rider sends one liveness post a minute.
3. **Checkpoint.** About every 30 s a post carries `checkpoint: true`: `update_rider_checkpoint` saves the position to `rider_locations` (one row per order; the first thing a customer sees, and the state after a reconnect; it refuses a second write inside 25 s) and runs the 50 m arrival check (`orders.dest_lat/dest_lng`, haversine `distance_m`, no PostGIS). Arrival inserts one `arrival` notification per order.
4. **Destination.** Addresses have no coordinates, so the customer's phone geocodes the address and calls `set_order_destination` once (first report wins, only while the order is open, owner only).
5. **Who may listen.** Topics are private. Policies on `realtime.messages` let a customer receive `order:<their order>` and admins receive any `order:*`; nobody can publish except the function (service role). Hardening: in the dashboard (Realtime Settings) turn off "Allow public access".

Client side: `useRiderLocation` (private channel + heartbeat, paused in the background), `LiveRouteMap` (3.5 s glide, heading arrow), `src/services/riderTracking.ts` (background task) with its pacing rules in `src/models/trackingPace.ts` (`node --experimental-strip-types scripts/pace-check.js`). Cost shape: messages follow the share of time customers watch, not the number of riders out; Edge Function invocations follow `nextMs`.

Not built (on purpose): switching transport by load. The 200-connection threshold is the Free plan's limit, not Pro's.

## Realtime and scheduled jobs

Migration `20261213120600_realtime_jobs.sql`, tests in `tests/database/jobs.test.sql`.

- **Realtime:** `orders`, `rider_locations`, `notifications`, `support_messages`, `support_threads`, `service_status` (and admin-only `rain_suggestions`) are in the `supabase_realtime` publication. RLS still decides who receives which row.
- **Order status to notification:** the `orders_status_notify` trigger inserts a notification on every status change (confirmed, packed, out for delivery, delivered, cancelled, and "Payment failed" for a failed payment). A trigger adds `deep_link` (`/tracking/<public id>`) to any notification about an order, and the existing `notifications_push` trigger calls `send-push`, which passes the deep link in the push data. `advance_order`, `mark_order_paid` and `cancel-order` no longer insert their own notifications.
- **pg_cron (UTC):**

| Job | Schedule | What |
| --- | --- | --- |
| `service-hours` | every 5 min | Closes the shop when it leaves `opens_at`-`closes_at` (Asia/Kolkata) and reopens it to normal at opening, only if the cron job closed it. It acts when hours are crossed, so an admin override is not undone, and rain set by an admin is never overwritten at opening. Hours that cross midnight are not supported. |
| `expire-unpaid-orders` | every 5 min | Cancels online orders still unpaid after 30 minutes (stock and slot come back; shows as "Payment failed"). Every 5 minutes rather than nightly, because a nightly run would hold stock until morning. |
| `prune-rider-locations` | 21:30 daily (03:00 IST) | Deletes locations older than 7 days |
| `refresh-popularity` | every 15 min | `popularity` = share of the last 30 days' orders containing the product, best seller = 100. Skipped while there are no orders, so the catalogue's starting values stay |
| `refund-sweep` | every 10 min | Calls the `refund-sweep` function: starts whole-order refunds stuck in `refund_pending` with no `orders.razorpay_refund_id` (cancelled 5+ min ago), reusing a refund Razorpay already has (migration `20261222093000_refund_retry.sql`) |
| `weather-check` | every 15 min | Calls the `weather-check` function (below); does nothing until the push settings and a service-area location exist |

- **Weather (optional):** `weather-check` (see `supabase/functions/README.md`) writes a pending `rain_suggestions` row when it rains; an admin confirms it through `service-status` (`suggestion_id`), or `WEATHER_AUTO=true` switches rain mode on and off by itself. Set `service_status.latitude/longitude` for the service area (`seed.sql` does it for local dev).
- The cron jobs and the push trigger that call Edge Functions need the `app.functions_url` and `app.internal_secret` database settings (see the Edge Functions section of `supabase/functions/README.md`).

## Auth

The CLI generated `supabase/config.jsonc` (not `config.toml`); same settings, JSONC syntax. Local config covers what the CLI can set; hosted-project settings are dashboard steps below.

### Phone OTP (Login screen)

- **Length is 6 digits.** Supabase phone OTPs are fixed at 6, so the app was changed from 4 to 6 (`SPEC.otpLength` in `LoginScreen`, `OtpInput` narrows its boxes to fit 360px). Mock mode accepts any 6 digits except `000000`.
- **Resend after 30s:** `auth.sms.max_frequency = "30s"` (config) and `SPEC.resendSeconds = 30` (UI). Hosted: Authentication > Rate Limits, and the same 30s on the Phone provider.
- **Expiry 300s:** the CLI config has no SMS OTP expiry key (only `auth.email.otp_expiry`). Set it in the hosted dashboard: Authentication > Sign In / Providers > Phone > *SMS OTP Expiry* = `300`. Locally the stack default applies.
- **Delivery: WhatsApp, not SMS.** Auth makes and verifies the 6-digit code as before (the app still calls `signInWithOtp` and `verifyOtp` with `type: 'sms'`); the **Send SMS auth hook** hands each code to the `whatsapp-otp` Edge Function, which sends it as a WhatsApp authentication template through Meta's Cloud API. No SMS provider is configured. Setup is below.
- **Test numbers:** `auth.sms.test_otp` has `+91 90000 00001` (customer login) and `+91 90000 00002` (delivery partner login), code `123456` for both; no message is sent. Anyone who knows a test number and code can sign in as that account, so on a hosted project keep them only on staging, and remove them (dashboard: Phone provider > Test Phone Numbers and OTPs) before real customers use the project. The delivery partner account needs `app_metadata.role = rider` and a `riders` row with its `user_id`; the customer one is a plain user.

### WhatsApp OTP (the Send SMS hook)

`signInWithOtp({ phone })` makes Auth create a code and call the **Send SMS hook**. The hook is the `whatsapp-otp` function (`functions/_shared/whatsapp.ts`): it checks the hook's Standard Webhooks signature (`SEND_SMS_HOOK_SECRET`; stale, unsigned or tampered calls get 401), then posts the code to Meta as the approved template, in the body and in the template's code button as Meta requires. Failures come back as `{ error: { http_code, message } }`, which the app shows ("That number is not on WhatsApp.", "We could not send the WhatsApp code. Try again."). The code and the phone number are never logged.

Setup, once per environment:

1. **Meta:** a WhatsApp Business account with a sending number, and a system user token with `whatsapp_business_messaging`. Note the **phone number ID** (not the number).
2. **Template:** create an authentication template and wait for approval:
   ```
   curl -X POST "https://graph.facebook.com/v27.0/<WABA_ID>/message_templates" -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{
     "name": "freshkart_login_code", "language": "en_US", "category": "authentication", "message_send_ttl_seconds": 300,
     "components": [
       { "type": "body", "add_security_recommendation": true },
       { "type": "footer", "code_expiration_minutes": 5 },
       { "type": "buttons", "buttons": [{ "type": "otp", "otp_type": "COPY_CODE", "text": "Copy code" }] }
     ] }'
   ```
3. **Secrets** (`supabase secrets set ...`): `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANGUAGE` (default `en_US`), optional `WHATSAPP_GRAPH_VERSION` (default `v27.0`).
4. **Deploy:** `npx supabase functions deploy whatsapp-otp --no-verify-jwt` (the signature is the authentication; `config.jsonc` has `verify_jwt: false` for it).
5. **Hook:** dashboard > Authentication > Hooks > Send SMS > HTTPS, URL `https://<ref>.supabase.co/functions/v1/whatsapp-otp`, generate the secret, and set it as `SEND_SMS_HOOK_SECRET` (same value, `v1,whsec_...`). Also enable the Phone provider and set *SMS OTP Expiry* to 300. Do not `supabase config push` the local hook URI (`host.docker.internal`) to a hosted project.
6. **Try it** with a number that is on WhatsApp.

Not built: **zero-tap** (the code appearing in the app without leaving it). It is Android only and needs a native handshake with WhatsApp (Meta's OTP Android SDK, a broadcast receiver and a `zero_tap` template with the app's signing-key hash), which Expo does not give for free. The copy-code template above works on every phone; `OtpInput` already accepts a pasted code.

### Signup trigger

`20261213120300_auth_signup.sql`: after insert on `auth.users`, `handle_new_user()` (SECURITY DEFINER) creates the `profiles` row (name from Google metadata, phone as `+91...`, email) and one welcome notification (kind `offer`, mentions WELCOME50). Covered by `tests/database/signup.test.sql`.

### App wiring

- `src/api/supabase.ts`: client with AsyncStorage session persistence (`freshkart.session`) and auto-refresh paused in the background. It is `null` unless `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set, and then `api.auth` in `src/api/client.ts` keeps using the mocks.
- `src/hooks/useAuthSync.ts` (mounted in `app/_layout.tsx`): mirrors the session into the user store. Splash then routes to Login or Home; a later sign-out routes to Login. Login routes to Home itself after a successful verify.

## Secrets

See `supabase/.env.example`: Razorpay key id, key secret and webhook secret; Expo access token; WhatsApp OTP (hook secret, access token, phone number ID, template name and language). `config.jsonc` reads them through `env(...)`.

## Security (RLS)

Migrations `20261213120000_schema.sql` (tables) and `20261213120100_rls.sql` (RLS, grants, policies). Every table has RLS enabled.

- Public read: categories, product_categories, active products, reviews, delivery_slots, service_status, faqs, app_settings. Coupons are admin-only; clients read the `coupons_public` view (active only; code, title, detail, min, type, value, cap, first-order flag, starts/expires since `20261222140000_coupon_admin.sql`, so the app can draw the coupon card).
- Owner only (`user_id = auth.uid()`): profiles, addresses, wishlist_items, cart_items, notifications (update trips a trigger unless only `read_at` changes), support_threads, support_messages (read only: support-message and admin-support write them, so bot and staff messages can't be forged).
- orders, order_items, rider_locations: owner SELECT only. All writes go through Edge Functions with the service role.
- reviews: insert/update own, only for a product in one of your delivered orders (`has_delivered_product`, SECURITY DEFINER).
- Admin: JWT `app_metadata.role = 'admin'` (set server-side, never by clients) has full access via an "admin full access" policy on each table.
- Grants are revoked from anon/authenticated and re-granted per table. A later migration that adds a table must enable RLS, add policies and grant explicitly.

Tests: `supabase/tests/database/rls.test.sql` (pgTAP), run with `npx supabase test db`.

## Seed and storage

- `supabase/seed.sql` (loaded by `db reset`) is generated from `design-system/components/src/data/catalog.js`: 6 categories, 15 products in paise with `image_paths`, product_categories, 3 coupons (`flat` value is paise, `pct` is a percent), 6 slots, service_status (normal, 06:00-23:00, last order 21:30), app_settings (delivery 2500, free above 29900, handling 500, rain fee 2000), FAQs, rider Ravi Kumar and 3 demo reviews on Tomato (`user_id` null). `review_count`/`rating` are the catalogue's display numbers, not derived from review rows. Opening hours live on `service_status` only.
- Migration `20261213120200_storage_riders.sql` adds riders (`orders.rider_id`), `products.image_paths` and the buckets:
  - `product-images`: public read, admin write. SVGs are in `supabase/storage/product-images/` (copied from `design-system/assets/Produce`) and uploaded by `db reset` / `npx supabase seed buckets` via `config.jsonc`. Public URL: `<SUPABASE_URL>/storage/v1/object/public/product-images/<path>`.
  - `avatars`: public read; users write only to `{uid}/<file>`.
  - `invoices`: private; object `{uid}/{order_id}.pdf`; the owner can read (use `createSignedUrl`), only the service role writes.

## Catalog RPCs

Migration `20261213120400_catalog_rpc.sql`. Call with `supabase.rpc(name, args)`; all work for anon. SECURITY INVOKER, so RLS applies, except `frequent_bundle` (SECURITY DEFINER, returns product ids only, because it counts other users' orders). Product objects are always the same JSON shape (`product_json`: id, name, art, tint, unit, `price_paise`, `mrp_paise`, `discount_pct`, stock, organic, fresh, popularity, tags, origin, description, quality, rating, `review_count`, `image_paths`, `categories`).

| Function | Returns | Used by |
| --- | --- | --- |
| `search_products(q, category_slug, organic, in_stock, min_discount, max_price_paise, sort, page, page_size)` | rows of `(product jsonb, total_count bigint)`; page size capped at 100, 1-based pages | Listing, Home search |
| `search_suggestions(q)` | top 5 `(id, name, art, tint, unit, price_paise)` | search dropdown |
| `home_feed()` | one JSON object: `categories`, `popular` (6), `bestsellers`, `arrivals`, `deals` (by discount), `bundle` (`source`, `discount_paise`, `products`), `service_status` | Home |
| `product_detail(slug)` | `{product, related (6, shared category), histogram [5..1 %], reviews (latest 10)}`, or null | Product details |

Notes:
- Search: full-text (`simple` config) on name, description and origin, plus trigram prefix/similarity on name (`pg_trgm` in schema `extensions`) and category-slug prefix. `sort`: `popular` (default), `price-asc`, `price-desc`, `rating`, `discount`; `category_slug` null or `all` means no filter. `products.discount_pct` and `products.search` are generated columns.
- Bundle: the most-ordered in-stock product of the last 90 days plus its two most frequent order partners (at least 3 orders together). Otherwise the fixed Tomato + Onion + Coriander bundle (Rs 10 off, `discount_paise` 1000, hard-coded in `home_feed`). The order-history query runs on every call; cache it when volume grows.
- Tests: `tests/database/catalog.test.sql`.
- App wiring (`src/api/client.ts`, live only when `EXPO_PUBLIC_SUPABASE_URL`/`ANON_KEY` are set, otherwise the mocks): `api.catalog.products` -> `search_products` (pages of 100 until `total_count`, `maxPrice` rupees -> paise), `suggestions` -> `search_suggestions`, `home` -> `home_feed` (used by `useCatalog`/Home), `detail` -> `product_detail` (used by `useProduct`: product, related, reviews, histogram), `categories` -> the `categories` table. Paise become rupees in `fromRow`. Every full product row is remembered in `productCache`, which cart and wishlist read through `getProduct`.
- Not wired: `home_feed.service_status` (the app's service mode still comes from the dev menu / `useUI`), and the cart, coupons and orders still use local pricing until their server functions exist.

## App wiring: cart and checkout (screens 7 and 8)

Live only when `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set; otherwise the mocks run as before.

- **Cart** stays local-first (persisted). Before pricing, the app copies it to `cart_items` (`api.cart.quote` / `api.coupons.validate` do this), because the functions price the server's copy. A real account starts with an empty cart (the demo cart is mock-only).
- **Bill:** `useQuote()` (`src/hooks/useQuote.ts`) calls `cart-quote` (debounced, one request shared by the Cart screen, Checkout and the Home floating cart) and maps paise to rupees. Until the first answer it shows the local estimate. It also feeds the server's service mode (`rain`/`closed`) into the UI, and `useServiceStatus` follows `service_status` in Realtime.
- **Coupons:** apply calls `validate-coupon`; the offer chips read `coupons_public`; a coupon that stops qualifying shows the server's message ("Add ₹49 more to use FRESH30").
- **Stock warnings:** sold-out or short items show above the bill and disable the pay button until fixed.
- **Slots:** `useDeliverySlots` calls `delivery-slots`; the selector greys out slots the server marks passed, full or closed, and the closed state makes the button "Pre-order".
- **Addresses:** loaded from the `addresses` table when checkout opens; "Add new address" inserts the demo address as a row (there is no address form yet).
- **Place Order:** `place-order` with an `Idempotency-Key` that lives for one attempt, so a retry after a network failure returns the same order. COD finishes there. Online payments then open Razorpay (`react-native-razorpay`, needs a development build, not Expo Go) and call `verify-payment`. If the person closes Razorpay or the payment fails, the unpaid order is cancelled right away (stock and slot released) and the cart is kept.
- After success the order is mirrored into the local orders store, so Tracking opens with `FK-...` as before.

## App wiring: Order Tracking and My Orders (screens 9 and 10)

- `useOrdersSync` (mounted in `app/_layout.tsx`) loads the person's `orders` with `order_items` and the assigned rider into the orders store and reloads it on every Realtime change to `orders`; it empties the store on sign-out. Statuses map placed/confirmed/packed/out_for_delivery/delivered/cancelled to 0-4 and -1, so the existing timeline and tabs work unchanged.
- **Tracking:** the status comes from the server (the demo timer that advanced the order only runs in mock mode). The agent card shows the real rider (name, rating, vehicle, phone) once one is assigned. Cancel calls `cancel-order` (placed or confirmed only) and reloads. The address is the one snapshotted on the order.
- **My Orders:** Reorder calls `reorder` and sets the local cart to what the server added, then opens the cart; Invoice calls `generate-invoice` and opens the signed PDF link.
- Not done: the map still shows the placeholder, so `rider_locations` is not subscribed yet; the timeline times are still the static copy (the data is in `orders.status_history`); the order list loads everything (no paging).

Not done: restoring the cart from the server on a new device, a real address form, Razorpay UPI intent/app-specific options, and component tests (the app has no test runner yet; `npm run typecheck` passes).

## Status

CLI initialised, config set, schema and RLS migrations and pgTAP tests written. No functions yet. `src/api/database.types.ts` is created by `npm run gen:types`. The app still uses the mocked `src/api/client.ts`. Not yet run against a database (no Docker on the dev machine so far).
