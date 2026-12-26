import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Modal, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddressCard } from '../components/AddressCard';
import { AppBar } from '../components/AppBar';
import { BillDetails } from '../components/BillDetails';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CartLine } from '../components/CartLine';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ADDRESS_FORM } from '../data/address';
import { useAddressDelete } from '../hooks/useAddressDelete';
import { CouponInput } from '../components/CouponInput';
import { DeliveryProgress } from '../components/DeliveryProgress';
import { DeliverySlotSelector } from '../components/DeliverySlotSelector';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { LocationSelector } from '../components/LocationSelector';
import { LottieAnimation } from '../components/LottieAnimation';
import { PaymentOption } from '../components/PaymentOption';
import { ProductRow } from '../components/ProductRow';
import { ServiceBanner } from '../components/ServiceBanner';
import { Sheet } from '../components/Sheet';
import { Skeleton } from '../components/Skeleton';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { Switch } from '../components/Switch';
import { Tabs } from '../components/Tabs';
import { Text } from '../components/Text';
import { ApiError, PaymentCancelled, api, methodLabel } from '../api/client';
import { supabase } from '../api/supabase';
import { CART } from '../data/cart';
import { DELIVERY, LIVE_PAYMENT_METHODS, PAYMENT_METHODS, SERVICE } from '../data/catalog';
import { CHECKOUT } from '../data/checkout';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useCartProducts } from '../hooks/useCartProducts';
import { useCartSuggestions } from '../hooks/useCartSuggestions';
import { useCoupon } from '../hooks/useCoupon';
import { useDeliveryEta } from '../hooks/useDeliveryEta';
import { useDeliverySlots } from '../hooks/useDeliverySlots';
import { usePackSizes } from '../hooks/usePackSizes';
import { refreshQuote, useQuote } from '../hooks/useQuote';
import { slotClock, slotOpen } from '../models/delivery';
import { formatINR } from '../models/product';
import type { Order, Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { getProduct, useCart, useCartStore, useHydrated, useOrders, useToast, useUI, useUser, useUserStore } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';
import { ProductTile } from './parts/ProductTile';
import { QuoteNotices } from './parts/QuoteNotices';

/** Footer split (Pay using 1 : button 1.6) from the web checkout; rail card width from Home; loader size from checkout. */
const SPEC = { buttonFlex: 1.6, railCard: 164, loader: 96 } as const;

/** Business errors after which the prices or slots on screen are out of date. */
// Re-pricing also copies the cart on screen back to the server, which placing (or a cancelled attempt) emptied.
const STALE_QUOTE = ['CART_UNAVAILABLE', 'OUT_OF_STOCK', 'PRICE_CHANGED', 'PRODUCT_UNAVAILABLE', 'PAYMENT_PROVIDER', 'ORDER_CANCELLED', 'CART_EMPTY'];
const STALE_SLOTS = ['SLOT_UNAVAILABLE', 'SLOT_FULL', 'INSTANT_UNAVAILABLE'];

/** One key per checkout attempt: a retry after a network failure reuses it, so the server never creates a second order. */
/** How often checkout asks the server whether the Razorpay webhook has marked the order paid. */
const PAY_POLL_MS = 2000;
const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

type Confirm = null | 'all' | string;
type When = 'instant' | 'later';

/**
 * Cart and checkout in one screen: the delivery address in the header, a savings strip, the items (with pack sizes),
 * suggestions, the Savings corner (coupons), Instant / Later delivery, the To pay bill with the wallet, and a sticky
 * Pay using + Pay bar. Paying creates the order (through Razorpay when online) and opens Order placed.
 */
export default function CartScreen() {
  const router = useRouter();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, size } = useTheme();
  const cart = useCart();
  const user = useUser();
  const orders = useOrders();
  const toast = useToast();
  const coupon = useCoupon();
  const ui = useUI();
  const eta = useDeliveryEta();
  const quote = useQuote();
  const sv = useDeliverySlots();
  // Re-check the bill, the delivery slots and stock (the catalogue) in one pull.
  const refreshControl = usePullRefresh(() => { refreshQuote(); sv.reload(); return api.catalog.products().catch(() => undefined); });
  const hydrated = useHydrated([useCartStore, useUserStore]);
  const productsKnown = useCartProducts();
  const ready = hydrated && productsKnown;
  const live = !!supabase;

  const [confirm, setConfirm] = useState<Confirm>(null);
  const [when, setWhen] = useState<When>('later');
  const [date, setDate] = useState(sv.first?.dateId ?? 'd0');
  const [slot, setSlot] = useState<string | null>(sv.first?.slotId || null);
  const methods = live ? LIVE_PAYMENT_METHODS : PAYMENT_METHODS;
  // The last choice (kept in the cart store across orders), or the default when that method isn't offered.
  const savedPay = useCartStore((s) => s.payMethod);
  const setPay = useCartStore((s) => s.setPayMethod);
  const method = methods.find((m) => m.id === savedPay) ?? methods[0];
  const pay = method.id;
  const [paySheet, setPaySheet] = useState(false);
  const [addrSheet, setAddrSheet] = useState(focus === 'address');
  const delAddr = useAddressDelete();
  const [addrReady, setAddrReady] = useState(!live);
  const [placing, setPlacing] = useState(false);
  const [balance, setBalance] = useState(0); // wallet, paise; 0 (row hidden) until known
  const useWallet = useCartStore((s) => s.useWallet);
  const setUseWallet = useCartStore((s) => s.setUseWallet);
  const placed = useRef(false);
  const busy = useRef(false);
  const picked = useRef(false);
  const idemKey = useRef(newKey());

  // The tab stays mounted, so re-read what can change elsewhere each time it opens: prices and stock (re-price, so the
  // amount on the button is today's server price), the wallet, the saved addresses and the slots.
  useFocusEffect(useCallback(() => {
    placed.current = false;
    refreshQuote();
    sv.reload();
    // Not critical: if the balance can't load, the wallet row stays hidden and the order is paid as usual.
    api.wallet.balance().then(setBalance).catch(() => undefined);
    // With Supabase the addresses come from the server (they are what place-order checks).
    if (live) {
      api.addresses.list().then(
        (list) => { user.setAddresses(list); setAddrReady(true); },
        (e) => { setAddrReady(true); toast.show({ type: 'error', message: CHECKOUT.placeFailed, detail: e instanceof Error ? e.message : undefined }); },
      );
    }
  }, [live])); // eslint-disable-line react-hooks/exhaustive-deps

  // Home's location pill opens the cart with the address picker (ROUTES.checkoutAddress): open it once, then clear the param.
  useEffect(() => {
    if (focus !== 'address') return;
    setAddrSheet(true);
    router.setParams({ focus: undefined });
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preselect the first open slot until the person picks one themselves (the server's answer arrives after the first render).
  useEffect(() => {
    if (picked.current || !sv.first) return;
    setDate(sv.first.dateId);
    setSlot(sv.first.slotId || null);
    setWhen(sv.instant && sv.first.slotId === sv.instant.id ? 'instant' : 'later');
  }, [sv.first?.dateId, sv.first?.slotId]); // eslint-disable-line react-hooks/exhaustive-deps

  // A changed cart or coupon is a different order: don't let a retry key from an earlier attempt stand for it.
  const orderKey = JSON.stringify([cart.items, cart.coupon?.code ?? null]);
  useEffect(() => { if (!busy.current) idemKey.current = newKey(); }, [orderKey]);

  const t = quote.totals;
  const packs = usePackSizes(t.lines.map((l) => l.product.variantGroup).filter((g): g is string => !!g));
  const suggestions = useCartSuggestions(t.lines);
  const saved = cart.saved.map(getProduct).filter((p): p is Product => !!p);
  const nowHour = slotClock(sv.closed);
  const dateObj = sv.dates.find((d) => d.id === date) ?? sv.dates[0];
  // Instant comes first, on today only.
  const slots = sv.instant && date === sv.dates[0]?.id ? [sv.instant, ...sv.slots] : sv.slots;
  const slotObj = slots.find((s) => s.id === slot);
  const cod = pay === 'cod';
  // Applied last, after coupon and fees. Display only: the server works out the real amount from the same rule.
  const wallet = useWallet ? Math.min(balance / 100, t.total) : 0;
  const payable = t.total - wallet;
  // MRP savings and the coupon (t.savings), plus the delivery fee free delivery saved.
  const savedTotal = t.savings + (t.waived ?? 0);
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };
  const open = (p: Product) => router.push(ROUTES.product(p.id));

  const unavailable = (dateId: string, slotId: string) => {
    if (sv.unavailable) return sv.unavailable(dateId, slotId);
    const s = sv.slots.find((x) => x.id === slotId);
    return !!s && !slotOpen(s, Math.max(0, sv.dates.findIndex((d) => d.id === dateId)), nowHour);
  };

  const pickDate = (id: string) => {
    picked.current = true;
    setDate(id);
    if (slot && unavailable(id, slot)) setSlot(null);
  };

  const pickWhen = (w: When) => {
    picked.current = true;
    setWhen(w);
    if (w === 'instant') {
      if (sv.instant) { setDate(sv.dates[0]?.id ?? 'd0'); setSlot(sv.instant.id); } else setSlot(null);
      return;
    }
    if (slot && slot !== sv.instant?.id && !unavailable(date, slot)) return;
    // Later: the first slot still open, from today on.
    for (const d of sv.dates) {
      const s = sv.slots.find((x) => !unavailable(d.id, x.id));
      if (s) { setDate(d.id); setSlot(s.id); return; }
    }
    setSlot(null);
  };

  const changePack = (from: Product, to: string) => {
    const p = getProduct(to);
    if (p && p.stock <= 0) { toast.show({ type: 'warning', message: CART.packSoldOut(p.name, p.pack ?? '') }); return; }
    cart.swap(from.id, to);
  };

  /** `method`: orders.payment_method once the server knows it; until then, the method picked here. */
  const finish = (publicId: string, total: number, uuid?: string, method?: string | null) => {
    const order: Order = {
      id: publicId, uuid, placedAt: 'Just now', status: 0, items: t.lines.map((l) => ({ id: l.product.id, qty: l.qty })), total,
      slot: `${dateObj.label} · ${slotObj?.label ?? ''}`, payment: method ? methodLabel(method) : PAYMENT_METHODS.find((m) => m.id === pay)?.label ?? '', addressId: user.addressId,
    };
    placed.current = true;
    orders.add(order); cart.clear();
    idemKey.current = newKey();
    router.replace(ROUTES.orderPlaced(publicId, sv.closed));
  };

  /** Server checkout: place the order, pay through Razorpay if it is online, then confirm the payment. */
  const placeLive = async () => {
    const slotDate = sv.dateString(date);
    if (!slotObj || !slotDate) { toast.show({ type: 'warning', ...CHECKOUT.pickSlot }); return; }
    if (!user.address) { toast.show({ type: 'warning', ...CHECKOUT.pickAddress }); return; }
    const r = await api.orders.placeLive({
      addressId: user.addressId, slotId: slotObj.id, slotDate, payment: pay, couponCode: cart.coupon?.code ?? null, useWallet: useWallet && balance > 0,
      idempotencyKey: idemKey.current, expectedTotalPaise: Math.round(t.total * 100),
    });
    // What the customer actually paid with inside Razorpay (they can switch from the method picked here); null until the server knows.
    let paidWith = null as string | null;
    if (r.razorpay_order_id && r.key_id) {
      const paidOnServer = async () => {
        const s = await api.orders.paymentStatus(r.order_id).catch(() => null);
        if (s?.status !== 'paid') return false;
        paidWith = s.method;
        return true;
      };
      // The Android SDK can report a UPI result late (tens of seconds) or as a failure even though Razorpay captured it.
      // The webhook marks the order paid within seconds, so watch the server too and go with whichever answers first.
      let watching = true;
      const watchPaid = (async () => {
        while (watching) {
          await new Promise((res) => setTimeout(res, PAY_POLL_MS));
          if (watching && (await paidOnServer())) return 'paid' as const;
        }
        return undefined;
      })();
      let proof;
      try {
        const res = await Promise.race([
          api.payments.checkout({
            keyId: r.key_id, razorpayOrderId: r.razorpay_order_id, amountPaise: r.amount_paise, color: colors.brand,
            name: user.profile.name, email: user.profile.email, contact: user.profile.phone,
          }),
          watchPaid,
        ]);
        watching = false;
        if (!res || res === 'paid') { finish(r.public_id, r.total_paise / 100, r.order_id, paidWith); return; }
        proof = res;
      } catch (e) {
        watching = false;
        // Never cancel an order the server already has the money for: that refunds a real payment.
        if (await paidOnServer()) { finish(r.public_id, r.total_paise / 100, r.order_id, paidWith); return; }
        // Nothing was paid: release the stock and slot the order was holding, and start a fresh attempt next time.
        await api.orders.cancel(r.order_id, e instanceof PaymentCancelled ? 'Payment cancelled' : 'Payment failed').catch(() => undefined);
        idemKey.current = newKey();
        // Placing the order emptied the server cart; re-pricing copies the cart on screen back so Pay works again.
        refreshQuote();
        if (e instanceof PaymentCancelled) toast.show({ type: 'info', ...CHECKOUT.payCancelled });
        else toast.show({ type: 'error', message: CHECKOUT.payFailed, detail: e instanceof Error ? e.message : undefined, action: CHECKOUT.retry, onAction: place });
        setPlacing(false);
        return;
      }
      try {
        paidWith = (await api.orders.verifyPayment(r.order_id, proof)).payment_method ?? paidWith;
      } catch (e) {
        // The Razorpay webhook confirms the payment too, so a network hiccup here is not a failure. A bad signature is.
        if (e instanceof ApiError && e.code === 'BAD_SIGNATURE') {
          toast.show({ type: 'error', message: CHECKOUT.payFailed, detail: e.message });
          setPlacing(false);
          return;
        }
        // The order expired (or was cancelled) while the customer was paying: the server refunds it, nothing was placed.
        if (e instanceof ApiError && e.code === 'ORDER_CANCELLED') {
          idemKey.current = newKey();
          refreshQuote();
          toast.show({ type: 'error', message: CHECKOUT.placeFailed, detail: e.message });
          setPlacing(false);
          return;
        }
      }
      // The webhook usually lands before the SDK reports back, so the order already holds the method used in Razorpay.
      if (!paidWith) await paidOnServer();
    }
    // The server id lets Track order cancel the real order straight away, before the orders list syncs.
    finish(r.public_id, r.total_paise / 100, r.order_id, paidWith);
  };

  // No way back while the order is being placed (Android back key; the full-screen modal below also covers the tab bar).
  useEffect(() => {
    if (!placing) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [placing]);

  const place = async () => {
    // A ref, not the `placing` state: two taps in the same frame both still see placing === false.
    if (placing || busy.current) return;
    if (!slotObj) { toast.show({ type: 'warning', ...CHECKOUT.pickSlot }); return; }
    busy.current = true;
    setPlacing(true);
    try {
      if (live) {
        await placeLive();
        if (!placed.current) setPlacing(false); // stopped before an order existed, or Razorpay was dismissed
        return;
      }
      const o = await api.orders.place({
        items: t.lines.map((l) => ({ id: l.product.id, qty: l.qty })), total: t.total, slot: `${dateObj.label} · ${slotObj.label}`,
        payment: PAYMENT_METHODS.find((m) => m.id === pay)?.label ?? '', addressId: user.addressId,
      });
      placed.current = true;
      orders.add(o); cart.clear();
      router.replace(ROUTES.orderPlaced(o.id, sv.closed));
    } catch (e) {
      // PAYMENT_PROVIDER is a 502 (so 'network'), but place-order has already cancelled that attempt: start a fresh one.
      if (e instanceof ApiError && (e.kind === 'validation' || e.code === 'PAYMENT_PROVIDER')) {
        // The server refused for a reason (sold out, slot full, coupon): that attempt is over, and what is on screen is stale.
        idemKey.current = newKey();
        if (e.code && STALE_QUOTE.includes(e.code)) refreshQuote();
        if (e.code && STALE_SLOTS.includes(e.code)) { setSlot(null); sv.reload(); }
      }
      toast.show({ type: 'error', message: CHECKOUT.placeFailed, detail: e instanceof ApiError ? e.message : undefined, action: CHECKOUT.retry, onAction: place });
      setPlacing(false);
    } finally {
      busy.current = false;
    }
  };

  const addressLine = user.address ? CART.addressLine(user.address.tag, user.address.line2.split(',')[0]) : CART.pickAddress;
  const header = (
    <AppBar
      surface
      actions={ready && t.count > 0 ? <Button variant="ghost" size="sm" onPress={() => setConfirm('all')}>{CART.clear}</Button> : undefined}
    >
      <LocationSelector label={CART.deliverTo} address={addressLine} eta={eta} tone={ui.raining ? 'rain' : ui.closed ? 'closed' : undefined} onPress={() => setAddrSheet(true)} />
    </AppBar>
  );

  const addressSheet = (
    <Sheet
      open={addrSheet} onClose={() => setAddrSheet(false)} title={CHECKOUT.addressSheet}
      footer={(
        <View style={{ gap: space.s1 }}>
          <Button block icon="target" onPress={() => { setAddrSheet(false); router.push(ROUTES.addAddress(true)); }}>{CHECKOUT.useLocation}</Button>
          <Button block variant="secondary" icon="plus" onPress={() => { setAddrSheet(false); router.push(ROUTES.addAddress()); }}>{CHECKOUT.addAddress}</Button>
        </View>
      )}
    >
      <View accessibilityRole="radiogroup" style={{ gap: space.s1 }}>
        {user.addresses.map((a) => (
          <SwipeToDelete key={a.id} label={`${a.tag}, ${a.line1}`} onDelete={() => delAddr.ask(a)}>
            <AddressCard
              address={a} selected={user.addressId === a.id} onSelect={(id) => { user.selectAddress(id); setAddrSheet(false); }}
              onEdit={(x) => { setAddrSheet(false); router.push(ROUTES.editAddress(x.id)); }}
            />
          </SwipeToDelete>
        ))}
      </View>
      {/* Inside the sheet, so it opens over it (a second top-level Modal can't show over the sheet on iOS). */}
      {delAddr.target ? (
          <ConfirmDialog
            open tone="danger" icon="trash" title={ADDRESS_FORM.remove.title(delAddr.target.tag)} message={ADDRESS_FORM.remove.message}
            confirmLabel={ADDRESS_FORM.remove.confirm} loading={delAddr.busy} onConfirm={delAddr.confirm} onCancel={delAddr.cancel}
          />
        ) : null}
    </Sheet>
  );

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel="Loading cart" accessibilityLiveRegion="polite">
        <AppBar title={CART.title} surface />
        <View style={{ ...side, paddingTop: space.s1_5, gap: space.s1_5 }}>
          {Array.from({ length: CART.skeletons }, (_, i) => <Skeleton key={i} variant="row" />)}
        </View>
      </View>
    );
  }

  // The cart empties the moment an order is placed; keep the screen blank until Order placed replaces it.
  if (t.count === 0 && placed.current) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  if (t.count === 0 && saved.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        {header}
        <EmptyState animation="empty-cart" title={CART.empty.title} message={CART.empty.message} action={CART.empty.action} onAction={() => router.navigate(ROUTES.home)} />
        {addressSheet}
      </View>
    );
  }

  const confirmProduct = confirm && confirm !== 'all' ? getProduct(confirm) : undefined;
  const all = confirm === 'all';
  const link = { paddingVertical: space.s0_5, paddingHorizontal: space.s1 } as const;
  const linkHit = { top: space.s1, bottom: space.s1, left: space.s1, right: space.s1 } as const;

  const total = formatINR(payable);
  const nothingOnline = cod || payable <= 0; // COD, or the wallet covers it all
  const label = sv.closed
    ? (nothingOnline ? CHECKOUT.button.preorder : CHECKOUT.button.preorderPay(total))
    : (nothingOnline ? CHECKOUT.button.cod : CHECKOUT.button.pay(total));
  // The button waits for a price the server has confirmed, an address and slots; stock problems must be fixed in the cart first.
  const blocked = placing || sv.loading || sv.failed || !addrReady || quote.warnings.length > 0 || (live && (quote.pending || quote.failed));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {header}
      <ScrollView refreshControl={refreshControl} showsVerticalScrollIndicator={false} contentContainerStyle={{ ...side, paddingTop: space.s1_5, paddingBottom: space.s3, gap: space.s1_5 }}>
        {t.count > 0 && savedTotal > 0 ? (
          <View
            accessibilityLiveRegion="polite"
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1, paddingVertical: space.s1, paddingHorizontal: space.s1_5, borderRadius: radius.sm, backgroundColor: colors.brandSubtle }}
          >
            <Icon name="gift" size={18} color="brandInk" />
            <Text color="brandInk" style={{ fontFamily: FONT_FAMILY['800'], fontVariant: ['tabular-nums'] }}>{CART.saved(formatINR(savedTotal))}</Text>
            <Text variant="caption" color="brandInk" numberOfLines={1} style={{ flex: 1 }}>{CART.savedDetail}</Text>
          </View>
        ) : null}
        {t.count > 0 && ui.raining ? (
          <ServiceBanner mode="rain" variant="note" title={CART.rain.title} message={CART.rain.message(SERVICE.rain.delay)} meta={CART.rain.meta(t.rainFee || SERVICE.rain.fee)} />
        ) : null}
        {t.count > 0 && ui.closed ? (
          <ServiceBanner mode="closed" variant="note" title={CART.closed.title} message={CART.closed.message(SERVICE.closed.firstSlot.toLowerCase())} />
        ) : null}
        <QuoteNotices warnings={quote.warnings} notices={quote.notices} failed={quote.failed} error={quote.error} onRetry={refreshQuote} />

        {t.count > 0 ? (
          <>
            <Card>
              <View style={{ marginBottom: space.s1 }}><DeliveryProgress subtotal={t.subtotal} freeAbove={t.freeAbove} /></View>
              {t.lines.map(({ product: p, qty }) => {
                const group = p.variantGroup ? packs[p.variantGroup] : undefined;
                return (
                  <SwipeToDelete key={p.id} label={p.name} onDelete={() => setConfirm(p.id)}>
                    <View style={{ backgroundColor: colors.surface }}>
                      <CartLine
                        product={p} qty={qty} onOpen={open}
                        onQtyChange={(_, v) => (v === 0 ? setConfirm(p.id) : cart.set(p.id, v))}
                        packs={group?.map((x) => ({ value: x.id, label: CART.packOption(x.pack ?? x.name, x.stock <= 0) }))}
                        onPack={(id) => changePack(p, id)}
                      >
                        <View style={{ flexDirection: 'row', marginLeft: -space.s1 }}>
                          <Pressable accessibilityRole="button" hitSlop={linkHit} onPress={() => cart.saveForLater(p.id)} style={link}>
                            <Text variant="caption" color="inkMuted" style={{ fontFamily: FONT_FAMILY['600'] }}>{CART.saveForLater}</Text>
                          </Pressable>
                          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${p.name}`} hitSlop={linkHit} onPress={() => setConfirm(p.id)} style={link}>
                            <Text variant="caption" color="errorInk" style={{ fontFamily: FONT_FAMILY['600'] }}>{CART.remove}</Text>
                          </Pressable>
                        </View>
                      </CartLine>
                    </View>
                  </SwipeToDelete>
                );
              })}
            </Card>

            {suggestions.length > 0 ? (
              <Card title={CART.suggestions}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.s2 }} contentContainerStyle={{ paddingHorizontal: space.s2, gap: space.s1_5 }}>
                  {suggestions.map((p) => <ProductTile key={p.id} product={p} width={SPEC.railCard} />)}
                </ScrollView>
              </Card>
            ) : null}

            <Card title={CART.savingsCorner}>
              {coupon.applied ? (
                <CouponInput
                  applied={coupon.applied} savings={t.couponOff || (coupon.applied.type === 'delivery' ? DELIVERY.fee : 0)}
                  onApply={coupon.apply} onRemove={coupon.remove} loading={coupon.busy}
                />
              ) : null}
              {coupon.applied && quote.couponError ? <Text variant="bodySm" color="errorInk" style={{ marginTop: space.s1 }}>{quote.couponError}</Text> : null}
              {!coupon.applied ? (
                <View style={{ marginHorizontal: -space.s2, marginVertical: -space.s1_5 }}>
                  <ListRow icon="percent" label={CART.applyCoupon} sub={coupon.offers.length ? CART.viewCoupons(coupon.offers.length) : undefined} onPress={() => router.push(ROUTES.coupons)} />
                </View>
              ) : null}
            </Card>

            <Card title={CART.delivery.title}>
              <Tabs tabs={[{ value: 'instant', label: CART.delivery.instant }, { value: 'later', label: CART.delivery.later }]} value={when} onChange={pickWhen} />
              <View style={{ marginTop: space.s1_5 }}>
                {sv.loading ? (
                  <Skeleton variant="row" />
                ) : sv.failed ? (
                  <EmptyState icon="alert" title={CHECKOUT.slotsFailed.title} message={CHECKOUT.slotsFailed.message} action={CHECKOUT.slotsFailed.action} onAction={sv.reload} />
                ) : when === 'instant' ? (
                  sv.instant ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 }}>
                      <Icon name="zap" size={20} color="brand" />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontFamily: FONT_FAMILY['700'] }}>{sv.instant.label}</Text>
                        {sv.instant.note ? <Text variant="caption" color="inkMuted">{sv.instant.note}</Text> : null}
                      </View>
                    </View>
                  ) : (
                    <Text variant="bodySm" color="inkMuted">{CART.delivery.instantOff}</Text>
                  )
                ) : (
                  <DeliverySlotSelector
                    dates={sv.dates} date={date} onDate={pickDate} slots={sv.slots} slot={slot} onSlot={(id) => { picked.current = true; setSlot(id); }}
                    nowHour={nowHour} isUnavailable={sv.unavailable}
                  />
                )}
              </View>
              {ui.raining ? <View style={{ marginTop: space.s1_5 }}><ServiceBanner mode="rain" variant="note" message={CHECKOUT.rain(SERVICE.rain.delay)} /></View> : null}
              {sv.closed ? <View style={{ marginTop: space.s1_5 }}><ServiceBanner mode="closed" variant="note" message={CHECKOUT.closed(SERVICE.closed.reopens)} /></View> : null}
              {slotObj && dateObj ? (
                <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2, marginTop: space.s1_5 }}>
                  <Icon name="calendar" size={16} color="brandStrong" />
                  <Text variant="bodySm" color="brandStrong" style={{ fontFamily: FONT_FAMILY['600'], flex: 1 }}>
                    {CHECKOUT.arriving(dateObj.label === 'Today' ? 'today' : dateObj.label, slotObj.label)}
                  </Text>
                </View>
              ) : null}
            </Card>

            <Card title={CART.toPay}>
              {balance > 0 ? (
                <View style={{ marginHorizontal: -space.s2, marginTop: -space.s1, marginBottom: space.s0_5 }}>
                  <ListRow
                    icon="rupee" label={CHECKOUT.wallet.use(formatINR(balance / 100))} checked={useWallet} onPress={() => setUseWallet(!useWallet)}
                    sub={!useWallet ? undefined : payable <= 0 ? CHECKOUT.wallet.covers : CHECKOUT.wallet.off(formatINR(wallet))}
                    right={<Switch checked={useWallet} onChange={setUseWallet} label={CHECKOUT.wallet.use(formatINR(balance / 100))} />}
                  />
                </View>
              ) : null}
              <BillDetails totals={{ ...t, savings: savedTotal }} wallet={wallet} />
            </Card>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s0_5 + space.s0_5 / 2 }}>
              <Icon name="shield" size={14} color="inkMuted" />
              <Text variant="caption" color="inkMuted">{CHECKOUT.secure}</Text>
            </View>
          </>
        ) : null}

        {saved.length > 0 ? (
          <View style={{ paddingTop: space.s1_5 }}>
            <Text variant="subtitle" accessibilityRole="header" style={{ marginBottom: space.s1_5 - space.s0_5 / 2 }}>{CART.savedForLater(saved.length)}</Text>
            <View style={{ gap: space.s1_5 - space.s0_5 / 2 }}>
              {saved.map((p) => (
                <ProductRow key={p.id} product={p} onOpen={open}>
                  <Button variant="tonal" size="sm" icon="cart" onPress={() => cart.moveToCart(p.id)}>{CART.moveToCart}</Button>
                </ProductRow>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {t.count > 0 ? (
        <View
          style={{
            ...side, flexDirection: 'row', alignItems: 'center', gap: space.s2, paddingTop: space.s1_5, paddingBottom: space.s1_5,
            backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
          }}
        >
          <Pressable
            accessibilityRole="button" accessibilityLabel={`${CART.payUsing} ${method.label}. ${CART.payWith}`} onPress={() => setPaySheet(true)}
            style={{ flex: 1, minHeight: size.touchMin, justifyContent: 'center' }}
          >
            <Text variant="caption" color="inkMuted">{CART.payUsing}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 }}>
              <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: FONT_FAMILY['700'] }}>{method.label}</Text>
              <Icon name="chev-up" size={16} />
            </View>
          </Pressable>
          <Button size="lg" tight icon="lock" loading={placing} disabled={blocked && !placing} style={{ flex: SPEC.buttonFlex }} onPress={place}>{label}</Button>
        </View>
      ) : null}

      {/* A full-screen modal, so neither the tab bar nor Back can leave while the order is placed. */}
      <Modal visible={placing} animationType="none" statusBarTranslucent onRequestClose={() => undefined}>
        <View
          accessibilityViewIsModal accessibilityLiveRegion="polite"
          style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: space.s1, paddingHorizontal: space.s3 }}
        >
          <LottieAnimation name="loader-leaf" size={SPEC.loader} accessibilityLabel={sv.closed ? CHECKOUT.placing.preorder : CHECKOUT.placing.normal} />
          <Text variant="title" style={{ textAlign: 'center' }}>{sv.closed ? CHECKOUT.placing.preorder : CHECKOUT.placing.normal}</Text>
          <Text variant="bodySm" color="inkMuted" style={{ textAlign: 'center' }}>{CHECKOUT.placing.hint}</Text>
        </View>
      </Modal>

      <Sheet open={paySheet} onClose={() => setPaySheet(false)} title={CART.payWith}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Payment method" style={{ gap: space.s1 }}>
          {methods.map((m) => <PaymentOption key={m.id} method={m} selected={pay === m.id} onSelect={(id) => { setPay(id); setPaySheet(false); }} />)}
        </View>
      </Sheet>

      {addressSheet}

      <ConfirmDialog
        open={!!confirm} tone="danger" title={all ? CART.confirmAll.title : CART.confirmOne.title}
        message={all ? CART.confirmAll.message : CART.confirmOne.message(confirmProduct?.name ?? '')}
        confirmLabel={CART.confirmLabel} cancelLabel={all ? CART.confirmAll.cancel : CART.confirmOne.cancel}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { if (all) cart.clear(); else if (confirm) cart.remove(confirm); setConfirm(null); }}
      />
    </View>
  );
}
