import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddressCard } from '../components/AddressCard';
import { AppBar } from '../components/AppBar';
import { BillDetails } from '../components/BillDetails';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CouponInput } from '../components/CouponInput';
import { DeliverySlotSelector } from '../components/DeliverySlotSelector';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { LottieAnimation } from '../components/LottieAnimation';
import { NumberedSection } from '../components/NumberedSection';
import { PaymentOption } from '../components/PaymentOption';
import { ProduceArt } from '../components/ProduceArt';
import { ServiceBanner } from '../components/ServiceBanner';
import { Sheet } from '../components/Sheet';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { ApiError, PaymentCancelled, api } from '../api/client';
import { supabase } from '../api/supabase';
import { CART } from '../data/cart';
import { DELIVERY, PAYMENT_METHODS, SERVICE } from '../data/catalog';
import { CHECKOUT } from '../data/checkout';
import { useCoupon } from '../hooks/useCoupon';
import { useDeliverySlots } from '../hooks/useDeliverySlots';
import { refreshQuote, useQuote } from '../hooks/useQuote';
import { slotClock, slotOpen } from '../models/delivery';
import { formatINR } from '../models/product';
import type { Order } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { useCart, useCartStore, useHydrated, useOrders, useToast, useUI, useUser, useUserStore } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';
import { QuoteNotices } from './parts/QuoteNotices';

/** From the web reference: footer split (Payable 1 : button 1.6), thumbnails in the collapsed summary, and rows in the expanded one. */
const SPEC = { buttonFlex: 1.6, totalFont: 20, thumb: 48, maxThumbs: 5, rowArt: 40, loader: 96 } as const;

/** Business errors after which the prices or slots on screen are out of date. */
const STALE_QUOTE = ['CART_UNAVAILABLE', 'OUT_OF_STOCK', 'PRICE_CHANGED', 'PRODUCT_UNAVAILABLE'];
const STALE_SLOTS = ['SLOT_UNAVAILABLE', 'SLOT_FULL'];

/** One key per checkout attempt: a retry after a network failure reuses it, so the server never creates a second order. */
const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** Checkout: numbered sections (address, date and slot, summary, coupon, payment), the bill and a sticky pay bar. Place Order creates the order (paying through Razorpay when online) and opens Tracking. */
export default function CheckoutScreen() {
  const router = useRouter();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const insets = useSafeAreaInsets();
  const { colors, space, radius } = useTheme();
  const cart = useCart();
  const user = useUser();
  const orders = useOrders();
  const toast = useToast();
  const coupon = useCoupon();
  const ui = useUI();
  const quote = useQuote();
  const sv = useDeliverySlots();
  const ready = useHydrated([useCartStore, useUserStore]);
  const live = !!supabase;

  const [date, setDate] = useState(sv.first?.dateId ?? 'd0');
  const [slot, setSlot] = useState<string | null>(sv.first?.slotId || null);
  const [pay, setPay] = useState('upi');
  const [addrSheet, setAddrSheet] = useState(focus === 'address');
  const [addrReady, setAddrReady] = useState(!live);
  const [showItems, setShowItems] = useState(false);
  const [placing, setPlacing] = useState(false);
  const placed = useRef(false);
  const picked = useRef(false);
  const idemKey = useRef(newKey());

  // Preselect the first open slot until the person picks one themselves (the server's answer arrives after the first render).
  useEffect(() => {
    if (picked.current || !sv.first) return;
    setDate(sv.first.dateId);
    setSlot(sv.first.slotId || null);
  }, [sv.first?.dateId, sv.first?.slotId]); // eslint-disable-line react-hooks/exhaustive-deps

  // With Supabase the addresses come from the server (they are what place-order checks).
  useEffect(() => {
    if (!live) return;
    api.addresses.list().then(
      (list) => { user.setAddresses(list); setAddrReady(true); },
      (e) => { setAddrReady(true); toast.show({ type: 'error', message: CHECKOUT.placeFailed, detail: e instanceof Error ? e.message : undefined }); },
    );
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = quote.totals;
  const nowHour = slotClock(sv.closed);
  const dateObj = sv.dates.find((d) => d.id === date) ?? sv.dates[0];
  const slotObj = sv.slots.find((s) => s.id === slot);
  const cod = pay === 'cod';
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };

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

  const finish = (publicId: string, total: number) => {
    const order: Order = {
      id: publicId, placedAt: 'Just now', status: 0, items: t.lines.map((l) => ({ id: l.product.id, qty: l.qty })), total,
      slot: `${dateObj.label} · ${slotObj?.label ?? ''}`, payment: PAYMENT_METHODS.find((m) => m.id === pay)?.label ?? '', addressId: user.addressId,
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
      addressId: user.addressId, slotId: slotObj.id, slotDate, payment: pay, couponCode: cart.coupon?.code ?? null, idempotencyKey: idemKey.current,
    });
    if (r.razorpay_order_id && r.key_id) {
      let proof;
      try {
        proof = await api.payments.checkout({
          keyId: r.key_id, razorpayOrderId: r.razorpay_order_id, amountPaise: r.amount_paise, color: colors.brand,
          name: user.profile.name, email: user.profile.email, contact: user.profile.phone,
        });
      } catch (e) {
        // Nothing was paid: release the stock and slot the order was holding, and start a fresh attempt next time.
        await api.orders.cancel(r.order_id, e instanceof PaymentCancelled ? 'Payment cancelled' : 'Payment failed').catch(() => undefined);
        idemKey.current = newKey();
        if (e instanceof PaymentCancelled) toast.show({ type: 'info', ...CHECKOUT.payCancelled });
        else toast.show({ type: 'error', message: CHECKOUT.payFailed, detail: e instanceof Error ? e.message : undefined, action: CHECKOUT.retry, onAction: place });
        setPlacing(false);
        return;
      }
      try {
        await api.orders.verifyPayment(r.order_id, proof);
      } catch (e) {
        // The Razorpay webhook confirms the payment too, so a network hiccup here is not a failure. A bad signature is.
        if (e instanceof ApiError && e.code === 'BAD_SIGNATURE') {
          toast.show({ type: 'error', message: CHECKOUT.payFailed, detail: e.message });
          setPlacing(false);
          return;
        }
      }
    }
    finish(r.public_id, r.total_paise / 100);
  };

  // No way back while the order is being placed (Android back key; the iOS swipe is switched off on the Stack.Screen below).
  useEffect(() => {
    if (!placing) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [placing]);

  const place = async () => {
    if (placing) return;
    if (!slotObj) { toast.show({ type: 'warning', ...CHECKOUT.pickSlot }); return; }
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
      if (e instanceof ApiError && e.kind === 'validation') {
        // The server refused for a reason (sold out, slot full, coupon): that attempt is over, and what is on screen is stale.
        idemKey.current = newKey();
        if (e.code && STALE_QUOTE.includes(e.code)) refreshQuote();
        if (e.code && STALE_SLOTS.includes(e.code)) { setSlot(null); sv.reload(); }
      }
      toast.show({ type: 'error', message: CHECKOUT.placeFailed, detail: e instanceof ApiError ? e.message : undefined, action: CHECKOUT.retry, onAction: place });
      setPlacing(false);
    }
  };

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel="Loading checkout" accessibilityLiveRegion="polite">
        <AppBar title={CHECKOUT.title} surface onBack={() => router.back()} />
        <View style={{ ...side, paddingTop: space.s1_5, gap: space.s1_5 }}>
          {Array.from({ length: CHECKOUT.skeletons }, (_, i) => <Skeleton key={i} variant="row" />)}
        </View>
      </View>
    );
  }

  if (t.count === 0) {
    // The cart empties the moment an order is placed; keep the screen blank until Tracking replaces it.
    if (placed.current) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <AppBar title={CHECKOUT.title} surface onBack={() => (router.canGoBack() ? router.back() : router.replace(ROUTES.home))} />
        <EmptyState art="basket" icon="cart" title={CHECKOUT.empty.title} message={CHECKOUT.empty.message} action={CHECKOUT.empty.action} onAction={() => router.replace(ROUTES.listing({}))} />
      </View>
    );
  }

  const total = formatINR(t.total);
  const label = sv.closed
    ? (cod ? CHECKOUT.button.preorder : CHECKOUT.button.preorderPay(total))
    : (cod ? CHECKOUT.button.cod : CHECKOUT.button.pay(total));
  // The button waits for a price the server has confirmed, an address and slots; stock problems must be fixed in the cart first.
  const blocked = placing || sv.loading || !addrReady || quote.warnings.length > 0 || (live && (quote.pending || quote.failed));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ gestureEnabled: !placing }} />
      <AppBar title={CHECKOUT.title} surface onBack={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}
          contentContainerStyle={{ ...side, paddingTop: space.s1_5, paddingBottom: space.s3, gap: space.s1_5 }}
        >
          <QuoteNotices warnings={quote.warnings} failed={quote.failed} error={quote.error} onRetry={refreshQuote} />

          <NumberedSection n={1} title={CHECKOUT.steps.address} action={CHECKOUT.steps.change} onAction={() => setAddrSheet(true)}>
            {user.address ? <AddressCard address={user.address} selected compact /> : null}
          </NumberedSection>

          <NumberedSection n={2} title={CHECKOUT.steps.when}>
            {sv.loading ? (
              <Skeleton variant="row" />
            ) : sv.failed ? (
              <EmptyState icon="alert" title={CHECKOUT.slotsFailed.title} message={CHECKOUT.slotsFailed.message} action={CHECKOUT.slotsFailed.action} onAction={sv.reload} />
            ) : (
              <DeliverySlotSelector
                dates={sv.dates} date={date} onDate={pickDate} slots={sv.slots} slot={slot} onSlot={(id) => { picked.current = true; setSlot(id); }}
                nowHour={nowHour} isUnavailable={sv.unavailable}
              />
            )}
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
          </NumberedSection>

          <NumberedSection n={3} title={CHECKOUT.summary(t.count)} action={showItems ? CHECKOUT.hide : CHECKOUT.view} onAction={() => setShowItems(!showItems)}>
            {!showItems ? (
              <View style={{ flexDirection: 'row', gap: space.s1 }}>
                {t.lines.slice(0, SPEC.maxThumbs).map((l) => (
                  <ProduceArt key={l.product.id} art={l.product.art} tint={l.product.tint} size={SPEC.thumb} style={{ borderRadius: radius.md }} />
                ))}
              </View>
            ) : t.lines.map(({ product: p, qty }) => (
              <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 - space.s0_5 / 2, paddingVertical: space.s0_5 + space.s0_5 / 2 }}>
                <ProduceArt art={p.art} tint={p.tint} size={SPEC.rowArt} style={{ borderRadius: radius.sm + space.s0_5 / 4 }} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodySm" style={{ fontFamily: FONT_FAMILY['600'] }}>{p.name}</Text>
                  <Text variant="bodySm" color="inkMuted">{CHECKOUT.lineTotal(qty, formatINR(p.price))}</Text>
                </View>
                <Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{formatINR(p.price * qty)}</Text>
              </View>
            ))}
          </NumberedSection>

          <NumberedSection n={4} title={CHECKOUT.steps.coupons}>
            <CouponInput
              applied={coupon.applied} savings={t.couponOff || (coupon.applied?.type === 'delivery' ? DELIVERY.fee : 0)}
              onApply={coupon.apply} onRemove={coupon.remove} loading={coupon.busy}
              error={coupon.err || (coupon.applied ? quote.couponError : '')} offers={coupon.offers}
            />
          </NumberedSection>

          <NumberedSection n={5} title={CHECKOUT.steps.payment}>
            <View accessibilityRole="radiogroup" accessibilityLabel="Payment method" style={{ gap: space.s1 }}>
              {PAYMENT_METHODS.map((m) => <PaymentOption key={m.id} method={m} selected={pay === m.id} onSelect={setPay} />)}
            </View>
          </NumberedSection>

          <Card title={CART.billTitle}><BillDetails totals={t} /></Card>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s0_5 + space.s0_5 / 2 }}>
            <Icon name="shield" size={14} color="inkMuted" />
            <Text variant="caption" color="inkMuted">{CHECKOUT.secure}</Text>
          </View>
        </ScrollView>

        <View
          style={{
            ...side, flexDirection: 'row', alignItems: 'center', gap: space.s2, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5),
            backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text variant="caption" color="inkMuted">{CHECKOUT.payable}</Text>
            <Text style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.totalFont, lineHeight: SPEC.totalFont + space.s1, fontVariant: ['tabular-nums'] }}>{total}</Text>
          </View>
          <Button size="lg" tight icon="lock" loading={placing} disabled={blocked && !placing} style={{ flex: SPEC.buttonFlex }} onPress={place}>{label}</Button>
        </View>
      </KeyboardAvoidingView>

      {placing ? (
        <View
          accessibilityViewIsModal accessibilityLiveRegion="polite"
          style={{ ...StyleSheet.absoluteFill, zIndex: 10, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: space.s1, paddingHorizontal: space.s3 }}
        >
          <LottieAnimation name="loader-leaf" size={SPEC.loader} accessibilityLabel={sv.closed ? CHECKOUT.placing.preorder : CHECKOUT.placing.normal} />
          <Text variant="title" style={{ textAlign: 'center' }}>{sv.closed ? CHECKOUT.placing.preorder : CHECKOUT.placing.normal}</Text>
          <Text variant="bodySm" color="inkMuted" style={{ textAlign: 'center' }}>{CHECKOUT.placing.hint}</Text>
        </View>
      ) : null}

      <Sheet
        open={addrSheet} onClose={() => setAddrSheet(false)} title={CHECKOUT.addressSheet}
        footer={(
          <Button
            block variant="secondary" icon="plus"
            onPress={async () => {
              const draft = CHECKOUT.newAddress(user.profile.name, user.profile.phone, `new${Date.now()}`);
              try {
                user.addAddress(live ? await api.addresses.add(draft) : draft);
                toast.show({ type: 'success', message: CHECKOUT.addressAdded });
              } catch (e) {
                toast.show({ type: 'error', message: CHECKOUT.placeFailed, detail: e instanceof Error ? e.message : undefined });
              }
            }}
          >
            {CHECKOUT.addAddress}
          </Button>
        )}
      >
        <View accessibilityRole="radiogroup" style={{ gap: space.s1 }}>
          {user.addresses.map((a) => (
            <AddressCard key={a.id} address={a} selected={user.addressId === a.id} onSelect={(id) => { user.selectAddress(id); setAddrSheet(false); }} />
          ))}
        </View>
      </Sheet>
    </View>
  );
}
