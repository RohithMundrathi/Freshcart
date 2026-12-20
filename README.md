FreshKart is a premium vegetable and grocery delivery app for Android and iOS. The system is neutral-first and calm — off-white grounds, white cards with hairline borders, one confident green — so the produce is always the most colourful thing on screen. It adapts the component philosophy of the Astryx design system (opinionated foundations, flexible patterns, built-in spacing and dark mode, accessible by default) to a mobile shopping experience.

Load `tokens.css`, `components/bundle.css`, React 18 and `components/bundle.js`; everything is on `window.FreshKart`. Wrap any UI in an element with class `fk-root` (and `data-theme="dark"` for dark mode).

## Content fundamentals

- **Voice:** warm, brief, local. Speak to the customer as "you"; FreshKart is "we". "We pick up every morning from partner farms near your city."
- **Casing:** sentence case for titles, tabs and most buttons; the core commerce CTAs keep title case — Add to Cart, Buy Now, Place Order, Shop Now. Badges and eyebrows are UPPERCASE via the `overline` style, never typed in caps.
- **Buttons are verbs**, 1–3 words: "Get OTP", "Apply", "Place Order", "Track order", "Reorder". Put the amount in the label when money moves: "Pay ₹250".
- **Money:** always `₹` with Indian digit grouping (`₹1,240`), no decimals; units after a slash: `₹40/kg`, `₹20/bunch`, `₹35/500 g`. Use `F.product.formatINR`.
- **Errors say what to do next:** "Add ₹49 more to use FRESH30", "Enter a valid 10-digit mobile number". Never "Invalid input".
- **Empty states** name the situation and offer one action: "Your cart is empty · Start shopping".
- No emoji in UI copy. Greetings use the first name: "Good Morning, Bhargav!"

## Visual foundations

**Colour.** Ground is `bg` (Off White); cards and bars are `surface` with a 1px `border` and `shadow-sm`. `brand` (Fresh Green) is reserved for primary actions, active navigation, selection and prices that need emphasis — never full-screen backgrounds; the one green block per screen is the promo banner or the primary CTA. `brand-subtle` (Mint) marks selected chips, Organic badges and soft highlights. `accent` (Warm Yellow) is for ratings and time-boxed deals. `error` is for discount badges, cart counts and invalid borders; error *text* uses `error-ink`.
- Body text `ink`; secondary text `ink-muted`. The brief's grey `ink-subtle` (#7A8580) is 3.8:1 on white — use it only for placeholders, struck-through MRP beside a darker price, and inactive icons.
- `brand` text sits on `surface` (4.7:1); on `bg` use `brand-strong` for text under 16px semibold.
- Text on fills uses the matching `on-…` token (`on-brand`, `on-accent`, `on-error`). Dark mode lightens `brand`, so `on-brand` flips to near-black there.
- Produce tiles use the tint that matches the item's colour family: `tile-red`, `tile-orange`, `tile-green`, `tile-cream`, or neutral `tile`.

**Type.** One family, Figtree (400–800), with tabular numerals for prices. `display` for splash/onboarding headlines and the promo title; `title-lg` for screen titles and the greeting; `title` for section headers and sheets; `subtitle` for card and list titles; `body` for paragraphs; `body-sm` for secondary lines; `label` for buttons, chips, tabs; `caption` for metadata and nav labels; `overline` for badges; `price` / `price-lg` for money. Inputs are 16px so iOS never zooms.

**Spacing & layout.** 8-point system: screen gutters `space-2` (16px), card padding `space-2`, grid gutters `space-1-5` (12px), gaps between home sections `space-3` (24px). Product lists are a 2-column grid (`fk-grid2`) or a 164px horizontal rail — never three columns on a phone. Design and verify at 360, 390 and 430px widths.

**Shape.** `radius-sm` (8) badges, chips on cards and stepper; `radius-md` (12) buttons, inputs, search; `radius-lg` (16) cards; `radius-xl` (20) banners, sheets, dialogs; `radius-full` pills, category circles, avatars.

**Elevation.** Borders do the separating; shadows are quiet. `shadow-sm` on resting cards, `shadow-md` on the floating cart, bottom nav and sticky footers, `shadow-lg` only on sheets, dialogs and toasts. No gradients except the skeleton shimmer.

**Touch & safe areas.** Every tappable target is at least `touch-min` (44px); buttons and inputs are `control-h` (48px), compact card controls `control-h-sm` (36px). The bottom nav is `nav-h` plus `--fk-safe-bottom`; the status bar reserves `--fk-safe-top`. Screens add bottom padding so the nav and floating cart never cover the last row.

**States.** Focus: 2px solid `focus` ring, 2px offset, on everything interactive. Pressed: buttons scale to 0.98. Selected: `brand` ring or fill, never colour alone — chips also change fill, radios fill, nav adds a pill. Disabled: 45% opacity. Loading: spinner in the button or `Skeleton` blocks shaped like the content.

**Motion.** Quick and quiet. `duration-fast` (120ms) for press and toggles, `duration-base` (220ms) for screen transitions (24px slide + fade forward/back, fade between tabs), sheets and toasts, `duration-slow` (360ms) for the splash logo and timeline fills. One playful moment: the quantity value pops when it changes. Respect `prefers-reduced-motion`.

## Iconography

FreshKart's own line icon set (`Icon`): 24px grid, 1.75px stroke (2.1 when active), round caps and joins, drawn in `currentColor`. 20px default, 22px in the nav and app bars, 16px inline. Only `heart-fill` and `star-fill` are solid. Icons accompany text; an icon-only button always gets an `aria-label`.

Imagery is original flat produce illustration (`ProduceArt`, the **Produce** asset group) rather than photography, so every screen renders offline and consistently. Swap in real product photography later behind the same `ProduceArt` slot (square, centred, soft tinted tile). Third-party payment apps are shown as two-letter monogram tiles (GP, Pe) — replace them with the official marks only under those brands' guidelines.

## Components

25 shopping widgets — PrimaryButton, SecondaryButton, ProductCard, CategoryCard, SearchBar, PriceTag, DiscountBadge, OrganicBadge, QuantityStepper, BottomNav, LocationSelector, FilterSheet, SortDropdown, CouponInput, DeliverySlotSelector, PaymentOption, OrderTimeline, EmptyState, Skeleton, Toast, ConfirmDialog, ImageCarousel, Rating, AddressCard, FloatingCartSummary — built on foundations (Icon, ProduceArt, Logo, Chip, TextField, Tabs, Switch, AppBar, Sheet, PhoneFrame). Widgets are presentational: they take data and callbacks as props and own no business state. Read each card's guidelines before use.

The **App** page is the complete interactive prototype of all 14 screens; **Screens** shows them side by side.

## Architecture

The bundle is built from `components/src/`, layered so the UI never touches sample data directly:

| Layer | Path | Holds |
| --- | --- | --- |
| Theme & tokens | `tokens.json` → `tokens.css`, `src/styles/base.css` | colours per theme, type, spacing, radius, shadow, motion, sizes |
| Components | `src/components/` | the widgets above (`commerce`, `flow`, `feedback`, `primitives`, `Icon`) |
| Screens | `src/screens/` | `entry` (Splash, Onboarding, Login), `shop` (Home, Listing, Details, Wishlist), `orders` (Cart, Checkout, Tracking, My Orders), `account` (Profile, Notifications, Support) |
| Navigation | `src/navigation/navigator.jsx` | stack + tab navigator, route table, transitions |
| Models | `src/models/product.js` | price/discount/unit/stock helpers, query + sort |
| State | `src/state/store.jsx` | cart, wishlist, user, orders and UI slices; hooks `useCart`, `useWishlist`, `useUser`, `useOrders`, `useUI`, `useToast` |
| API | `src/api/client.js` | `api.catalog`, `api.auth`, `api.coupons`, `api.orders`, `api.support` — mocked with latency today; call `configureApi({ baseUrl })` and swap each body for `http()` to go live |
| Sample data | `src/data/catalog.js`, `src/data/art.js` | products, categories, coupons, slots, orders, notifications; produce art |

Rules for building screens: compose existing widgets before writing new UI; read and change state only through the hooks; fetch only through `api`; put new copy and data in `data/`, never inline in a widget.

## Admin web app

`freshkart-admin/` is the staff console (Next.js 15, Supabase). It has its own `package.json`, `CLAUDE.md` and env file; the mobile app's `tsconfig.json` and Metro config ignore it.

- Run: `cd freshkart-admin && npm install && npm run dev` (copy `.env.example` to `.env.local` first).
- Deploy: on Vercel set **Root Directory** to `freshkart-admin` and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
