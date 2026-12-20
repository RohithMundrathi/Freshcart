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
import { Text } from './Text';

/** Thumbnail edge and how many show before "+n" (web reference). */
const SPEC = { thumb: 44, maxThumbs: 4 } as const;

export interface OrderCardProps {
  order: Order;
  /** The order's products, in line order. */
  products: Product[];
  onOpen: (order: Order) => void;
  /** Button row under the summary. */
  actions: React.ReactNode;
}

/** Order summary card: number and time, status badge, thumbnails and total, a progress row (active), delivery or cancel note, and actions. */
export function OrderCard({ order: o, products, onOpen, actions }: OrderCardProps) {
  const { colors, space, radius, shadow } = useTheme();
  const active = o.status >= 0 && o.status < 4;
  const delivered = o.status === 4;
  const cancelled = o.status < 0;
  return (
    <View style={[{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: 'hidden' }, shadow.sm]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Order ${o.id} details`} onPress={() => onOpen(o)} style={{ padding: space.s2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.s1 }}>
          <View style={{ flexShrink: 1 }}>
            <Text variant="subtitle">{ORDERS.order(o.id)}</Text>
            <Text variant="caption" color="inkMuted">{o.placedAt}</Text>
          </View>
          <Badge tone={delivered ? 'organic' : cancelled ? 'neutral' : 'deal'}>
            {cancelled ? ORDERS.cancelledLabel : delivered ? ORDERS.deliveredLabel : ORDER_STEPS[o.status]}
          </Badge>
        </View>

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
        {delivered ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2, marginTop: space.s1_5 }}>
            <Icon name="check" size={16} color="brandStrong" />
            <Text variant="bodySm" color="brandStrong" style={{ fontFamily: FONT_FAMILY['600'], flex: 1 }}>{ORDERS.delivered(o.deliveredAt)}</Text>
          </View>
        ) : null}
        {cancelled ? <Text variant="bodySm" color="inkMuted" style={{ marginTop: space.s1_5 }}>{o.cancelReason}</Text> : null}
      </Pressable>
      <View style={{ flexDirection: 'row', gap: space.s1, paddingHorizontal: space.s2, paddingBottom: space.s2 }}>{actions}</View>
    </View>
  );
}
