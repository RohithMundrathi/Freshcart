import React from 'react';
import { Pressable, View } from 'react-native';
import { ORDER_STEPS } from '../data/catalog';
import { ORDERS } from '../data/orders';
import { formatINR } from '../models/product';
import type { Order, Product } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Badge } from './Badge';
import { Icon } from './Icon';
import { OrderTimeline } from './OrderTimeline';
import { ProduceArt } from './ProduceArt';
import { Rating } from './Rating';
import { Text } from './Text';

/** Thumbnail edge and how many show before "+n" (web reference). */
const SPEC = { thumb: 44, maxThumbs: 4, maxLines: 3, star: 12 } as const;

export interface OrderCardProps {
  order: Order;
  /** The order's products, in line order. */
  products: Product[];
  onOpen: (order: Order) => void;
  /** Delivered orders: the rating stars (or Rate order) were tapped; `delivery` for the delivery partner's stars. */
  onRate: (order: Order, focus?: 'delivery') => void;
  /** Button row under the summary. */
  actions: React.ReactNode;
}

/**
 * Order summary card. Active: number and time, status badge, thumbnails and total, progress row, actions.
 * Completed / cancelled: "1 x Item" lines, your rating beside the delivery rating (or Rate order), the actions (Reorder),
 * then the delivered or cancelled date and time beside the total bill.
 */
export function OrderCard({ order: o, products, onOpen, onRate, actions }: OrderCardProps) {
  const { colors, space, radius, shadow, size } = useTheme();
  // Compact 36px rating controls keep a 44px hit area.
  const hit = (size.touchMin - size.controlHSm) / 2;
  const active = o.status >= 0 && o.status < 4;
  const delivered = o.status === 4;
  const cancelled = o.status < 0;
  const card = [{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: 'hidden' as const }, shadow.sm];
  const header = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.s1 }}>
      <View style={{ flexShrink: 1 }}>
        <Text variant="subtitle">{ORDERS.order(o.id)}</Text>
        <Text variant="caption" color="inkMuted">{o.placedAt}</Text>
      </View>
      <Badge tone={delivered ? 'organic' : cancelled ? 'neutral' : 'deal'}>
        {cancelled ? ORDERS.cancelledLabel : delivered ? ORDERS.deliveredLabel : ORDER_STEPS[o.status]}
      </Badge>
    </View>
  );

  if (!active) {
    const names = o.items.map((it, i) => ({ qty: it.qty, name: it.name ?? products.find((p) => p.id === it.id)?.name ?? products[i]?.name ?? '' }));
    const divider = { height: 1, backgroundColor: colors.border, marginVertical: space.s1_5 };
    return (
      <View style={card}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Order ${o.id} details`} onPress={() => onOpen(o)} style={{ padding: space.s2, paddingBottom: space.s1_5 }}>
          {header}
          <View style={{ marginTop: space.s1_5, gap: space.s0_5 }}>
            {names.slice(0, SPEC.maxLines).map((l, i) => <Text key={i} variant="bodySm" numberOfLines={1}>{ORDERS.line(l.qty, l.name)}</Text>)}
            {names.length > SPEC.maxLines ? <Text variant="caption" color="inkMuted">{ORDERS.moreItems(names.length - SPEC.maxLines)}</Text> : null}
          </View>
          {delivered ? (
            <>
              <View style={divider} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s3 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={ORDERS.rateLabel(o.rating?.order)} onPress={() => onRate(o)} hitSlop={hit} style={{ minHeight: size.controlHSm, flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
                  {o.rating?.order ? (
                    <>
                      <Text variant="caption" color="inkMuted">{ORDERS.yourRating}</Text>
                      <Rating value={o.rating.order} stars size={SPEC.star} />
                    </>
                  ) : (
                    <>
                      <Icon name="star-fill" size={SPEC.star} color="accent" />
                      <Text variant="bodySm" color="brandStrong" style={{ fontFamily: FONT_FAMILY['600'] }}>{ORDERS.rateOrder}</Text>
                    </>
                  )}
                </Pressable>
                {o.rider && (o.rating?.order || o.rating?.rider) ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={ORDERS.rateRiderLabel(o.rating?.rider)} onPress={() => onRate(o, 'delivery')} hitSlop={hit} style={{ minHeight: size.controlHSm, flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
                    <Text variant="caption" color="inkMuted">{ORDERS.deliveryRating}</Text>
                    <Rating value={o.rating?.rider ?? 0} stars size={SPEC.star} />
                  </Pressable>
                ) : null}
              </View>
            </>
          ) : null}
          {cancelled && o.cancelReason ? <Text variant="caption" color="inkMuted" style={{ marginTop: space.s1 }}>{o.cancelReason}</Text> : null}
        </Pressable>
        <View style={{ flexDirection: 'row', gap: space.s1, paddingHorizontal: space.s2 }}>{actions}</View>
        <View style={{ ...divider, marginHorizontal: space.s2, marginBottom: 0 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s1, paddingHorizontal: space.s2, paddingVertical: space.s1_5 }}>
          <Text variant="caption" color="inkMuted" style={{ flexShrink: 1 }}>{delivered ? ORDERS.delivered(o.deliveredAt) : ORDERS.cancelledOn(o.cancelledAt)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s0_5 }}>
            <Text variant="caption" color="inkMuted">{ORDERS.total}</Text>
            <Text variant="subtitle" style={{ fontVariant: ['tabular-nums'] }}>{formatINR(o.total)}</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Order ${o.id} details`} onPress={() => onOpen(o)} style={{ padding: space.s2 }}>
        {header}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1, marginTop: space.s1_5 + space.s0_5 / 2 }}>
          {products.slice(0, SPEC.maxThumbs).map((p) => <ProduceArt key={p.id} art={p.art} tint={p.tint} size={SPEC.thumb} style={{ borderRadius: radius.md }} />)}
          {products.length > SPEC.maxThumbs ? <Text variant="caption" color="inkMuted">{`+${products.length - SPEC.maxThumbs}`}</Text> : null}
          <View style={{ flex: 1 }} />
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="caption" color="inkMuted">{ORDERS.items(o.items.length)}</Text>
            <Text variant="subtitle" style={{ fontVariant: ['tabular-nums'] }}>{formatINR(o.total)}</Text>
          </View>
        </View>

        {active ? <View style={{ marginTop: space.s1_5 + space.s0_5 / 2 }}><OrderTimeline steps={ORDER_STEPS} current={o.status} horizontal /></View> : null}
      </Pressable>
      <View style={{ flexDirection: 'row', gap: space.s1, paddingHorizontal: space.s2, paddingBottom: space.s2 }}>{actions}</View>
    </View>
  );
}
