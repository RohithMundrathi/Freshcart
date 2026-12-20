import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { BillDetails } from '../components/BillDetails';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CouponInput } from '../components/CouponInput';
import { DeliveryProgress } from '../components/DeliveryProgress';
import { EmptyState } from '../components/EmptyState';
import { ProductRow } from '../components/ProductRow';
import { ServiceBanner } from '../components/ServiceBanner';
import { QuoteNotices } from './parts/QuoteNotices';
import { Skeleton } from '../components/Skeleton';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { Text } from '../components/Text';
import { CART } from '../data/cart';
import { DELIVERY, SERVICE } from '../data/catalog';
import { useCoupon } from '../hooks/useCoupon';
import { refreshQuote, useQuote } from '../hooks/useQuote';
import { formatINR } from '../models/product';
import type { Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { getProduct, useCart, useCartStore, useHydrated, useUI } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** Footer split from the web reference: Total takes 1 part, Checkout 1.6. */
const SPEC = { checkoutFlex: 1.6, totalFont: 20 } as const;

type Confirm = null | 'all' | string;

/** Cart tab: free-delivery progress, swipe-to-delete rows, save for later, coupon, bill details (with the rain fee) and a sticky Checkout bar. */
export default function CartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius } = useTheme();
  const cart = useCart();
  const coupon = useCoupon();
  const ui = useUI();
  const ready = useHydrated([useCartStore]);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const quote = useQuote();
  const t = quote.totals;
  const saved = cart.saved.map(getProduct).filter((p): p is Product => !!p);
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };
  const open = (p: Product) => router.push(ROUTES.product(p.id));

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

  if (t.count === 0 && saved.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <AppBar title={CART.title} surface />
        <EmptyState animation="empty-cart" title={CART.empty.title} message={CART.empty.message} action={CART.empty.action} onAction={() => router.navigate(ROUTES.home)} />
      </View>
    );
  }

  const confirmProduct = confirm && confirm !== 'all' ? getProduct(confirm) : undefined;
  const all = confirm === 'all';
  const link = { paddingVertical: space.s0_5, alignSelf: 'flex-start' } as const;
  const linkHit = { top: space.s1, bottom: space.s1, left: space.s1, right: space.s1 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar
        title={`${CART.title}${t.count ? ` (${t.count})` : ''}`} surface
        actions={t.count > 0 ? <Button variant="ghost" size="sm" onPress={() => setConfirm('all')}>{CART.clear}</Button> : undefined}
      />
      {/* Android already resizes the window for the keyboard; iOS needs the padding. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: space.s1_5, paddingBottom: space.s3, gap: space.s1_5 }}
        >
          {t.count > 0 && ui.raining ? (
            <View style={side}>
              <ServiceBanner mode="rain" variant="note" title={CART.rain.title} message={CART.rain.message(SERVICE.rain.delay)} meta={CART.rain.meta(t.rainFee || SERVICE.rain.fee)} />
            </View>
          ) : null}
          {t.count > 0 && ui.closed ? (
            <View style={side}>
              <ServiceBanner mode="closed" variant="note" title={CART.closed.title} message={CART.closed.message(SERVICE.closed.firstSlot.toLowerCase())} />
            </View>
          ) : null}
          {t.count > 0 ? <View style={side}><DeliveryProgress subtotal={t.subtotal} freeAbove={t.freeAbove} /></View> : null}
          {t.count > 0 ? <View style={side}><QuoteNotices warnings={quote.warnings} failed={quote.failed} error={quote.error} onRetry={refreshQuote} /></View> : null}

          {t.lines.length > 0 ? (
            <View style={{ ...side, gap: space.s1_5 - space.s0_5 / 2 }}>
              {t.lines.map(({ product: p, qty }) => (
                <SwipeToDelete key={p.id} label={p.name} onDelete={() => setConfirm(p.id)}>
                  <ProductRow
                    product={p} qty={qty} onOpen={open}
                    onQtyChange={(_, v) => (v === 0 ? setConfirm(p.id) : cart.set(p.id, v))}
                    meta={<Text variant="subtitle" style={{ fontVariant: ['tabular-nums'] }}>{formatINR(p.price * qty)}</Text>}
                  >
                    <View style={{ marginLeft: -space.s1 }}>
                      <Pressable accessibilityRole="button" hitSlop={linkHit} onPress={() => cart.saveForLater(p.id)} style={{ ...link, paddingHorizontal: space.s1 }}>
                        <Text variant="caption" color="inkMuted" style={{ fontFamily: FONT_FAMILY['600'] }}>{CART.saveForLater}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${p.name}`} hitSlop={linkHit} onPress={() => setConfirm(p.id)} style={{ ...link, paddingHorizontal: space.s1 }}>
                        <Text variant="caption" color="errorInk" style={{ fontFamily: FONT_FAMILY['600'] }}>{CART.remove}</Text>
                      </Pressable>
                    </View>
                  </ProductRow>
                </SwipeToDelete>
              ))}
            </View>
          ) : null}

          {t.count > 0 ? (
            <View style={{ ...side, gap: space.s1_5, paddingTop: space.s0_5 }}>
              <Card title={CART.couponsTitle}>
                <CouponInput
                  applied={coupon.applied} savings={t.couponOff || (coupon.applied?.type === 'delivery' ? DELIVERY.fee : 0)}
                  onApply={coupon.apply} onRemove={coupon.remove} loading={coupon.busy} error={coupon.err || (coupon.applied ? quote.couponError : '')} offers={coupon.offers}
                />
              </Card>
              <Card title={CART.billTitle}>
                <BillDetails totals={t} />
              </Card>
            </View>
          ) : null}

          {saved.length > 0 ? (
            <View style={{ ...side, paddingTop: space.s1_5 }}>
              <Text variant="subtitle" accessibilityRole="header" style={{ marginBottom: space.s1_5 - space.s0_5 / 2 }}>{CART.saved(saved.length)}</Text>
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
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="inkMuted">{CART.totalLabel}</Text>
              <Text style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.totalFont, lineHeight: SPEC.totalFont + space.s0_5 + space.s0_5, fontVariant: ['tabular-nums'] }}>{formatINR(t.total)}</Text>
            </View>
            <Button size="lg" iconRight="chev-right" style={{ flex: SPEC.checkoutFlex }} onPress={() => router.push(ROUTES.checkout)}>{CART.checkout}</Button>
          </View>
        ) : null}
      </KeyboardAvoidingView>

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
