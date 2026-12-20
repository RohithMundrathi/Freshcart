# FreshKart Design System

Single-file export of the FreshKart design system: brand rules, tokens, components and animations. Give this file to Claude Code (put it at the project root and reference it from CLAUDE.md). The full source (tokens.json, fonts, components, Lottie files) is in the accompanying zip.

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

**Motion.** Quick and quiet. Lottie animations mark the moments that matter (see Lottie below); everything else is CSS transitions. `duration-fast` (120ms) for press and toggles, `duration-base` (220ms) for screen transitions (24px slide + fade forward/back, fade between tabs), sheets and toasts, `duration-slow` (360ms) for the splash logo and timeline fills. One playful moment: the quantity value pops when it changes. Respect `prefers-reduced-motion`.

## Service modes

The app runs in one of three conditions, held in `useUI().service` and switched by the backend (`FreshKartApp service=` in prototypes): `normal`, `rain` and `closed`. Every screen reads it; nothing hard-codes a condition.

- **Rain mode** — heavy rain in the delivery area. Home shows a `ServiceBanner mode="rain"` under the search bar (with `RainEffect`), the location ETA changes to the rain ETA in `rain-ink`, and a **Rain fee** line (₹20, named as going 100% to the delivery partner) is added to every bill. Cart, checkout and tracking carry a `note` explaining the delay. The banner opens the **Rain Mode** screen: what changes, the fee, packing, and a "tell me when it clears" toggle. Use the `rain` family (`rain`, `on-rain`, `rain-subtle`, `rain-ink`) only for this mode — never for general info.
- **Shop closed** — outside store hours (6:00 AM – 11:00 PM). Home shows `ServiceBanner mode="closed"` with a live "Opens in" countdown pill; the **Shop Closed** screen leads with a `night` hero, the reopening countdown, the earliest pre-order slot, the saved cart and a notify-me toggle. Checkout disables today's slots, defaults to the first morning slot and relabels the CTA **Pre-order**. Shopping stays open — closed never blocks browsing or adding to cart.
- Copy for both is calm and practical: say what changed, by how much, and what the customer can do now. Never alarm, never apologise twice.

## Lottie animations

Nine original Lottie files (Animations asset group, 200×200, 60 fps) played by `LottieAnimation`:

- **Dashboard:** `basket-bounce` loops in the Home promo banner. `add-to-cart` bursts once on the floating cart when the count goes up.
- **Ordering:** `loader-leaf` while the order is being placed, then `order-placed` on the Order Placed screen (plays once and holds).
- **Delivery:** the tracking card swaps by status: `loader-leaf` (Placed), `order-packing` (Confirmed, Packed), `delivery-scooter` (Out for Delivery), `delivered` (Delivered, once).
- **States:** `rain-cloud` in the Rain Mode hero, `empty-cart` in the empty cart.

Rules: one animation per view, never behind text, sized 44px (inline) to 220px (success hero). The ink parts follow the container's CSS `color`, so set `color` instead of editing the files. Under reduced motion they show a still frame. Celebrate only real outcomes (order placed, delivered): no confetti for routine taps.

## Iconography

FreshKart's own line icon set (`Icon`): 24px grid, 1.75px stroke (2.1 when active), round caps and joins, drawn in `currentColor`. 20px default, 22px in the nav and app bars, 16px inline. Only `heart-fill` and `star-fill` are solid. Icons accompany text; an icon-only button always gets an `aria-label`.

Imagery is original flat produce illustration (`ProduceArt`, the **Produce** asset group) rather than photography, so every screen renders offline and consistently. Swap in real product photography later behind the same `ProduceArt` slot (square, centred, soft tinted tile). Third-party payment apps are shown as two-letter monogram tiles (GP, Pe) — replace them with the official marks only under those brands' guidelines. The "Continue with Google" button uses a plain G monogram; use Google's official sign-in button asset in production.

## Components

25 shopping widgets — PrimaryButton, SecondaryButton, ProductCard, CategoryCard, SearchBar, PriceTag, DiscountBadge, OrganicBadge, QuantityStepper, BottomNav, LocationSelector, FilterSheet, SortDropdown, CouponInput, DeliverySlotSelector, PaymentOption, OrderTimeline, EmptyState, Skeleton, Toast, ConfirmDialog, ImageCarousel, Rating, AddressCard, FloatingCartSummary — built on foundations (Icon, ProduceArt, Logo, Chip, TextField, Tabs, Switch, AppBar, Sheet, PhoneFrame). Widgets are presentational: they take data and callbacks as props and own no business state. Read each card's guidelines before use.

Two service-mode widgets — ServiceBanner and RainEffect — cover rain mode and shop closed, and LottieAnimation plays the motion set.

The **App** page is the complete interactive prototype (with a Conditions switch for Normal / Rain / Closed); **Screens** shows every screen side by side, including 15 Rain Mode, 16 Shop Closed and 17 Order Placed.

## Architecture

The bundle is built from `components/src/`, layered so the UI never touches sample data directly:

| Layer | Path | Holds |
| --- | --- | --- |
| Theme & tokens | `tokens.json` → `tokens.css`, `src/styles/base.css` | colours per theme, type, spacing, radius, shadow, motion, sizes |
| Components | `src/components/` | the widgets above (`commerce`, `flow`, `feedback`, `primitives`, `Icon`) |
| Screens | `src/screens/` | `entry` (Splash, Onboarding, Login), `shop` (Home, Listing, Details, Wishlist), `orders` (Cart, Checkout, Tracking, My Orders), `account` (Profile, Notifications, Support), `service` (Rain Mode, Shop Closed) |
| Navigation | `src/navigation/navigator.jsx` | stack + tab navigator, route table, transitions |
| Models | `src/models/product.js` | price/discount/unit/stock helpers, query + sort |
| State | `src/state/store.jsx` | cart, wishlist, user, orders and UI slices (UI holds `theme` and `service`); hooks `useCart`, `useWishlist`, `useUser`, `useOrders`, `useUI`, `useToast` |
| API | `src/api/client.js` | `api.catalog`, `api.auth`, `api.coupons`, `api.orders`, `api.support` — mocked with latency today; call `configureApi({ baseUrl })` and swap each body for `http()` to go live |
| Sample data | `src/data/catalog.js`, `src/data/art.js`, `src/data/lottie/*.json` (generated by `tools/lottie.mjs`) | products, categories, coupons, slots, orders, notifications, `SERVICE` (store hours, rain ETA/fee, reopening); produce art |

Rules for building screens: compose existing widgets before writing new UI; read and change state only through the hooks; fetch only through `api`; put new copy and data in `data/`, never inline in a widget.

## Tokens

### Colours (light / dark)

| Token | Light | Dark | Usage |
|---|---|---|---|
| `bg` | `#f8faf8` | `#0e1311` | App/page background behind cards (Off White). Never put cards of the same colour on it without a border. |
| `surface` | `#ffffff` | `#161c19` | Cards, app bars, inputs, bottom navigation. |
| `surface-sunken` | `#f1f4f2` | `#1c2420` | Recessed wells: search field fill, stepper track, skeleton base, segmented control track. |
| `surface-raised` | `#ffffff` | `#1f2824` | Bottom sheets, dialogs, menus and toasts — always with shadow-lg. |
| `tile` | `#f2f6f3` | `#1d2622` | Neutral backdrop behind produce illustrations in product cards. |
| `border` | `#e3e8e5` | `#2a3430` | Default 1px hairline on cards, inputs and dividers (decorative, not a control boundary). |
| `border-strong` | `#8c9792` | `#5d6a64` | Control boundaries that must be seen: radio/checkbox rings, unselected input outline on focusable fields (3:1 on surface). |
| `ink` | `#202a25` | `#eef3f0` | Primary text (Dark Charcoal) on bg, surface, surface-sunken, surface-raised, tile. |
| `ink-muted` | `#5b6661` | `#a9b5af` | Secondary text — metadata, captions, helper text — on bg, surface, surface-sunken. Passes 4.5:1. |
| `ink-subtle` | `#7a8580` | `#7f8b86` | Brand Grey from the brief. 3.7:1 on surface: use ONLY for placeholders, strikethrough original prices at 13px+ beside a darker price, and inactive icons (3:1). Never for essential body copy. |
| `brand` | `#16845b` | `#3dbe86` | Fresh Green. Primary buttons, active nav, links, selected states, price emphasis. Text on it uses on-brand. |
| `brand-strong` | `#0f6b49` | `#5acf9c` | Pressed/hover state of brand fills; brand-coloured text on mint (brand-subtle). |
| `on-brand` | `#ffffff` | `#04170e` | Text and icons on brand and brand-strong fills. |
| `brand-subtle` | `#ddf5e8` | `#143a2b` | Mint Green. Selected chips, organic badge fill, soft highlights, promo backdrops. Use sparingly — never whole screens. |
| `brand-ink` | `#0e5a3e` | `#8fe3bc` | Text and icons on brand-subtle (organic badge, selected chip label). |
| `accent` | `#f4c95d` | `#f4c95d` | Warm Yellow. Ratings stars, deal highlights, the promo banner sun. Text on it uses on-accent. |
| `on-accent` | `#3a2a00` | `#3a2a00` | Text on accent fills (deal ribbons). |
| `accent-subtle` | `#fdf3d6` | `#3a3018` | Soft yellow fill for warning toasts and "few left" stock notes. |
| `accent-ink` | `#7a5800` | `#f4d488` | Text on accent-subtle; warning copy. |
| `error` | `#e45858` | `#ff7b7b` | Soft Red from the brief. Error icons, invalid input borders, discount badge fill (dark text: on-error). Not for small text on white (3.6:1) — use error-ink. |
| `on-error` | `#2b0606` | `#2b0606` | Text on error fills (discount badge, cart count badge). |
| `error-subtle` | `#fde8e8` | `#3d1c1c` | Error toast / inline error background. |
| `error-ink` | `#b3373a` | `#ff9f9f` | Error and destructive text on surface, bg and error-subtle. |
| `info` | `#2f6fd0` | `#7fb0ff` | Informational icons and links in notifications (order updates). |
| `info-subtle` | `#e6effc` | `#1a2a44` | Info notification icon wells. |
| `rain` | `#2b4c6f` | `#8db6e3` | Rain mode only: rain banner fill, rain-fee and delay markers. Text on it uses on-rain. |
| `on-rain` | `#ffffff` | `#0b1622` | Text and icons on rain fills. |
| `rain-subtle` | `#e6eef7` | `#18263a` | Rain mode notes in cart, checkout and tracking; rain illustration wells. |
| `rain-ink` | `#1f3d5c` | `#b8d4f2` | Text and icons on rain-subtle; rain-fee line in bills on surface. |
| `night` | `#22303f` | `#1a2531` | Shop-closed hero and closed banner fill. Text on it uses on-night. |
| `on-night` | `#eef3f8` | `#eef3f8` | Text on night fills (closed hero, closed banner). |
| `on-night-muted` | `#b4c2d0` | `#a9b8c7` | Secondary text on night fills. |
| `focus` | `#16845b` | `#5acf9c` | Focus ring: 2px solid, 2px offset, on every interactive element. 3:1+ on all surfaces. |
| `overlay` | `rgba(14, 22, 18, 0.48)` | `rgba(0, 0, 0, 0.62)` | Scrim behind bottom sheets and dialogs. |
| `tile-red` | `#fdeceb` | `#3a2120` | Produce tile tint for red produce (tomato, apple, onion). |
| `tile-orange` | `#fdf0e2` | `#3a2a1b` | Produce tile tint for orange/yellow produce (carrot, banana, lemon, potato). |
| `tile-green` | `#e8f5ec` | `#17301f` | Produce tile tint for green produce (spinach, broccoli, cucumber). |
| `tile-cream` | `#f6f2e8` | `#2e2a20` | Produce tile tint for pale produce (cauliflower, essentials). |

### Type styles (font: Figtree)

| Style | Size / line height | Weight | Usage |
|---|---|---|---|
| `display` | 30px / 36px | 800 | Splash, onboarding headlines, promo banner title. |
| `title-lg` | 24px / 30px | 700 | Screen titles, greeting, product name on details. |
| `title` | 19px / 26px | 700 | Section headers, sheet titles, app bar title. |
| `subtitle` | 16px / 22px | 600 | Card titles, list item primary line, button label (large). |
| `body` | 15px / 22px | 400 | Paragraphs, descriptions, chat messages. |
| `body-sm` | 13px / 18px | 400 | Secondary lines, helper text, review body. |
| `label` | 14px / 18px | 600 | Buttons, chips, tabs, input labels. |
| `caption` | 12px / 16px | 500 | Metadata, units, timestamps, nav labels. |
| `overline` | 11px / 14px | 700 | Badges and eyebrow labels, uppercase. |
| `price-lg` | 26px / 30px | 800 | Price on product details, order total. |
| `price` | 16px / 20px | 700 | Price on cards and cart lines. Tabular numerals. |

### Spacing

| Token | Value | Usage |
|---|---|---|
| `space-0-5` | `4px` | Icon-to-label gap, badge inner padding. |
| `space-1` | `8px` | Gap between stacked text lines, chip gaps. |
| `space-1-5` | `12px` | Card inner padding (compact cards), grid gutter. |
| `space-2` | `16px` | Screen horizontal padding, card padding, list item padding. |
| `space-3` | `24px` | Gap between screen sections. |
| `space-4` | `32px` | Large section breaks, empty-state spacing. |
| `space-6` | `48px` | Hero / splash vertical rhythm. |

### Radius

| Token | Value | Usage |
|---|---|---|
| `radius-sm` | `8px` | Badges, small chips, stepper buttons, thumbnails. |
| `radius-md` | `12px` | Buttons, inputs, search bar, list tiles. |
| `radius-lg` | `16px` | Cards (product, address, payment), produce tiles. |
| `radius-xl` | `20px` | Promo banners, bottom sheets (top corners), dialogs. |
| `radius-full` | `999px` | Pills: discount badges, category circles, avatars, FAB cart summary. |

### Shadows

| Token | Value | Usage |
|---|---|---|
| `shadow-sm` | `0 1px 2px rgba(16, 40, 28, 0.06) (dark: 0 1px 2px rgba(0, 0, 0, 0.4))` | Resting cards on bg (paired with border). |
| `shadow-md` | `0 6px 20px rgba(16, 40, 28, 0.08) (dark: 0 6px 20px rgba(0, 0, 0, 0.45))` | Floating cart summary, bottom navigation, sticky footers. |
| `shadow-lg` | `0 16px 40px rgba(16, 40, 28, 0.16) (dark: 0 16px 40px rgba(0, 0, 0, 0.6))` | Sheets, dialogs, toasts. |

### Motion durations

| Token | Value | Usage |
|---|---|---|
| `duration-fast` | `120ms` | Press feedback, stepper value change, toggle. |
| `duration-base` | `220ms` | Screen transitions, sheet open, toast in. |
| `duration-slow` | `360ms` | Splash logo, onboarding slide, timeline progress. |

### Sizes

| Token | Value | Usage |
|---|---|---|
| `touch-min` | `44px` | Minimum hit area for any tappable element. |
| `control-h` | `48px` | Primary/secondary button and input height. |
| `control-h-sm` | `36px` | Compact buttons on cards (Add), chips. |
| `nav-h` | `64px` | Bottom navigation height (plus safe-area inset). |
| `appbar-h` | `56px` | Top app bar height (plus status-bar inset). |

## Components

### AddressCard

Selectable card for a saved address: Home/Work icon, tag with a Default badge, two address lines, name and phone.

- Props: `address`, `selected`, `onSelect(id)` (makes it a radio), `onEdit(address)` (shows Edit instead of the radio), `compact` (checkout summary).

### AppBar

56px bar with optional back button, title (`title` style) and trailing actions. `surface` adds a `surface` fill and hairline for screens with scrolling cards.

- Props: `title`, `onBack`, `actions`, `surface`, `center`, or `children` for custom content (Support's agent header).

### BottomNav

Fixed bottom bar: Home, Categories, Cart, Orders, Profile. Line icons; the active tab gets a `brand-subtle` pill and heavier stroke.

- Props: `items` (`F.TABS`), `active`, `onChange(id)`, `badges` ({ Cart: count }).
- Height `nav-h` plus the bottom safe-area inset (`--fk-safe-bottom`). Shown only on the five tab roots; detail and checkout screens hide it.
- Screens reserve space so content never sits under the bar.

### CategoryCard

A 64px circular produce tile with a two-line label, used in the Home "Shop by category" rail.

- Props: `label`, `art` (ProduceArt key), `tint` (`red` `orange` `green` `cream` `neutral`), `active`, `onClick`.
- Active state: `brand` ring and `brand` label. Keep labels to two short words ("Leafy Greens", "Root Veg").

### Chip

36px pill toggles. Default chips (selected = `ink` fill) switch categories; `soft` chips (selected = `brand-subtle`) are filter options and removable applied-filter tokens.

- Props: `children`, `active`, `onClick`, `icon`, `soft`, `count`.

### ConfirmDialog

Centered dialog over a scrim for destructive or irreversible actions: remove item, clear cart, cancel order, log out.

- Props: `open`, `title` (a question), `message`, `confirmLabel` (the verb, never "OK"), `cancelLabel`, `tone` `danger`, `icon`, `loading`, `onConfirm`, `onCancel`.
- Escape and scrim tap cancel.

### CouponInput

Dashed code field with an Apply button and tappable offer chips; on success it collapses to a `brand-subtle` "CODE applied · You save ₹n" row with Remove.

- Props: `applied` (coupon or null), `onApply(code)`, `onRemove`, `loading`, `error` (message in `error-ink`), `offers`, `savings`.
- Validation is the API's job (`F.api.coupons.validate`); the widget only shows state. Try FRESH30 or WRONG.

### DeliverySlotSelector

Horizontal date pills (selected = `brand` fill) above a 2-column grid of time slots (selected = `brand-subtle` with a `brand` ring). Past slots for today are struck through and disabled.

- Props: `dates` [{id, dow, day, mon}], `date`, `onDate`, `slots` [{id, label, note, cutoff}], `slot`, `onSlot`, `nowHour`.
- Both rows are radio groups for assistive tech.

### DiscountBadge

Pill badge reading "NN% OFF" on an `error` fill with `on-error` text. Renders nothing at 0%.

- Props: `percent`, `size` `sm` (on product images).
- Sibling pill styles: `.fk-badge--deal` (`accent`, time-boxed offers) and `.fk-badge--neutral`.

### EmptyState

Centered produce illustration on a `brand-subtle` disc with a small icon chip, a title, one helpful sentence and one action.

- Props: `art`, `animation` (a LottieAnimation name, e.g. `empty-cart`; replaces the art), `icon`, `title`, `message`, `action` + `onAction`, optional `secondary` + `onSecondary`.
- Say what happened and what to do next; never blame the user. Used for empty cart, wishlist, search, orders, notifications.

### FilterSheet

Bottom sheet with Sort chips, Category chips, a max-price slider, discount chips and Organic / In-stock switches. Changes are staged and applied with "Show results (n)".

- Props: `open`, `onClose`, `value` (filters object, see `DEFAULT_FILTERS`), `onApply(filters)`, `categories`, `resultCount(filters)` for the live count.
- Renders inside the nearest positioned container (the phone screen), over an `overlay` scrim. Reset keeps the sort.

### FloatingCartSummary

Dark (`ink`) bar floating 12px above the bottom nav on browsing screens: overlapping thumbnails, item count, subtotal and a "View cart" pill.

- Props: `count`, `total`, `items` (first three shown), `onClick`, `cta`.
- Plays the `add-to-cart` animation once whenever `count` goes up (`animate={false}` to turn off). Hidden when the cart is empty. Screens add bottom spacing so the last row stays reachable.

### Icon

FreshKart's line icons: 24px grid, 1.75 stroke (2.1 when active), round caps and joins, `currentColor`.

- Props: `name`, `size` (20 default; 22 in nav and app bars; 16 inline), `strokeWidth`, `label` (only when the icon stands alone without text).
- `heart-fill` and `star-fill` are the only filled glyphs.

### ImageCarousel

Scroll-snapping image track with `radius-xl` corners and pill page dots (active dot stretches, `brand`).

- Props: `slides` [{art, tint, label}], `onIndex(i)`.
- Swipe on touch, tap dots on pointer devices. Keep 3–5 slides.

### LocationSelector

Pin + "Deliver to · ETA" + bold address with a chevron, top-left on Home. Tapping opens the address picker.

- Props: `label` ("Deliver to"), `address`, `eta`, `onClick`.
- Address truncates with an ellipsis; keep it to tag + street ("Home · Road No. 12").

### Logo

The FreshKart mark — a leaf whose midrib forms a check, in a `brand` tile — with the "Fresh**Kart**" wordmark set in Figtree 800 (Kart in `brand`).

- Props: `size`, `wordmark`, `tagline`, `inverse` (on `brand` fills).
- Keep clear space of half the mark's width; never recolour the mark.

### LottieAnimation

Plays FreshKart's Lottie animations (files in the **Animations** asset group) with lottie-web. Nine animations, each 200×200 at 60 fps:

| Name | Loops | Where |
| --- | --- | --- |
| `basket-bounce` | yes | Home promo banner (dashboard hero) |
| `add-to-cart` | once | FloatingCartSummary when the item count goes up |
| `loader-leaf` | yes | Splash; "Placing your order…"; any wait over ~400ms |
| `order-placed` | once, holds | Order Placed screen |
| `order-packing` | yes | Tracking while Confirmed / Packed |
| `delivery-scooter` | yes | Tracking while Out for Delivery |
| `delivered` | once, holds | Tracking when Delivered |
| `rain-cloud` | yes | Rain Mode hero |
| `empty-cart` | yes | Empty cart (`EmptyState animation="empty-cart"`) |

- Props: `name`, `size` (or `width`/`height`), `loop` (defaults per animation), `autoplay`, `speed`, `playKey` (change it to replay), `onComplete`, `label`.
- The dark ink parts (#202A25 as authored) take the container's CSS `color`, so animations work in both themes and on dark fills — set `color` on the parent, don't edit the files.
- Under `prefers-reduced-motion` the animation does not play: loops show a still middle frame, one-shots their final frame.
- One animation per view. Place them on `surface-sunken` or `brand-subtle` wells or directly on brand fills; never behind text.
- Needs `window.lottie` (shipped in `components/lib/lottie_light.min.js`). Native apps use the same JSON with lottie-react-native.

### OrderTimeline

Vertical (tracking screen) or horizontal (order cards) stepper for Order Placed → Confirmed → Packed → Out for Delivery → Delivered.

- Props: `steps`, `current` (index), `times` (per step), `horizontal`, `cancelled`.
- Done = `brand` filled dot with check; current = ringed dot with `brand-subtle` halo; pending = hollow `border-strong`. The connecting line fills over `duration-slow`.

### OrganicBadge

Small uppercase badge: `organic` (leaf icon, `brand-subtle` fill, `brand-ink` text) for certified-organic produce, `fresh` (sparkle, outlined) for harvested-within-24h.

- Props: `kind` `organic` | `fresh`, `size` `sm`.
- Show Organic in preference to Fresh when both apply on a card; show both on details.

### PaymentOption

Full-width radio card: 44px method mark, label + detail line, radio on the right. Selected = `brand` border.

- Props: `method` {id, label, detail, mono | icon, tone}, `selected`, `onSelect(id)`. Wrap a list in `role="radiogroup"`.
- Third-party wallets use a two-letter monogram tile (GP, Pe), not their logos — swap in official marks only under their brand guidelines.

### PhoneFrame

Device shell for prototypes: status bar, iOS island + home indicator, and safe-area custom properties (`--fk-safe-top`, `--fk-safe-bottom`) that the bottom nav, sheets and footers read.

- Props: `width` (360 / 390 / 430), `height`, `platform` `ios` | `android`, `theme`, `bare` (no bezel), `children`.

### PriceTag

Current price in `ink` with unit in `ink-muted` and the original MRP struck through in `ink-subtle`.

- Props: `price`, `mrp` (shown only when higher), `unit` (kg, 500 g, piece, bunch…), `size` `lg` for details/totals, `stacked` (MRP under the price, used in cards).
- Always format with the ₹ prefix and Indian digit grouping (`F.product.formatINR`). Tabular numerals.

### PrimaryButton

Rounded, filled `brand` button for the ONE main action on a screen (Add to Cart, Checkout, Place Order).

- Props: `children` label, `icon` / `iconRight` (Icon name), `size` `sm` (36px, cards) · default (48px) · `lg` (54px, sticky footers), `block`, `loading` (shows spinner, disables), `disabled`, `onClick`.
- Label in sentence case, verb first, 1–3 words. Prices may sit in the label ("Pay ₹250").
- One primary per view; pair with SecondaryButton for the alternative.
- Fill `brand`, text `on-brand`, `radius-md`; pressed scales to 0.98 over `duration-fast`.

### ProduceArt

Original flat produce illustrations (the FreshKart stand-in for photography) on a tinted `radius-lg` tile.

- Props: `art` (tomato, potato, onion, carrot, cucumber, spinach, chilli, cauliflower, capsicum, broccoli, apple, banana, lemon, beetroot, coriander, essentials, organic, basket), `tint` (`red` `orange` `green` `cream` `neutral`), `size`, `round`, `label`.
- Match the tint to the produce colour family. The same SVGs live in the Produce asset group.

### ProductCard

The core shopping tile: produce image, discount + Organic/Fresh badges, wishlist heart, name, rating, unit or stock note, price with MRP, and an Add button that becomes a QuantityStepper once in the cart.

- Props: `product` (Product model), `qty`, `onQtyChange(product, qty)`, `onOpen(product)`, `wished`, `onWish(product)`, `width` (for horizontal rails; omit in grids).
- Use in a 2-column `fk-grid2` grid (listing, home recommendations) or a 164px horizontal rail. Never 3 columns on phones.
- Out of stock: image dims, button reads "Sold out" and is disabled. Low stock (≤8): note in `accent-ink`.
- At most two badges on the image: discount first, then Organic (or Fresh).

### QuantityStepper

Compact −/value/+ control. With `min` 0 the minus becomes a trash icon at 1, so the next tap removes the item.

- Props: `value`, `onChange(next)`, `min` (0), `max` (stock), `size` `lg` (48px, details footer), `variant` `outline` (cart rows), `label`.
- Filled `brand` on cards (it replaces the Add button); outline in lists. Value pops on change (`duration-base`).

### RainEffect

Decorative falling-rain layer that fills its positioned parent — used inside the rain ServiceBanner and the Rain mode hero.

- Props: `drops` (≈20–30), `speed`, `opacity`, `color` (`on-rain` on `rain` fills, `rain` on `rain-subtle`), `angle`.
- Hidden from assistive tech and switched off under `prefers-reduced-motion`. Never place it over body text or product grids.

### Rating

Compact "★ 4.6 (1.3k)" on cards, a five-star row with `stars`, or an input when `onChange` is set.

- Props: `value`, `count`, `stars`, `size`, `onChange`, `label`.
- Stars use `accent`; empty stars `border`. Counts over 1,000 shorten to "1.3k".

### SearchBar

48px rounded search field with leading search icon, mic/clear affordance, an optional dark filter button with an active-filter count, and a suggestion dropdown.

- Props: `value`, `onChange`, `placeholder` (default "Search vegetables, fruits, groceries"), `suggestions` (Products), `onPick(product)`, `onSubmit(query)`, `onFilter`, `filterCount`.
- Suggestions show while focused and non-empty; each row has a thumbnail, name and price per unit.
- `type="search"` and `enterKeyHint="search"` so mobile keyboards show a Search key.

### SecondaryButton

`surface` button with a `border-strong` outline for secondary actions next to a PrimaryButton (Update, Invoice, Reset).

- Same props and sizes as PrimaryButton.
- Related variants via `Button variant=`: `tonal` (`brand-subtle` fill — Apply, Reorder), `ghost` (text-only — Skip, Clear, Mark all read), `danger` (outlined `error` — Cancel order), `destructive` (filled, confirm dialogs only).

### ServiceBanner

Announces a service condition. `banner` (Home, under search): a full-width `rain` or `night` card with icon, title, one line, an optional meta pill and a CTA. `note` (cart, checkout, tracking): a quiet inline row on `rain-subtle` or `surface-sunken`.

- Props: `mode` `rain` | `closed`, `variant` `banner` | `note`, `title`, `message`, `meta` (fee/ETA or countdown pill), `action` + `onClick` (whole banner is the target), `animated` (rain drops; off under reduced motion).
- Show at most one banner per screen, and only while the condition is live — read it from `useUI().service`, never hard-code.
- Rain copy is calm and grateful, never alarming: say what changes (time, fee) and that we're still delivering. Closed copy leads with when we reopen and what the customer can do now (pre-order).
- The rain fee is always named with its amount and who receives it.

### Sheet

The base for FilterSheet, address pickers and profile editing: grab handle, title with close, scrolling body, optional sticky footer. `radius-xl` top corners, `shadow-lg`, slides up over `duration-base`.

- Props: `open`, `onClose`, `title`, `children`, `footer`. Place inside a positioned container (the phone screen).

### Skeleton

Loading placeholders that match the real layout so nothing jumps: `card` (ProductCard), `row` (ProductRow), `circle` (CategoryCard), `line` with `count`.

- `surface-sunken` blocks with a soft shimmer; hidden from assistive tech — announce loading in text ("Loading…") instead.
- Show for API calls longer than ~300ms.

### SortDropdown

Pill button showing the current sort; opens a menu of Popularity, Price ↑, Price ↓, Highest Rated, Biggest Discount with a check on the active one.

- Props: `value`, `onChange`, `options` (defaults to `F.product.SORT_OPTIONS`).
- Closes on selection or outside tap. Anchor it right-aligned above product grids.

### Switch

44 × 26 toggle; on = `brand`, off = `border-strong`. Always pair with a visible label in the row and pass `label` for assistive tech.

- Props: `checked`, `onChange(next)`, `label`.

### Tabs

Segmented tabs on a `surface-sunken` track; the selected segment lifts onto `surface` with `shadow-sm`. Used for My Orders and Home recommendations.

- Props: `tabs` [{value, label, count}], `value`, `onChange`. 2–4 segments.

### TextField

48px field with a visible label, optional icon or prefix (+91), help text, and an error state (`error` border, `error-ink` message).

- Props: `label`, `value`, `onChange`, `placeholder`, `prefix`, `icon`, `type`, `inputMode`, `autoComplete`, `enterKeyHint`, `help`, `error`, `maxLength`.
- Always set `inputMode` / `autoComplete` so phones show the right keyboard. 16px text prevents iOS zoom. Also: `OtpInput` for 4-digit codes.

### Toast

Floating message at the top of the screen with a tinted icon well. Auto-dismisses after 2.4s; `error` uses `role="alert"`.

- Props: `type` `success` | `info` | `warning` | `error`, `message`, `detail`, `onClose`, `action` + `onAction`.
- In the app, call `useToast().show({...})`; `ToastHost` stacks at most three.
- Status is carried by icon and words, not colour alone.

## Asset groups

### Logos

The FreshKart mark: a white leaf whose midrib forms a check, on a `brand` (#16845B) rounded tile. Full colour only — use it as the app icon, splash mark and beside the wordmark (`Logo` component). Keep clear space of half the mark's width; never recolour or outline it.

### Produce

Original flat produce illustrations (120×120, multi-colour, transparent ground) used by `ProduceArt` on product cards, categories, cart rows and empty states. Place each on its matching tile tint (`tile-red`, `tile-orange`, `tile-green`, `tile-cream`). They stand in for photography; real product photos can replace them in the same square slot.

### Illustrations

Scenes (300×240). Onboarding: farm-to-crate, quality shield, scooter delivery — one per slide on a `bg` card with a hairline border. Service modes: `rain-mode` (cloud, rain, umbrella) on `rain-subtle` in the Rain Mode hero; `shop-closed` (shuttered shop under a moon) on `night` in the Shop Closed hero. Built from the same palette as the Produce set.

### Animations

Original FreshKart Lottie animations (Lottie/bodymovin 5.7 JSON, 200×200, 60 fps, no expressions, no images; 3–20 KB each). Play them with `LottieAnimation` on the web, or lottie-react-native in the mobile app.

| File | Loops | Use |
| --- | --- | --- |
| basket-bounce.json | yes | Home promo banner |
| add-to-cart.json | once | Floating cart summary, on add |
| loader-leaf.json | yes | Splash, placing order, waits over ~400ms |
| order-placed.json | once, hold last frame | Order Placed screen |
| order-packing.json | yes | Tracking: Confirmed / Packed |
| delivery-scooter.json | yes | Tracking: Out for Delivery |
| delivered.json | once, hold last frame | Tracking: Delivered |
| rain-cloud.json | yes | Rain Mode hero |
| empty-cart.json | yes | Empty cart |

Colours are the brand palette. The dark ink (#202A25) is recoloured at runtime to the container's text colour, so the same file works in dark mode and on dark fills. Under reduced motion show a still frame (loops: middle frame; one-shots: last frame).

