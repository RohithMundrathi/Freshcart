import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { refreshOrders } from '../hooks/useOrdersSync';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Badge } from '../components/Badge';
import { BillRow } from '../components/BillRow';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Icon, type IconName } from '../components/Icon';
import { Rating } from '../components/Rating';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { supabase } from '../api/supabase';
import { ORDER_SUMMARY as C, STORE } from '../data/orderSummary';
import { useReorder } from '../hooks/useReorder';
import { formatINR } from '../models/product';
import { ROUTES } from '../navigation/routes';
import { getProduct, useOrders } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** Route-row icon well and the dots between the two ends (Swiggy-style order summary); the wait before a deep-linked order counts as missing. */
const SPEC = { well: 32, routeIcon: 18, dot: 4, dots: 3, star: 14, missingMs: 4000 } as const;

/** One end of the route: an icon in a round well, a bold first line and a muted second line. */
function RouteEnd({ icon, title, line }: { icon: IconName; title: string; line: string }) {
  const { colors, space, radius } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 }}>
      <View style={{ width: SPEC.well, height: SPEC.well, borderRadius: radius.full, backgroundColor: colors.brandSubtle, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={SPEC.routeIcon} color="brandInk" />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="label" numberOfLines={1}>{title}</Text>
        <Text variant="caption" color="inkMuted" numberOfLines={1}>{line}</Text>
      </View>
    </View>
  );
}

/** Summary of a delivered or cancelled order: number and Help, store-to-home route, delivery status, rating, bill and Reorder. */
export default function OrderSummaryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, shadow, size } = useTheme();
  const orders = useOrders();
  const refreshControl = usePullRefresh(refreshOrders);
  const reorder = useReorder();
  const o = id ? orders.get(id) : undefined;
  // A deep link can arrive before the orders list loads: wait a moment before calling the order missing.
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), SPEC.missingMs); return () => clearTimeout(t); }, []);

  const back = () => (router.canGoBack() ? router.back() : router.navigate(ROUTES.orders));
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };
  const help = <Button size="sm" variant="ghost" icon="help" onPress={() => router.push(ROUTES.support)}>{C.help}</Button>;

  if (!o) {
    const loading = !!supabase && !waited;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel={loading ? 'Loading order' : undefined} accessibilityLiveRegion="polite">
        <AppBar title={id ?? ''} onBack={back} surface actions={help} />
        {loading ? (
          <View style={{ ...side, paddingTop: space.s2, gap: space.s1_5 }}>
            {Array.from({ length: C.skeletons }, (_, i) => <Skeleton key={i} variant="row" />)}
          </View>
        ) : (
          <EmptyState art="basket" icon="receipt" title={C.empty.title} message={C.empty.message} action={C.empty.action} onAction={() => router.replace(ROUTES.orders)} />
        )}
      </View>
    );
  }

  const cancelled = o.status < 0;
  const delivered = o.status === 4;
  const addr = o.address;
  // What was charged for each line (server orders), else today's catalogue price (mock orders).
  const lines = o.items.flatMap((i) => {
    const p = getProduct(i.id);
    const name = i.name ?? p?.name;
    const price = i.price ?? p?.price;
    return name && price !== undefined ? [{ id: i.id, name, qty: i.qty, amount: price * i.qty }] : [];
  });
  const b = o.bill;
  const partWallet = !!o.wallet && o.wallet < o.total;
  // What happened to the money on a cancelled order: the wallet part comes straight back, the online part is refunded.
  const online = o.total - (o.wallet ?? 0);
  const refundLines = !cancelled ? [] : [
    ...(o.wallet ? [C.refund.wallet(formatINR(o.wallet))] : []),
    ...(online > 0 && o.paymentStatus === 'refunded' ? [C.refund.done(formatINR(online), o.payment)] : []),
    ...(online > 0 && o.paymentStatus === 'refund_pending' ? [C.refund.pending(formatINR(online), o.payment)] : []),
  ];
  if (cancelled && refundLines.length === 0) refundLines.push(C.refund.none);
  const payLabel = cancelled ? C.bill.payment(o.payment) : partWallet ? C.bill.paidViaSplit(o.payment) : C.bill.paidVia(o.payment);
  const statusLabel = cancelled ? C.cancelled : delivered ? C.delivered : '';
  const divider = <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.s1 }} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar onBack={back} surface actions={help}>
        <Text variant="subtitle" numberOfLines={1} accessibilityRole="header">{C.title(o.orderNumber ?? o.id)}</Text>
        <Text variant="caption" color="inkMuted" numberOfLines={1}>{C.subtitle(statusLabel, o.items.length, formatINR(o.total))}</Text>
      </AppBar>

      <ScrollView refreshControl={refreshControl} showsVerticalScrollIndicator={false} contentContainerStyle={{ ...side, paddingTop: space.s2, paddingBottom: space.s3, gap: space.s1_5 }}>
        <View
          accessible accessibilityLabel={C.routeLabel(STORE.name, addr ? `${addr.tag}, ${addr.line1}` : '')}
          style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s2 }}
        >
          <RouteEnd icon="store" title={STORE.name} line={STORE.area} />
          <View style={{ width: SPEC.well, alignItems: 'center', gap: SPEC.dot, paddingVertical: SPEC.dot }}>
            {Array.from({ length: SPEC.dots }, (_, i) => <View key={i} style={{ width: SPEC.dot, height: SPEC.dot, borderRadius: radius.full, backgroundColor: colors.borderStrong }} />)}
          </View>
          {addr ? <RouteEnd icon="home" title={addr.tag || addr.name} line={[addr.line1, addr.line2].filter(Boolean).join(', ')} /> : null}
        </View>

        <View style={{ backgroundColor: cancelled ? colors.errorSubtle : colors.brandSubtle, borderRadius: radius.lg, padding: space.s2, gap: space.s1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s1 }}>
            <Text variant="subtitle" color={cancelled ? 'errorInk' : 'brandInk'} style={{ flex: 1 }}>
              {cancelled ? C.cancelledOn(o.cancelledOn ?? o.cancelledAt) : C.deliveredOn(o.deliveredOn ?? o.deliveredAt)}
            </Text>
            {delivered && o.onTime ? <Badge tone="fresh" icon="check">{C.onTime}</Badge> : null}
          </View>
          {cancelled && o.cancelReason ? <Text variant="bodySm" color="errorInk">{o.cancelReason}</Text> : null}
          {cancelled ? refundLines.map((t) => (
            <View key={t} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s1 }}>
              <Icon name="refresh" size={16} color="errorInk" />
              <Text variant="bodySm" color="errorInk" style={{ flex: 1 }}>{t}</Text>
            </View>
          )) : null}
          {delivered && o.rider ? <Text variant="bodySm" color="brandInk">{C.by(o.rider.name)}</Text> : null}
        </View>

        {/* Both ratings show on every delivered order: empty stars until rated, each opens its own rating. */}
        {delivered ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s3, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: space.s2, paddingVertical: space.s0_5 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={C.rateLabel(o.rating?.order ?? 0)} onPress={() => router.push(ROUTES.rateOrder(o.id))} style={{ minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
              <Text variant="caption" color="inkMuted">{C.yourRating}</Text>
              <Rating value={o.rating?.order ?? 0} stars size={SPEC.star} />
            </Pressable>
            {o.rider ? (
              <Pressable accessibilityRole="button" accessibilityLabel={C.rateRiderLabel(o.rating?.rider ?? 0)} onPress={() => router.push(ROUTES.rateOrder(o.id, 'delivery'))} style={{ minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
                <Text variant="caption" color="inkMuted">{C.deliveryRating}</Text>
                <Rating value={o.rating?.rider ?? 0} stars size={SPEC.star} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <Card title={C.bill.title}>
          {lines.map((l) => <BillRow key={l.id} label={C.bill.line(l.name, l.qty)} value={formatINR(l.amount)} />)}
          {divider}
          {b ? (
            <>
              <BillRow label={C.bill.itemTotal} value={formatINR(b.subtotal)} />
              <BillRow label={C.bill.platform} value={formatINR(b.handling)} />
              {b.delivery > 0
                ? <BillRow label={C.bill.delivery} value={formatINR(b.delivery)} />
                : <BillRow label={C.bill.delivery} value={C.bill.free} tone="brand" was={b.deliveryWaived > 0 ? formatINR(b.deliveryWaived) : undefined} />}
              {b.rain > 0 ? <BillRow label={C.bill.rain} value={formatINR(b.rain)} /> : null}
              {b.discount > 0 ? <BillRow label={C.bill.coupon(b.coupon)} value={`− ${formatINR(b.discount)}`} tone="brand" /> : null}
              {/* We charge no tax today; shown as ₹0 because the bill was asked to list it. */}
              <BillRow label={C.bill.taxes} value={formatINR(0)} />
              {divider}
            </>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.s1 }}>
            <Text variant="bodySm" color="inkMuted" style={{ flexShrink: 1 }}>{payLabel}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s1 }}>
              <Text variant="label" style={{ fontFamily: FONT_FAMILY['700'] }}>{C.bill.total}</Text>
              <Text variant="subtitle" style={{ fontFamily: FONT_FAMILY['800'], fontVariant: ['tabular-nums'] }}>{formatINR(o.total)}</Text>
            </View>
          </View>
        </Card>
      </ScrollView>

      <View style={[{ ...side, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5), backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }, shadow.md]}>
        <Button block icon="refresh" onPress={() => reorder(o)}>{C.reorder}</Button>
      </View>

    </View>
  );
}
