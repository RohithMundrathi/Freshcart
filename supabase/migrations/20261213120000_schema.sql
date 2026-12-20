-- Core schema. Money is integer paise. RLS is enabled in the next migration (20261213120100_rls.sql).

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tag text not null default 'Home',
  name text not null,
  line1 text not null,
  line2 text,
  city text not null,
  pincode text not null,
  phone text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.addresses (user_id);

create table public.categories (
  id text primary key,
  label text not null,
  art text,
  tint text,
  sort int not null default 0
);

create table public.products (
  id text primary key,
  name text not null,
  art text,
  tint text,
  unit text not null,
  price_paise int not null check (price_paise >= 0),
  mrp_paise int not null check (mrp_paise >= 0),
  stock int not null default 0 check (stock >= 0),
  organic boolean not null default false,
  fresh boolean not null default false,
  popularity int not null default 0,
  tags text[] not null default '{}',
  origin text,
  description text,
  quality text[] not null default '{}',
  rating numeric(2, 1) not null default 0,
  review_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.product_categories (
  product_id text not null references public.products (id) on delete cascade,
  category_id text not null references public.categories (id) on delete cascade,
  primary key (product_id, category_id)
);
create index on public.product_categories (category_id);

create sequence public.order_number_seq start 20482;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique default ('FK-' || nextval('public.order_number_seq')),
  user_id uuid not null references auth.users (id) on delete restrict,
  status text not null default 'placed'
    check (status in ('placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered', 'cancelled')),
  address jsonb not null,
  slot_label text not null,
  slot_date date not null,
  payment_method text not null,
  subtotal_paise int not null,
  discount_paise int not null default 0,
  delivery_paise int not null default 0,
  handling_paise int not null default 0,
  rain_paise int not null default 0,
  total_paise int not null,
  coupon_code text,
  cancel_reason text,
  placed_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index on public.orders (user_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id text references public.products (id) on delete set null,
  name text not null,
  unit text not null,
  price_paise int not null,
  qty int not null check (qty > 0)
);
create index on public.order_items (order_id);
create index on public.order_items (product_id);

create table public.rider_locations (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  recorded_at timestamptz not null default now()
);
create index on public.rider_locations (order_id, recorded_at desc);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text,
  rating int not null check (rating between 1 and 5),
  body text,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create table public.wishlist_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.cart_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  qty int not null check (qty > 0),
  primary key (user_id, product_id)
);

create table public.coupons (
  code text primary key,
  title text not null,
  detail text not null,
  type text not null check (type in ('pct', 'flat', 'delivery')),
  value int not null default 0,
  cap_paise int,
  min_paise int not null default 0,
  first_order_only boolean not null default false,
  active boolean not null default true
);

create table public.delivery_slots (
  id text primary key,
  label text not null,
  note text,
  cutoff_hour int not null check (cutoff_hour between 0 and 23),
  sort int not null default 0
);

-- Single-row tables: the boolean primary key can only ever be true.
create table public.service_status (
  id boolean primary key default true check (id),
  mode text not null default 'normal' check (mode in ('normal', 'rain', 'closed')),
  rain_area text,
  rain_eta text,
  rain_delay text,
  updated_at timestamptz not null default now()
);

create table public.app_settings (
  id boolean primary key default true check (id),
  opens_at time not null default '06:00',
  closes_at time not null default '23:00',
  delivery_fee_paise int not null default 2500,
  free_above_paise int not null default 29900,
  handling_fee_paise int not null default 500,
  rain_fee_paise int not null default 2000
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  question text not null,
  answer text not null,
  sort int not null default 0
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('order', 'offer', 'arrival', 'delivery')),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);
create index on public.support_threads (user_id);

-- user_id is the thread owner, repeated here so the owner policy needs no join.
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.support_threads (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  sender text not null check (sender in ('user', 'agent')),
  body text not null,
  created_at timestamptz not null default now()
);
create index on public.support_messages (thread_id);
create index on public.support_messages (user_id);
