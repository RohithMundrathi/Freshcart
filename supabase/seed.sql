-- Generated from design-system/components/src/data/catalog.js. Money in paise. Loaded by `supabase db reset`.

insert into public.categories (id, label, art, tint, sort) values
  ('vegetables', 'Vegetables', 'basket', 'green', 0),
  ('fruits', 'Fruits', 'apple', 'red', 1),
  ('leafy', 'Leafy Greens', 'spinach', 'green', 2),
  ('root', 'Root Veg', 'carrot', 'orange', 3),
  ('organic', 'Organic', 'organic', 'green', 4),
  ('essentials', 'Daily Essentials', 'essentials', 'cream', 5);

insert into public.products (id, name, art, tint, unit, price_paise, mrp_paise, stock, organic, fresh, popularity, tags, origin, description, quality, rating, review_count, image_paths) values
  ('tomato', 'Tomato', 'tomato', 'red', 'kg', 4000, 5200, 42, false, true, 98, array['bestseller', 'deal']::text[], 'Nashik, Maharashtra', 'Plump, vine-ripened desi tomatoes with a bright tang — ideal for curries, chutneys and salads.', array['Hand-picked within 24 hrs', 'Sorted for firmness', 'No artificial ripening']::text[], 4.6, 1284, array['tomato.svg']::text[]),
  ('potato', 'Potato', 'potato', 'orange', 'kg', 3000, 3600, 120, false, true, 96, array['bestseller']::text[], 'Agra, Uttar Pradesh', 'Everyday potatoes with a firm, floury bite. Great for sabzi, fries and parathas.', array['Cold-store free', 'Washed & graded', 'Low sprouting']::text[], 4.5, 2102, array['potato.svg']::text[]),
  ('onion', 'Onion', 'onion', 'red', 'kg', 4500, 5000, 86, false, true, 95, array['bestseller']::text[], 'Lasalgaon, Maharashtra', 'Medium-sized red onions with crisp layers and a sharp, sweet finish.', array['Sun-cured skins', 'Graded by size', 'Dry-stored']::text[], 4.4, 1890, array['onion.svg']::text[]),
  ('carrot', 'Carrot', 'carrot', 'orange', 'kg', 6000, 7500, 6, true, true, 82, array['arrival', 'deal']::text[], 'Ooty, Tamil Nadu', 'Sweet, crunchy hill carrots grown without synthetic pesticides.', array['Certified organic', 'Harvested this week', 'Washed in RO water']::text[], 4.7, 642, array['carrot.svg']::text[]),
  ('cucumber', 'Cucumber', 'cucumber', 'green', 'kg', 3500, 4000, 54, false, true, 70, array['arrival']::text[], 'Kolar, Karnataka', 'Cool, seedless-style cucumbers with thin skin — slice straight into raita.', array['Firm & crisp', 'Never waxed', 'Picked at peak']::text[], 4.3, 418, array['cucumber.svg']::text[]),
  ('spinach', 'Spinach', 'spinach', 'green', 'bunch', 2000, 2500, 30, true, true, 78, array['arrival']::text[], 'Pune, Maharashtra', 'Tender palak leaves, bunched at dawn and kept chilled till your door.', array['Certified organic', 'Triple washed', 'Cold-chain delivered']::text[], 4.5, 731, array['spinach.svg']::text[]),
  ('chilli', 'Green Chilli', 'chilli', 'green', 'kg', 5000, 6000, 40, false, true, 74, array['deal']::text[], 'Guntur, Andhra Pradesh', 'Glossy, medium-hot green chillies that bring clean heat to tadkas.', array['Stem-on for freshness', 'Graded for heat', 'No blemishes']::text[], 4.2, 356, array['chilli.svg']::text[]),
  ('cauliflower', 'Cauliflower', 'cauliflower', 'cream', 'piece', 4000, 4800, 18, false, true, 72, array['bestseller']::text[], 'Shimla, Himachal Pradesh', 'Tight, creamy-white florets with fresh green jacket leaves. ~600–800 g each.', array['Compact heads', 'Insect-checked', 'Trimmed leaves']::text[], 4.4, 512, array['cauliflower.svg']::text[]),
  ('capsicum', 'Capsicum', 'capsicum', 'green', 'kg', 6000, 7000, 0, false, true, 66, array[]::text[], 'Bengaluru Rural, Karnataka', 'Thick-walled green bell peppers — crunchy in stir-fries, mild in curries.', array['Thick walls', 'Glossy skin', 'Polyhouse grown']::text[], 4.5, 389, array['capsicum.svg']::text[]),
  ('broccoli', 'Broccoli', 'broccoli', 'green', 'piece', 12000, 16000, 9, true, true, 80, array['deal', 'arrival']::text[], 'Nilgiris, Tamil Nadu', 'Deep-green crowns with tight buds and tender stems. ~350 g each.', array['Certified organic', 'Vacuum-cooled', 'Crown-trimmed']::text[], 4.8, 268, array['broccoli.svg']::text[]),
  ('apple', 'Shimla Apple', 'apple', 'red', 'kg', 18000, 22000, 25, false, true, 88, array['bestseller', 'deal']::text[], 'Shimla, Himachal Pradesh', 'Crisp, juicy apples with a sweet-tart bite, straight from orchard co-ops.', array['Orchard-direct', 'No wax coating', 'Hand-sorted']::text[], 4.6, 902, array['apple.svg']::text[]),
  ('banana', 'Robusta Banana', 'banana', 'orange', 'dozen', 6000, 6600, 60, false, true, 90, array['bestseller']::text[], 'Jalgaon, Maharashtra', 'Naturally ripened bananas — creamy, sweet and ready to eat in 1–2 days.', array['Carbide-free ripening', 'Even yellow', 'Bunch-cut']::text[], 4.4, 1120, array['banana.svg']::text[]),
  ('lemon', 'Lemon', 'lemon', 'orange', '250g', 3000, 4000, 70, false, true, 76, array['deal']::text[], 'Vijayawada, Andhra Pradesh', 'Thin-skinned, extra-juicy lemons. About 5–6 per pack.', array['High juice content', 'Thin skin', 'Graded size']::text[], 4.3, 455, array['lemon.svg']::text[]),
  ('beetroot', 'Beetroot', 'beetroot', 'red', '500g', 3500, 4200, 22, true, false, 60, array['arrival']::text[], 'Ooty, Tamil Nadu', 'Earthy, deep-ruby beets — roast, juice or grate into salads.', array['Certified organic', 'Leaves trimmed', 'Firm roots']::text[], 4.4, 214, array['beetroot.svg']::text[]),
  ('coriander', 'Coriander', 'coriander', 'green', 'bunch', 1500, 2000, 48, false, true, 84, array['bestseller']::text[], 'Nashik, Maharashtra', 'Fragrant dhaniya with roots on, to stay fresh for longer.', array['Roots-on', 'Washed', 'Chilled packing']::text[], 4.5, 980, array['coriander.svg']::text[]);

insert into public.product_categories (product_id, category_id) values
  ('tomato', 'vegetables'),
  ('potato', 'vegetables'),
  ('potato', 'root'),
  ('onion', 'vegetables'),
  ('onion', 'root'),
  ('carrot', 'vegetables'),
  ('carrot', 'root'),
  ('cucumber', 'vegetables'),
  ('spinach', 'vegetables'),
  ('spinach', 'leafy'),
  ('chilli', 'vegetables'),
  ('cauliflower', 'vegetables'),
  ('capsicum', 'vegetables'),
  ('broccoli', 'vegetables'),
  ('broccoli', 'organic'),
  ('apple', 'fruits'),
  ('banana', 'fruits'),
  ('lemon', 'fruits'),
  ('lemon', 'essentials'),
  ('beetroot', 'vegetables'),
  ('beetroot', 'root'),
  ('coriander', 'leafy'),
  ('coriander', 'essentials');

-- pct: value is a percent; flat: value is paise; delivery: waives the delivery fee.
insert into public.coupons (code, title, detail, type, value, cap_paise, min_paise, first_order_only) values
  ('FRESH30', '30% off up to ₹100', 'On orders above ₹199', 'pct', 30, 10000, 19900, false),
  ('WELCOME50', 'Flat ₹50 off', 'First order above ₹149', 'flat', 5000, null, 14900, true),
  ('FREEDEL', 'Free delivery', 'No minimum', 'delivery', 0, null, 0, false);

insert into public.delivery_slots (id, label, note, cutoff_hour, sort) values
  ('s1', '7 – 9 AM', 'Early morning', 7, 0),
  ('s2', '9 – 11 AM', 'Morning', 9, 1),
  ('s3', '12 – 2 PM', 'Afternoon', 12, 2),
  ('s4', '4 – 6 PM', 'Evening', 16, 3),
  ('s5', '6 – 8 PM', 'Evening', 18, 4),
  ('s6', '8 – 10 PM', 'Night', 20, 5);

insert into public.service_status (mode, opens_at, closes_at, last_order_at, rain_area, rain_eta, rain_delay)
values ('normal', '06:00', '23:00', '21:30', 'Banjara Hills', '35–45 min', '15–20 min');

insert into public.app_settings (delivery_fee_paise, free_above_paise, handling_fee_paise, rain_fee_paise)
values (2500, 29900, 500, 2000);

insert into public.faqs (topic, question, answer, sort) values
  ('delivery', 'When will my order arrive?', 'Orders arrive in the slot you chose at checkout. You can track live progress from Orders → Track.', 0),
  ('refund', 'How do refunds work?', 'Refunds for missing or damaged items go back to your original payment method within 2–4 hours (UPI) or 3–5 days (cards).', 1),
  ('order', 'Can I change items after ordering?', 'Yes — until the order is packed. Open the order and tap Modify items.', 2),
  ('quality', 'What if produce isn’t fresh?', 'Report it within 24 hours with a photo and we’ll refund or replace it, no questions asked.', 3);

insert into public.riders (name, rating, vehicle, phone, deliveries)
values ('Ravi Kumar', 4.9, 'TS 09 EK 4821', '+91 90000 12345', 1840);

-- Demo reviews (no account behind them) on Tomato.
insert into public.reviews (product_id, user_id, author_name, rating, body, created_at) values
  ('tomato', null, 'Ananya S.', 5, 'Firm, bright and lasted the whole week in the fridge. Better than my local market.', now() - interval '2 days'),
  ('tomato', null, 'Karthik M.', 4, 'Good quality. One or two were slightly soft but replacement was instant.', now() - interval '7 days'),
  ('tomato', null, 'Priya R.', 5, 'Love that I can see which farm it comes from. Tastes properly fresh.', now() - interval '14 days');

-- Coupon limits that catalog.js does not model.
update public.coupons set per_user_limit = 1 where code = 'WELCOME50';

-- Local dev only: lets new notifications reach the send-push function (see migration 20261213120500_orders_ops.sql).
-- Hosted projects set their own values once. The secret must equal INTERNAL_WEBHOOK_SECRET in supabase/.env.local.
alter database postgres set app.functions_url = 'http://host.docker.internal:54321/functions/v1';
alter database postgres set app.internal_secret = 'local-dev-internal-secret';

-- Service area centre for weather-check (Banjara Hills). Hosted projects set their own.
update public.service_status set latitude = 17.4126, longitude = 78.4482;
