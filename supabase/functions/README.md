# FreshKart Edge Functions

Deno + TypeScript. One folder per function (`index.ts` serves, `handler.ts` holds the logic, `handler_test.ts` tests it). Shared code is in `_shared/`:

| File | What it does |
| --- | --- |
| `http.ts` | `handle()` / `handleRaw()`: CORS, method check, JWT, role check, zod validation, `{ code, message }` errors |
| `auth.ts`, `supabase.ts` | JWT verification (role from `app_metadata.role`), service-role and per-user clients |
| `pricing.ts` | **The only place prices, fees, discounts and totals are computed** (integer paise) |
| `loaders.ts` | Reads the cart, settings, coupon usage and slot bookings that pricing and slots need |
| `slots.ts` | Slot availability (IST): passed, full, shop closed |
| `razorpay.ts` | Create order, refund, checkout and webhook signature checks |
| `invoice.ts`, `support.ts` | PDF invoice (pdf-lib); support intents and smart replies |
| `errors.ts` | `HttpError` and the friendly messages for errors the SQL functions raise |
| `testing.ts` | In-memory database fake used by the tests |

## Rules

- Never trust amounts from the app. Functions take ids, quantities and codes; the server computes every price.
- The service-role client bypasses RLS, so every query on a person's data filters by `user.id`.
- Errors are always `{ "code": "...", "message": "..." }` with a message the app can show as is.
- Multi-step writes that must be atomic (stock, slot, coupon, order) live in SQL functions (`place_order`, `cancel_order_tx`, `advance_order`, ... in migration `20261213120500_orders_ops.sql`), callable only by the service role.

## Run it

```bash
npx supabase start
cp supabase/.env.example supabase/.env.local     # fill in RAZORPAY_*, EXPO_ACCESS_TOKEN, INTERNAL_WEBHOOK_SECRET
npx supabase functions serve --env-file supabase/.env.local
```

Tests (need [Deno](https://deno.com), no database or network):

```bash
cd supabase/functions && deno test -A
```

Deploy: `npx supabase functions deploy` and `npx supabase secrets set --env-file supabase/.env.local`. `razorpay-webhook` and `send-push` have `verify_jwt = false` in `config.jsonc` because they authenticate themselves.

## Roles

`app_metadata.role` is `admin` or `rider` (set it server-side, e.g. `auth.admin.updateUserById(id, { app_metadata: { role: 'rider' } })`); anyone else is a customer. A rider also needs a `riders` row whose `user_id` is their auth id.

Staff roles: an admin may also carry `app_metadata.app_role` (`super_admin | operations | inventory | support | finance`). Each admin function lists the roles it accepts (`staff:` in `handle`, table in `_shared/staff.ts`), and `refund-item` enforces the role's refund ceiling. An admin with no `app_role` acts as `super_admin`, so set it on every other staff account. Admin access in RLS and Storage (`is_admin()`) needs a live admin account, not banned, with an `aal2` token. Through RLS staff can only read, and only their role's areas (`staff_can()`: orders and customers for all but inventory, coupons for super_admin and operations, chats for super_admin and support); every staff write goes through a function here.

Onboarding staff: create the account (`app_metadata.role = 'admin'`, plus `app_role`), then open its authenticator window: `select public.open_staff_enrollment('<user id>', 24);` (service role, SQL editor). It returns an 8-digit setup code: give it to the person in person or by phone, never by email (whoever can reset the password can read that inbox). The person signs in, scans the QR, enters the authenticator code and then the setup code (`staff-enroll-confirm`), which approves exactly that factor and closes the window. A factor without the setup code, or a session that used any other factor, never counts for admin access (`staff_factor_ok` checks the factor of the session). Five wrong setup codes end the window. For a lost phone: delete their factor (`auth.admin.mfa.deleteFactor`) and open a new window, which issues a new code.

Offboarding someone: remove `role` from `app_metadata` **and** ban the user (`auth.admin.updateUserById(id, { ban_duration: '876000h' })`) so the refresh token stops working; RLS and the functions refuse them at once, the web app's own check ends when the access token expires.

Rate limits: `places` (60/min per user), `validate-coupon` (20/min per user) and `support-message` (20/min per user) throttle per account through `take_rate_token`. Still set a daily quota and an API restriction on the Google key.

## Example calls

```bash
URL=http://127.0.0.1:54321/functions/v1
TOKEN=<access token of a signed-in user>       # ADMIN_TOKEN / RIDER_TOKEN below are admin and rider tokens
H=(-H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json")
```

**1. cart-quote** price the cart (a bad coupon comes back as `coupon_error`, not an HTTP error)

```bash
curl -s "$URL/cart-quote" "${H[@]}" -d '{"coupon_code":"FRESH30"}'
# { "subtotal_paise": 8000, "delivery_paise": 2500, "handling_paise": 500, "rain_paise": 0, "total_paise": 11000,
#   "discount_paise": 0, "savings_paise": 2400, "amount_to_free_delivery_paise": 21900,
#   "coupon_error": { "code": "COUPON_MIN_SUBTOTAL", "message": "Add ₹119 more to use FRESH30" },
#   "warnings": [{ "code": "OUT_OF_STOCK", "message": "Capsicum is out of stock. Remove it to continue." }], ... }
```

**2. validate-coupon**

```bash
curl -s "$URL/validate-coupon" "${H[@]}" -d '{"code":"FRESH30"}'
# 200 { "code": "FRESH30", "type": "pct", "discount_paise": 10000, "free_delivery": false, "subtotal_paise": 40000, ... }
# 400 { "code": "COUPON_MIN_SUBTOTAL", "message": "Add ₹49 more to use FRESH30" }
```

**3. delivery-slots** next 5 days

```bash
curl -s "$URL/delivery-slots" "${H[@]}" -d '{}'
# { "shop_open": true, "days": [{ "date": "2026-12-14", "label": "Today", "slots": [{ "id": "s1", "available": false, "reason": "passed" }, ...] }, ...],
#   "first_available": { "date": "2026-12-14", "slot_id": "s3" } }
```

**4. place-order** (send an `Idempotency-Key`; a retry returns the same order)

```bash
curl -s "$URL/place-order" "${H[@]}" -H "Idempotency-Key: $(uuidgen)" \
  -d '{"address_id":"<uuid>","slot_id":"s3","slot_date":"2026-12-14","payment_method":"upi","coupon_code":"FRESH30"}'
# COD:    { "order_id": "...", "public_id": "FK-20482", "status": "placed", "payment_status": "cod_due", "total_paise": 11000, "is_preorder": false }
# Online: adds "razorpay_order_id": "order_...", "key_id": "rzp_...", "amount_paise": 11000, "currency": "INR" -> open Razorpay checkout with these
```

**5. razorpay-webhook** (set in the Razorpay dashboard: `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`; secret = `RAZORPAY_WEBHOOK_SECRET`)

```bash
BODY='{"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_1","order_id":"order_1","amount":11000}}}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$RAZORPAY_WEBHOOK_SECRET" | sed 's/^.* //')
curl -s "$URL/razorpay-webhook" -H "x-razorpay-signature: $SIG" -d "$BODY"
```

**6. verify-payment** after Razorpay checkout returns

```bash
curl -s "$URL/verify-payment" "${H[@]}" -d '{"order_id":"<uuid>","razorpay_payment_id":"pay_1","razorpay_signature":"<hex>"}'
```

**7. cancel-order** (only while placed or confirmed)

```bash
curl -s "$URL/cancel-order" "${H[@]}" -d '{"order_id":"<uuid>","reason":"Ordered by mistake"}'
# { "order_id": "...", "status": "cancelled", "refund": "none" | "started" | "delayed" }
```

**8. update-order-status** (admin; riders may only mark their own out-for-delivery order delivered)

```bash
curl -s "$URL/update-order-status" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"order_id":"<uuid>","rider_id":"<uuid>"}'      # rider_id needed when packed -> out_for_delivery
```

**9. rider-location** (rider)

```bash
curl -s "$URL/rider-location" -H "Authorization: Bearer $RIDER_TOKEN" -H "Content-Type: application/json" \
  -d '{"order_id":"<uuid>","lat":17.4126,"lng":78.4482}'
```

**10. generate-invoice** returns a signed URL valid for 1 hour

```bash
curl -s "$URL/generate-invoice" "${H[@]}" -d '{"order_id":"<uuid>"}'
# { "url": "http://127.0.0.1:54321/storage/v1/object/sign/invoices/<uid>/<order>.pdf?token=...", "expires_in": 3600 }
```

**11. reorder**

```bash
curl -s "$URL/reorder" "${H[@]}" -d '{"order_id":"<uuid>"}'
# { "added": [{ "product_id": "tomato", "qty": 2, "cart_qty": 3, "capped": false }], "skipped": [{ "name": "Capsicum", "reason": "Out of stock" }],
#   "message": "Added 1 item from FK-20482. 1 item couldn’t be added." }
```

**12. support-message** (`order_id` optional; an "FK-…" in the text also points at an order). One open thread per customer, created on the first message. 429 `RATE_LIMITED` past 20 messages a minute.

```bash
curl -s "$URL/support-message" "${H[@]}" -d '{"message":"Where is my refund?","order_id":"<uuid>"}'
# { "thread_id": "...", "status": "open", "messages": [{ "sender": "user", ... },
#   { "sender": "bot", "body": "₹90 for FK-20521 has been refunded to your bank account.", "actions": [{ "kind": "track", "order": "FK-20521" }] }] }
```

**12b. admin-support** (admin). `reply` saves a staff (`agent`) message, sets the thread `open`, assigns it to the caller if unassigned and inserts a `support` notification (push). `close`, `assign`. 409 `THREAD_CLOSED` on a closed thread.

```bash
curl -s "$URL/admin-support" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"action":"reply","thread_id":"<uuid>","body":"Your refund is on its way."}'
```

**13. send-push** internal; the database calls it when a notification is inserted (see below)

```bash
curl -s "$URL/send-push" -H "x-internal-secret: $INTERNAL_WEBHOOK_SECRET" -H "Content-Type: application/json" \
  -d '{"type":"INSERT","table":"notifications","record":{"id":"n1","user_id":"<uuid>","kind":"order","title":"Out for delivery","body":"FK-1 is on its way"}}'
```

The trigger `notifications_push` reads two database settings. `seed.sql` sets them for local dev; set them once per hosted project:

```sql
alter database postgres set app.functions_url = 'https://<project-ref>.supabase.co/functions/v1';
alter database postgres set app.internal_secret = '<same as INTERNAL_WEBHOOK_SECRET>';
```

**14. service-status** (admin)

```bash
curl -s "$URL/service-status" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"mode":"rain","message":"Heavy rain in Banjara Hills"}'
# { "mode": "rain", "message": "...", "notified": 12, "cleared": 0 }
```

**14b. instant-delivery** (admin). Instant delivery switch and window, 1 ≤ min ≤ max ≤ 120 minutes, stored on `service_status`.
When on and the shop takes same-day orders, `delivery-slots` also returns `instant` (`{ id: "instant", label: "Instant · 5–10 min", note, min_minutes, max_minutes }`)
and `place-order` accepts `slot_id: "instant"` (today, no slot booked, `orders.promised_by` = now + max), refusing with `INSTANT_UNAVAILABLE` 409 once it is off or the shop closed.

```bash
curl -s "$URL/instant-delivery" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"enabled":true,"min_minutes":5,"max_minutes":10}'
# { "enabled": true, "min_minutes": 5, "max_minutes": 10 }
```

**14c. admin-products** (admin). Add, hide/restore or permanently delete a product. `create` makes the id from the name (`Baby Spinach` -> `baby-spinach`) and links the category; `unit`, `art`, `tint` must be values the app knows (`src/models/types.ts`). Delete only works for products with no orders and no reviews; hide the rest. Optional `variant_group` (a-z, 0-9, dashes, up to 40) and `pack_label` (up to 20, e.g. `5 kg`) make it a pack size of another product in the same group; `update-product` sets or clears them (`null`).

```bash
curl -s "$URL/admin-products" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"action":"create","name":"Baby Spinach","category_id":"vegetables","unit":"bunch","price_paise":2000,"mrp_paise":2500,"stock":30,"art":"spinach","tint":"green"}'
# { "product_id": "baby-spinach", "name": "Baby Spinach", "is_active": true }
curl -s "$URL/admin-products" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"action":"set_active","product_id":"baby-spinach","is_active":false}'
curl -s "$URL/admin-products" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"action":"delete","product_id":"tomato"}'
# 409 { "code": "PRODUCT_IN_USE", "message": "This product has orders or reviews. Hide it instead." }
```

**14c2. admin-coupons** (admin). Create, edit, pause/resume a coupon. `is_new: true` creates (409 `COUPON_EXISTS` if the code is taken); `is_new: false` edits and never changes the code (404 `COUPON_NOT_FOUND`). Rules match `pricing.ts`: `pct` value 1–90 with optional `cap_paise` 100–100000, `flat` value 100–100000 paise, `delivery` value 0, only `pct` has a cap, `min_paise` 0–1000000, `max_uses`/`per_user_limit` null or ≥ 1, `expires_at` after `starts_at`. No delete: pause instead.

```bash
curl -s "$URL/admin-coupons" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"action":"upsert","is_new":true,"code":"TEST20","title":"20% off up to ₹100","detail":"On orders above ₹199","type":"pct","value":20,"cap_paise":10000,"min_paise":19900}'
curl -s "$URL/admin-coupons" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"action":"set_active","code":"TEST20","active":false}'
# { "code": "TEST20", "active": false }
```

**14d. refund-item** (admin). Refund one item of a delivered, paid order (missing or damaged). The server computes the amount (price × qty) and where it goes: back to the card/UPI while the online part still covers it, otherwise (COD, wallet-paid, online part used up) to the FreshKart wallet at once. Original-method refunds stay `pending` until Razorpay's `refund.processed` webhook; if Razorpay refuses, the refund is marked `failed`, nothing moved, and the call returns 502 so the admin can try again.

```bash
curl -s "$URL/refund-item" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"order_item_id":"<uuid>","qty":1,"reason":"Missing from the bag"}'
# { "id": "...", "amount_paise": 4000, "destination": "wallet", "status": "processed", "item_name": "Tomato", "public_id": "FK-20482", ... }
# 409 NOT_REFUNDABLE (not delivered / not paid), QTY_TOO_HIGH, REFUND_TOO_HIGH; 502 PAYMENT_PROVIDER
```

**14e. refund-sweep** (internal; cron every 10 minutes through `public.call_edge_function`, `verify_jwt = false`, `x-internal-secret`). `refundPayment` retries twice itself on 429, 5xx or no answer (never on a 4xx) and, after a 5xx/no answer, looks for the refund by its `receipt` (`o:<order id>` / `i:<item refund id>`) before trying again. Whatever still fails leaves a cancelled order `refund_pending` with no `orders.razorpay_refund_id`; the sweep picks those up once they are 5 minutes old, reads Razorpay's refunds for the payment first (an existing one is stored, never repeated), otherwise refunds the online part and stores the id. Failed item refunds are not swept; the admin retries them from Orders.

```bash
curl -s "$URL/refund-sweep" -H "x-internal-secret: $INTERNAL_WEBHOOK_SECRET" -d '{}'
# { "checked": 2, "started": 1, "found": 1, "failed": 0 }
```

**15. weather-check** (optional, internal; cron calls it every 15 minutes through `public.call_edge_function`)

Reads Open-Meteo for the service area (`service_status.latitude/longitude`; no location set means it does nothing). When it is raining
(`WEATHER_RAIN_MM`, default 1 mm) while the shop is in normal mode it writes a pending `rain_suggestions` row. An admin answers it with
`service-status` and `suggestion_id` (rain confirms it, any other mode dismisses it). With `WEATHER_AUTO=true` it switches rain mode on
itself and off again when the rain stops, but only if it was the one that switched it on.

```bash
curl -s "$URL/weather-check" -H "x-internal-secret: $INTERNAL_WEBHOOK_SECRET" -d '{}'
# { "action": "suggested" | "auto_enabled" | "auto_cleared" | "pending_exists" | "disabled" | "none", "rain_mm": 4.2 }
curl -s "$URL/service-status" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json"   -d '{"mode":"rain","suggestion_id":"<uuid>"}'
```

## Error codes

`UNAUTHORIZED` 401, `FORBIDDEN` 403, `VALIDATION` 400, `METHOD_NOT_ALLOWED` 405, `INTERNAL` 500, and per function: `CART_EMPTY`, `CART_UNAVAILABLE`, `OUT_OF_STOCK`, `PRICE_CHANGED`, `SLOT_UNAVAILABLE`, `SLOT_FULL`, `INSTANT_UNAVAILABLE`, `COUPON_*` (`INVALID`, `NOT_STARTED`, `EXPIRED`, `MIN_SUBTOTAL`, `EXHAUSTED`, `USER_LIMIT`, `FIRST_ORDER`), `ORDER_NOT_FOUND`, `NOT_CANCELLABLE`, `STATUS_CONFLICT`, `PAYMENT_PENDING`, `RIDER_REQUIRED`, `BAD_SIGNATURE`, `PAYMENT_PROVIDER` 502, `INVOICE_UNAVAILABLE`, `WEATHER_UNAVAILABLE` 502, `PRODUCT_NOT_FOUND` 404, `PRODUCT_EXISTS` 409, `CATEGORY_NOT_FOUND`, `PRODUCT_IN_USE` 409, `COUPON_EXISTS` 409, `COUPON_NOT_FOUND` 404, `UPDATE_FAILED` 500, `ITEM_NOT_FOUND` 404, `NOT_REFUNDABLE` 409, `QTY_TOO_HIGH` 409, `REFUND_TOO_HIGH` 409.
