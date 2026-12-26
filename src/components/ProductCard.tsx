import React from 'react';
import { Pressable, View } from 'react-native';
import { discountPct, MAX_LINE_QTY, packLabel, stockState, stockText } from '../models/product';
import type { Product } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { AddButton } from './AddButton';
import { DiscountBadge } from './DiscountBadge';
import { Icon } from './Icon';
import { OrganicBadge } from './OrganicBadge';
import { PriceTag } from './PriceTag';
import { ProduceArt } from './ProduceArt';
import { QuantityStepper } from './QuantityStepper';
import { Rating } from './Rating';
import { Text } from './Text';

/** Image area ratio (width ÷ height) from the web spec: 1 / 0.86. */
const MEDIA_ASPECT = 1 / 0.86;

export interface ProductCardProps {
  product: Product;
  /** Quantity in the cart; 0 shows the Add button. */
  qty?: number;
  wished?: boolean;
  onOpen?: (product: Product) => void;
  onWish?: (product: Product) => void;
  /** Called with the new quantity from Add (1) and from the stepper. */
  onQtyChange?: (product: Product, qty: number) => void;
  /** Fixed width for horizontal rails; omit to fill the grid cell. */
  width?: number;
}

/** Product tile: art with badges and a heart, name, rating, stock, price and Add / stepper. */
export function ProductCard({ product: p, qty = 0, wished, onOpen, onWish, onQtyChange, width }: ProductCardProps) {
  const { colors, space, radius, shadow, size } = useTheme();
  const off = discountPct(p);
  const stock = stockState(p);
  const out = stock === 'out';

  return (
    <View
      accessibilityLabel={p.name}
      style={[
        {
          backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s1, gap: space.s1,
          ...(width ? { width } : { alignSelf: 'stretch' }),
        },
        shadow.sm,
      ]}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${p.name}`} onPress={() => onOpen?.(p)} style={{ opacity: out ? 0.55 : 1 }}>
        <ProduceArt art={p.art} tint={p.tint} image={p.images?.[0]} style={{ width: '100%', aspectRatio: MEDIA_ASPECT, borderRadius: radius.md }} />
        <View style={{ position: 'absolute', top: space.s1, left: space.s1, gap: space.s0_5, alignItems: 'flex-start' }}>
          {off > 0 ? <DiscountBadge percent={off} size="sm" /> : null}
          {p.organic ? <OrganicBadge size="sm" /> : p.fresh ? <OrganicBadge kind="fresh" size="sm" /> : null}
        </View>
      </Pressable>

      {onWish ? (
        <Pressable
          accessibilityRole="button" accessibilityState={{ selected: !!wished }}
          accessibilityLabel={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          onPress={() => onWish(p)}
          hitSlop={space.s0_5 + space.s0_5 / 2}
          style={{
            position: 'absolute', top: space.s0_5, right: space.s0_5, width: size.controlHSm, height: size.controlHSm,
            borderRadius: radius.full, alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Icon name={wished ? 'heart-fill' : 'heart'} size={20} color={wished ? 'error' : 'inkMuted'} />
        </Pressable>
      ) : null}

      <View style={{ paddingHorizontal: space.s0_5, paddingBottom: space.s0_5, gap: space.s0_5 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={() => onOpen?.(p)}>
          <Text numberOfLines={1} style={{ fontFamily: FONT_FAMILY['600'] }}>{p.name}</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s0_5 + space.s0_5 / 2 }}>
          <Rating value={p.rating} count={p.reviews} size={12} />
          <Text
            variant="caption" numberOfLines={1} color={stock === 'low' ? 'accentInk' : out ? 'errorInk' : 'inkMuted'}
            style={[{ flexShrink: 1 }, stock !== 'in' && { fontFamily: FONT_FAMILY['600'] }]}
          >
            {stock === 'in' ? packLabel(p) : stockText(p)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.s0_5 + space.s0_5 / 2, marginTop: space.s0_5, minHeight: size.controlHSm }}>
          {/* No "/unit" here: at 360px a grid card is 158px wide and "₹60/dozen" plus Add or the stepper does not fit. The unit is in the meta row above. */}
          <PriceTag price={p.price} mrp={p.mrp} stacked />
          {qty > 0 ? (
            <QuantityStepper value={qty} onChange={(v) => onQtyChange?.(p, v)} max={Math.max(1, Math.min(p.stock, MAX_LINE_QTY))} label={`${p.name} quantity`} />
          ) : (
            <AddButton
              label={out ? 'Sold out' : undefined} icon="plus" tone="info" disabled={out} accessibilityLabel={`Add ${packLabel(p)} ${p.name} to cart`}
              onPress={() => onQtyChange?.(p, 1)}
            />
          )}
        </View>
      </View>
    </View>
  );
}
