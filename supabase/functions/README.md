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
| `invoice.ts`, `support.ts` | PDF invoice (pdf-lib); support reply provider interface |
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

**5. razorpay-webhook** (set in the Razorpay dashboard: `payment.captured`, `payment.failed`, `refund.processed`; secret = `RAZORPAY_WEBHOOK_SECRET`)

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

**12. support-chat** (omit `thread_id` to start one; `order_id` optional)

```bash
curl -s "$URL/support-chat" "${H[@]}" -d '{"message":"Where is my order?","order_id":"<uuid>"}'
# { "thread_id": "...", "messages": [{ "sender": "user", ... }, { "sender": "agent", "body": "Your order FK-20482 is out for delivery. ..." }] }
```

To use an LLM, build the handler with your own provider: `makeHandler({ reply: async ({ message, order }) => '...' })` in `support-chat/handler.ts`.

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

`UNAUTHORIZED` 401, `FORBIDDEN` 403, `VALIDATION` 400, `METHOD_NOT_ALLOWED` 405, `INTERNAL` 500, and per function: `CART_EMPTY`, `CART_UNAVAILABLE`, `OUT_OF_STOCK`, `PRICE_CHANGED`, `SLOT_UNAVAILABLE`, `SLOT_FULL`, `COUPON_*` (`INVALID`, `NOT_STARTED`, `EXPIRED`, `MIN_SUBTOTAL`, `EXHAUSTED`, `USER_LIMIT`, `FIRST_ORDER`), `ORDER_NOT_FOUND`, `NOT_CANCELLABLE`, `STATUS_CONFLICT`, `PAYMENT_PENDING`, `RIDER_REQUIRED`, `BAD_SIGNATURE`, `PAYMENT_PROVIDER` 502, `INVOICE_UNAVAILABLE`, `WEATHER_UNAVAILABLE` 502.
