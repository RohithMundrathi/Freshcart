# Threat model: FreshKart
<!-- threat-model-format: 1 -->

## System
FreshKart is a grocery and vegetable delivery product in one repository: an Expo (React Native) customer app with a rider mode (`src/`, `app/`), a Next.js 15 staff web admin (`freshkart-admin/`), and a Supabase backend (`supabase/`: Postgres with RLS and SQL functions, Deno edge functions, Auth, Storage, Realtime). Apps talk to Supabase directly (anon key plus user JWT, RLS applies) and to edge functions; money, stock, order state and all admin writes go through edge functions using the service role.
Third parties: Razorpay (payments, refunds, webhook), Meta WhatsApp Cloud API (OTP delivery), Google Maps (address search through the `places` function), Expo push, Open-Meteo.
The Supabase project is hosted (assumed) and the edge functions are internet reachable (assumed). `design-system/`, `scripts/`, `supabase/tests/`, `*_test.ts` and `supabase/.temp/` do not ship.

## Principals
- P1 Anonymous internet caller: anyone with the project URL and anon key (both ship in the app). Controls: raw requests to PostgREST, Auth, Storage, Realtime and every edge function URL, including unsigned webhook and hook calls. Trusted for: reading public catalogue, slots, service status, FAQs, reviews.
- P2 Signed-in customer: phone-OTP user with role `user`. Controls: JWT, body of customer functions, own rows through RLS, `Idempotency-Key`, coupon codes, addresses, push token, support messages, reviews. Trusted for: own cart, orders, wallet view, addresses, profile.
- P3 Rider: JWT with `app_metadata.role='rider'` (set server-side, assumed) linked to a `riders` row. Controls: order id, lat/lng/heading/speed, checkpoint flag. Trusted for: location of orders assigned to them, marking own out-for-delivery order delivered.
- P4 Staff (web admin): `super_admin | operations | inventory | support | finance` after two-step sign-in (aal2). Controls: all admin function bodies and the admin UI. Trusted for: per the role table in `freshkart-admin/src/lib/rbac.ts`, enforced by the edge functions (`_shared/staff.ts`) and by RLS reads (`staff_can`); see G3.
- P5 Admin JWT: `app_metadata.role='admin'`, the only staff identity the edge functions and SQL `is_admin()` recognise. Trusted for: catalogue, prices, coupons, fees, store hours, service mode, refunds, order status, all rows (RLS "admin full access").
- P6 Razorpay: calls `razorpay-webhook` signed with the webhook secret. Controls: event body, payment and refund ids, amounts.
- P7 Supabase Auth / database / cron (internal): calls `whatsapp-otp` (Standard Webhooks signature), `send-push`, `weather-check`, `refund-sweep` with `x-internal-secret`. Trusted for: nothing beyond those functions.
- P8 Google, Meta, Expo, Open-Meteo: responses are parsed by functions. Trusted for: nothing; their data is untrusted.

## Assets
- A1 Customer PII: names, phones, addresses, live and last-known rider/customer location, support chat, invoices (stored under `invoices/{user_id}/`).
- A2 Wallet balance and refunds: ledger in `wallet_transactions`, item refunds, Razorpay refunds; loss means money.
- A3 Orders, payment state, stock, delivery slots, coupons and their redemption limits.
- A4 Staff and rider accounts, admin sessions, service-role key, Razorpay and WhatsApp secrets, internal secret, hook secret, Google key.
- A5 Catalogue and prices, service mode and store hours (availability of the business).

## Wanted
- W1 (assumed) A customer reads, changes, cancels, refunds or pays for another customer's order, address, invoice, wallet, thread or location. Where: S1, S4, S5.
- W2 (assumed) Any price, discount, delivery fee, wallet debit or refund amount that the caller (not the server) decides; wallet or coupon credited more than once. Where: S1, S2, S4.
- W3 (assumed) A non-admin, or an admin below the required role or without two-step sign-in, reaches an admin write. Where: S3, S6, S5.
- W4 (assumed) Unsigned or replayed payment webhook, auth hook or internal-secret call changes order, refund or notification state. Where: S2, S7.
- W5 (assumed) A rider reads data or location of an order that is not assigned to them, or a customer/other principal obtains or injects live location. Where: S5.
- W6 (assumed) Secrets (service role, Razorpay, WhatsApp, hook, internal, Google) exposed to a client, log, or response. Where: S1, S2, S6, S7, S8.
- W7 (assumed) RLS or SECURITY DEFINER SQL lets a client write a column or call a function that the design reserves for the service role. Where: S4.
- W8 (assumed) Abuse that costs money or locks out users: OTP or coupon-code guessing, Google Places or WhatsApp send amplification. Where: S1, S6.

## Not wanted

## Validation
- V1 (assumed) A finding names the request, the principal (P1-P8) that sends it, and the handler or SQL path from entry to the operation, with the file and symbol of each check that it passes or bypasses.
- V2 (assumed) A finding on authorization shows the row or action that belongs to another principal; a finding on money shows the arithmetic and the resulting paise delta.
- V3 Tests exist for the edge functions: `deno test -A` in `supabase/functions` (`*/handler_test.ts`, `_shared/*_test.ts`, helpers in `_shared/testing.ts`), and pgTAP-style SQL tests in `supabase/tests/database/*.test.sql`. The review itself executes nothing; use these as the standard of proof and as examples of the expected harness.
- V4 (assumed) Findings that need a deployment setting (verify_jwt, hook wiring, Vault secrets, JWT claims) say which setting they assume.

## Surfaces
### S1 Customer edge functions
- paths: `supabase/functions/place-order/**`, `supabase/functions/cart-quote/**`, `supabase/functions/validate-coupon/**`, `supabase/functions/reorder/**`, `supabase/functions/delivery-slots/**`, `supabase/functions/cancel-order/**`, `supabase/functions/generate-invoice/**`, `supabase/functions/support-chat/**`, `supabase/functions/places/**`, `supabase/functions/_shared/pricing.ts`, `supabase/functions/_shared/loaders.ts`, `supabase/functions/_shared/slots.ts`, `supabase/functions/_shared/invoice.ts`
- reached by: P2 (P1 only for gateway rejection); cancel-order also P5
- input: zod bodies (address id, slot id/date, payment method, coupon code, `use_wallet` boolean, order/thread ids, free text up to 1000 chars, Places queries), `Idempotency-Key` header.
- invariants:
  - I1 Every customer function authenticates the bearer token and derives identity from it, never from the body. Enforced: `supabase/functions/_shared/http.ts` `handle`, `supabase/functions/_shared/auth.ts` `verifyJwt`.
  - I2 Service-role reads and writes on customer data filter by `user.id`: orders, threads, invoices, idempotency lookups. Enforced: `place-order/handler.ts` (`eq('user_id', user.id)`), `cancel-order/handler.ts`, `generate-invoice/handler.ts`, `support-chat/handler.ts` `makeHandler`.
  - I3 The order total is recomputed server-side from catalogue prices and only the quote totals plus product/qty lines go to `place_order`; the client sends only a wallet yes/no. Enforced: `place-order/handler.ts` `handler`, `_shared/loaders.ts` `loadQuote`, `_shared/pricing.ts`.
  - I4 Slot availability, instant delivery and shop-open state are re-checked at order time. Enforced: `place-order/handler.ts` (`loadSlotDays`, `instantOption`).
  - I5 A retried `Idempotency-Key` returns the stored order of the same user instead of creating another. Enforced: `place-order/handler.ts` `handler` (idempotency_key lookup), SQL `place_order`.
  - I6 Customers may cancel only their own order, and only while placed or confirmed. Enforced: `cancel-order/handler.ts` `handler`.
  - I7 Google Maps key stays server-side and the Places function requires sign-in. Enforced: `places/handler.ts` `handle`, `google`.
- sinks: `place_order`, `cancel_order_tx` RPCs; Razorpay order creation and refunds; wallet debit; signed invoice URLs; Google API calls billed to the owner.

### S2 Payments: verify-payment and Razorpay webhook
- paths: `supabase/functions/verify-payment/**`, `supabase/functions/razorpay-webhook/**`, `supabase/functions/refund-sweep/**`, `supabase/functions/_shared/razorpay.ts`
- reached by: P2 (verify-payment), P6 (webhook, `verify_jwt=false`), P7 (refund-sweep, internal secret)
- input: Razorpay payment id and signature from the app; raw webhook body and `x-razorpay-signature`.
- invariants:
  - I1 The webhook verifies HMAC-SHA256 over the raw body with a constant-time compare before parsing; it fails closed if the secret is unset. Enforced: `razorpay-webhook/handler.ts` `handler`, `_shared/razorpay.ts` `verifyWebhookSignature`, `safeEqual`.
  - I2 verify-payment checks the checkout signature against the order's stored Razorpay order id and only for the caller's own order. Enforced: `verify-payment/handler.ts` `handler`, `_shared/razorpay.ts` `verifyCheckoutSignature`.
  - I3 A captured payment is accepted only when its amount equals total minus wallet part; mismatches are ignored. Enforced: `razorpay-webhook/handler.ts` (`amount_mismatch` branch).
  - I4 Payment, cancellation and refund transitions are idempotent and run in SQL under order lock. Enforced: SQL `mark_order_paid`, `mark_order_refunded`, `cancel_order_tx` in `supabase/migrations/20261213120500_orders_ops.sql` and later migrations.
  - I5 Refund retries look for an existing refund by receipt before retrying, to avoid double refunds. Enforced: `_shared/razorpay.ts` `refundPayment`.
- sinks: `mark_order_paid`, `mark_order_refunded`, Razorpay refund API, `orders` updates with service role.

### S3 Admin and staff edge functions
- paths: `supabase/functions/update-*/**`, `supabase/functions/admin-*/**`, `supabase/functions/refund-item/**`, `supabase/functions/store-hours/**`, `supabase/functions/service-status/**`, `supabase/functions/instant-delivery/**`, `supabase/functions/_shared/service.ts`, `freshkart-admin/src/lib/functions.ts`
- reached by: P5 (P4 through the admin UI); update-order-status also P3
- input: zod bodies for products, prices, stock, coupons, fees, store hours, service mode, refunds (qty, reason), order and rider ids.
- invariants:
  - I1 Each admin function declares `roles: ['admin']` and `handle` rejects other roles with 403 before reading the body. Enforced: `_shared/http.ts` `handle`; each `handler.ts` `roles`.
  - I2 The role comes from `app_metadata.role`, which clients cannot set. Enforced: `_shared/auth.ts` `verifyJwt`.
  - I3 A rider may only advance their own assigned out-for-delivery order to delivered. Enforced: `update-order-status/handler.ts` `handler`.
  - I4 Refund amount and destination are decided in SQL under lock, not by the caller. Enforced: SQL `refund_order_item_tx` (service_role only), called from `refund-item/handler.ts`.
  - I5 Coupon inputs are bounded (percent, flat, cap, min order, code format). Enforced: `admin-coupons/handler.ts` `COUPON_LIMITS`, `couponProblem`.
- sinks: catalogue and price writes, coupons, fees, service mode, Razorpay item refunds, wallet credit, order state.

### S4 Postgres: RLS, grants, SQL functions, storage
- paths: `supabase/migrations/**`, `supabase/seed.sql`, `supabase/config.jsonc`, `supabase/storage/**`
- reached by: P1, P2, P3, P5 through PostgREST, Realtime and Storage; P7 for service-role RPCs
- input: any REST/RPC call with the anon key or a user JWT; storage object paths; realtime topics.
- invariants:
  - I1 Table privileges start at zero for `anon` and `authenticated`, then policies grant per table. Enforced: `migrations/20261213120100_rls.sql` (`revoke all on all tables`, per-table policies).
  - I2 Customer rows are readable only by their owner; orders, order items, notifications writes have no client write policy. Enforced: `20261213120100_rls.sql` ("own orders select", no insert/update policies).
  - I3 Admin RLS access uses `is_admin()` on `app_metadata.role`. Enforced: `20261213120100_rls.sql` `is_admin`.
  - I4 Money and state SQL functions are executable only by `service_role`. Enforced: `20261213120500_orders_ops.sql` and `20261213120600_realtime_jobs.sql` (`revoke execute ... grant ... to service_role`), `20261222090000_item_refunds.sql` `refund_order_item_tx`, `20261213120800_internal_settings_vault.sql` `internal_setting`.
  - I5 SECURITY DEFINER functions set an empty `search_path` where defined by the later migrations. Enforced: `20261213120100_rls.sql` `has_delivered_product`, `20261221090000_ratings_reviews.sql`, `20261222120000_rating_updates.sql`.
  - I6 Wallet is an append-only ledger readable by its owner; signup bonus is unique per user. Enforced: `20261221130000_signup_wallet.sql` (`wallet_signup_bonus_once`, "own wallet select").
  - I7 Realtime `order:<id>` topics are receive-only for the order owner and admins; no client INSERT policy. Enforced: `20261213121000_live_tracking.sql` policies on `realtime.messages`.
  - I8 Invoices and avatars are scoped to the owner's path. Enforced: `20261213120200_storage_riders.sql` storage policies.
- sinks: direct table writes through PostgREST (profiles, addresses, cart, wishlist, reviews, support messages), RPCs with `authenticated` grants (`watch_order`, `set_order_destination`, `wallet_balance`), public buckets.

### S5 Rider pipeline and live location
- paths: `supabase/functions/rider-location/**`, `supabase/functions/rider-deliveries/**`, `supabase/functions/_shared/realtime.ts`, `src/services/riderTracking.ts`, `src/screens/Rider*.tsx`, `src/hooks/useOrdersSync.ts`
- reached by: P3, P2 (watching), P5
- input: lat/lng/heading/speed, order id, checkpoint flag (bounded by zod); customer `watch_order` heartbeat.
- invariants:
  - I1 Both rider functions require role `rider` and resolve the rider row from the JWT user. Enforced: `rider-location/handler.ts`, `rider-deliveries/handler.ts` (`roles: ['rider']`).
  - I2 A position is accepted only for an order assigned to that rider and `out_for_delivery`. Enforced: `rider-location/handler.ts` `handler` (`NOT_YOUR_DELIVERY`).
  - I3 Rider delivery details come only from orders assigned to that rider; riders cannot read `orders` via RLS. Enforced: `rider-deliveries/handler.ts`, RLS in `20261213120100_rls.sql`.
  - I4 Broadcast happens only server-side and only while the customer is watching. Enforced: `rider-location/handler.ts`, `_shared/realtime.ts` `broadcast`, `20261213121000_live_tracking.sql`.
- sinks: background GPS on the device, `rider_locations`, Realtime broadcast, customer phone and address shown to riders.

### S6 Authentication: WhatsApp OTP hook and admin sign-in
- paths: `supabase/functions/whatsapp-otp/**`, `supabase/functions/_shared/whatsapp.ts`, `freshkart-admin/src/middleware.ts`, `freshkart-admin/src/lib/**`, `freshkart-admin/src/app/(auth)/**`, `freshkart-admin/src/app/auth/**`, `freshkart-admin/src/app/staff-only/**`, `freshkart-admin/src/app/(admin)/layout.tsx`, `src/api/supabase.ts`, `src/api/client.ts`
- reached by: P1, P2, P4, P7
- input: phone number, OTP code, hook call body and signature headers; admin email/magic-link code, `?next=`, session cookies.
- invariants:
  - I1 The OTP hook verifies the Standard Webhooks HMAC and a 5-minute timestamp window, failing closed when the secret is unset. Enforced: `_shared/whatsapp.ts` `verifyStandardWebhook`, `whatsapp-otp/handler.ts`.
  - I2 OTP is generated and checked by Supabase Auth; the function only delivers it. Enforced: `whatsapp-otp/handler.ts` header comment and body (no code generation).
  - I3 Admin middleware requires verified claims, a staff role, and `aal2` on every non-public route; layouts re-check. Enforced: `freshkart-admin/src/lib/supabase/middleware.ts` `updateSession`, `freshkart-admin/src/lib/auth.ts` `requireStaff`.
  - I4 Post-login redirects are same-site paths only. Enforced: `freshkart-admin/src/lib/redirect.ts` `safeNext`.
  - I5 Admin writes go through edge functions, not direct table writes. Enforced: `freshkart-admin/src/lib/functions.ts` `callFunction`.
- sinks: OTP delivery to arbitrary phone numbers, session issuance, `app_metadata` role claims.

### S7 Internal-secret callers and push
- paths: `supabase/functions/send-push/**`, `supabase/functions/weather-check/**`, `supabase/functions/_shared/internal.ts`, `supabase/functions/refund-sweep/**`
- reached by: P7 (P1 can reach the URLs because `verify_jwt=false`)
- input: `x-internal-secret` header, notification row payload, no body for cron calls.
- invariants:
  - I1 Internal functions compare `x-internal-secret` in constant time and fail closed when `INTERNAL_WEBHOOK_SECRET` is unset. Enforced: `_shared/internal.ts` `requireInternalSecret`.
  - I2 The secret and functions URL are stored in Vault and readable only by `service_role`. Enforced: `20261213120800_internal_settings_vault.sql` `internal_setting`.
  - I3 Push is sent only to the token in the notification owner's profile, honouring muted kinds, with unregistered tokens cleared. Enforced: `send-push/handler.ts` `handler`.
- sinks: Expo push content to a user's device, service-mode switch by weather, refund start.

### S8 Mobile client: storage, deep links, payment handoff
- paths: `src/state/**`, `src/api/**`, `src/hooks/usePushPermission.ts`, `src/hooks/useInvoice.ts`, `src/services/**`, `app/**`, `app.json`, `eas.json`
- reached by: P2, P3; local attacker with device access; other apps via the `freshkart` URL scheme
- input: persisted AsyncStorage, deep-link and notification payloads, Razorpay checkout result, signed invoice URL.
- invariants:
  - I1 The app holds only the anon key and the user session; service-role and payment secrets are not in client code. Enforced: `src/api/supabase.ts` (reads `EXPO_PUBLIC_*` only).
  - I2 Payment success is decided server-side from the Razorpay signature, never from the client's claim. Enforced: `verify-payment/handler.ts`, `razorpay-webhook/handler.ts`.
- sinks: session in AsyncStorage, `Linking.openURL` of server-returned URLs, push token registration.

## Global invariants
- G1 No customer-supplied amount reaches the database: totals, discounts and wallet use are computed by the server. Enforced: `supabase/functions/_shared/pricing.ts`, `supabase/functions/place-order/handler.ts`.
- G2 Service-role clients are created only in edge functions, and every handler built with `handle` has its role checked before the body is parsed. Enforced: `supabase/functions/_shared/supabase.ts` `adminClient`, `_shared/http.ts` `handle`.
- G3 Staff UI gating (hidden screens, buttons) is never the only guard: the server re-checks the JWT. Enforced: `freshkart-admin/src/ui/admin/StaffGate.tsx`, `supabase/functions/_shared/http.ts` `handle` (`staff:` role lists from `_shared/staff.ts`), and RLS: staff policies are read-only and scoped by role through `public.staff_can()` (`supabase/migrations/20261226110000_staff_role_rls.sql`); staff never write tables through PostgREST.
- G4 Functions that skip the gateway JWT authenticate themselves: Razorpay HMAC, Standard Webhooks HMAC, or internal secret. Enforced: `supabase/config.jsonc` `functions`, `razorpay-webhook/handler.ts`, `whatsapp-otp/handler.ts`, `_shared/internal.ts`.
