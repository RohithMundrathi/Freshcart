# FreshKart

Premium vegetable and grocery delivery app for iOS and Android. Expo SDK 58, TypeScript, Expo Router, Zustand,
react-native-reanimated, react-native-svg. The design system lives in `design-system/`; read
`design-system/README.md` (brand rules, service modes, architecture) before building anything.

## Rules

1. **Only token values.** No hard-coded colours, font sizes, radii, shadows or durations. Everything comes from
   `useTheme()` (`colors`, `type`, `space`, `radius`, `shadow`, `duration`, `size`). If a value is missing, add it
   to `design-system/tokens.json` and run `npm run gen:tokens`. Never edit `src/theme/tokens.generated.ts`.
   Produce art, logo and illustration SVG fills are artwork, not UI colour, and are exempt.
2. **8-pt spacing.** Use `space` tokens (`s0_5` 4, `s1` 8, `s1_5` 12, `s2` 16, `s3` 24, `s4` 32, `s6` 48).
   Screen gutters are `s2`, gaps between sections `s3`.
3. **44px minimum touch targets.** Every tappable element is at least `size.touchMin` in both dimensions; buttons and
   inputs are `size.controlH` (48), compact card controls `size.controlHSm` (36, with a 44px hit area via `hitSlop`).
4. **Every widget follows its spec** in `design-system/components/<Name>/README.md`. Read it first. The web
   implementation in `design-system/components/src/` is the logic reference: port behaviour, rebuild the UI natively.
5. **Light and dark must both work.** Never branch on theme name in a component; pick the colour token and let the
   theme resolve it. Check new UI on the Design Check screen (`/design-check`) in both themes.

## Conventions

- Render text only through `src/components/Text` (`variant` + `color` tokens). Icons through `Icon`, produce art
  through `ProduceArt`.
- One widget per file in `src/components/`, one screen per file in `src/screens/`. `app/` route files only re-export a
  screen. Navigate with `src/navigation/routes.ts`, never string literals.
- Widgets are presentational: data and callbacks arrive as props and they own no business state.
- Read and change state only through the Zustand stores in `src/state/` (cart, wishlist, user, orders, ui). Fetch only
  through `src/api/client.ts`. Put copy and sample data in `src/data/`, never inline in a widget.
- Screens use the web-named hooks from `src/state` (`useCart`, `useWishlist`, `useUser`, `useOrders`, `useUI`,
  `useToast`). In list items use the narrow selectors (`useCartQty`, `useIsWished`) to avoid re-renders.
- Cart, wishlist and user persist to AsyncStorage (`freshkart.<name>`, see `src/state/persist.ts`); orders and ui do not.
  Bump `VERSION` and add a `migrate` when a persisted shape changes.
- Dev menu (shake / Ctrl+M / "Open React Native dev menu" in Expo Go) has `Service: Normal | Rain | Closed`
  (`src/dev/devMenu.ts`). Design Check has the same switch plus a live bill.
- Routes: `/` is the Splash, which routes to `/onboarding` (first launch), `/login` (signed out) or `/home`. Tabs live
  under `app/(tabs)`; their route ids are `home | categories | cart | orders | profile` (see `TABS` in `src/navigation/routes.ts`).
- Toasts: call `useToast().show(...)`; `ToastHost` is mounted once in `app/_layout.tsx`. Loading states use `Skeleton`,
  empty states use `EmptyState`, errors use a `Toast` (see `SplashScreen` for the pattern).
- Forms: use `TextField` (set `keyboardType`, `autoComplete`, `textContentType`) and `OtpInput` (one invisible input drives the boxes so SMS autofill fills them all). Validation problems show next to the field; network failures show a Toast (`ApiError.kind`). Keep the keyboard up while a request runs: ignore edits while busy instead of disabling the input. `KeyboardAvoidingView` is iOS-only here; Android already resizes the window.
- Browsing screens: `useCatalog()` (status loading/ready/empty/error + pull-to-refresh) and `useSuggestions(q)` in `src/hooks`; connect cards with `ProductTile` (`src/screens/parts`). Search suggestions render inline, not as an overlay, because Android ignores touches outside a parent's bounds. `ProductCard` shows no "/unit" in its price: the unit is in the meta row and 360px cards have no room.
- Overlays: `Sheet` and `SortDropdown` render in a native `Modal` (own scrim, Android Back closes). Listing filters live in `src/models/filters.ts`; open the Categories tab with `ROUTES.listing({ q, category, sort, openFilters })` (the screen applies the params once, then clears them).
- Product details: `useProduct(id)` (status loading/ready/missing/error, reviews, related); `Rating` is also the tap-to-rate input (`onChange`); `ImageCarousel` is the hero; share uses the native `Share` sheet.
- Cart: `useCoupon()` wraps the coupons API (validation errors next to the field, network failures a Toast); `SwipeToDelete` springs back and asks `ConfirmDialog` before removing; the cart tab shows a Skeleton until `useHydrated([useCartStore])`.
- Checkout: sections are `NumberedSection`; slots/dates come from `src/models/delivery.ts` (real clock; closed mode passes hour 24 so all of today is disabled). `ROUTES.tracking(id, true)` marks a just-placed order. `BillDetails` is shared with the cart.
- Design Check (`/design-check`) is development only: `app/design-check.tsx` redirects Home when `!__DEV__` and the Home link is gated the same way. Copy follows the README casing rule (sentence case; only Add to Cart, Buy Now, Place Order, Shop Now keep title case), so "My cart", "Out for delivery", "Price: low to high".
- Paging: use `Pager` + `PagerDots` (controlled `index`); each page should scroll vertically if its content can outgrow the screen.
- Motion helpers: `Reveal` (rise + fade), `PopIn`, `Float`. They honour reduce-motion. Screen-specific geometry that has no token
  goes in a named `SPEC` constant at the top of the screen, with a comment saying where it came from.
- Lottie: play animations only through `src/components/LottieAnimation` (`name` from `src/theme/animations.ts`; JSON copied unmodified from `design-system/assets/Animations` into `assets/animations`, never hand-edited). The dark ink is recoloured at load time to `tint` (default `colors.ink`), so pass `tint={colors.<text colour of the fill it sits on>}`. Under reduce-motion it shows a still frame; loops pause off-screen and in the background; one-shots play once and hold. Use `accessible={false}` when the animation only decorates text that says the same thing. One animation per view, on a well or a brand fill, never behind text.
- Theme is `system` by default; the manual override is `useUIStore().themeMode` (`system | light | dark`).
- Service modes (`normal`, `rain`, `closed`) live in `useUIStore().service`. Every screen reads it; nothing hard-codes a
  condition. The `rain` and `night` colour families are for those modes only.
- Currency: `formatINR` (`₹1,240`, no decimals). Buttons are verbs; sentence case except Add to Cart, Buy Now, Place
  Order, Shop Now. No emoji in UI copy.
- Animate with `react-native-reanimated` using `duration.fast | base | slow`. Respect reduce-motion.

## Commands

- `npx expo start` run the dev server (`a` Android, `i` iOS, press `w` for web)
- `npm run typecheck` TypeScript check
- `npm run gen:tokens` regenerate `src/theme/tokens.generated.ts` from `design-system/tokens.json`
- Use `npx expo install <pkg>` to add dependencies so versions match the SDK.
