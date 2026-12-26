import React from 'react';
import { Pressable, View } from 'react-native';
import { unitLabel } from '../models/product';
import type { Product } from '../models/types';
import { useTheme } from '../theme';
import { PriceTag } from './PriceTag';
import { ProduceArt } from './ProduceArt';
import { QuantityStepper } from './QuantityStepper';
import { Text } from './Text';

/** Art tile edge from the web spec. */
const SPEC = { art: 76 } as const;

export interface ProductRowProps {
  product: Product;
  /** Shows the outline stepper when set (cart rows). Omit for saved / wishlist rows. */
  qty?: number;
  onQtyChange?: (product: Product, qty: number) => void;
  onOpen?: (product: Product) => void;
  /** Top-right of the name line (line total). */
  meta?: React.ReactNode;
  /** Bottom-left of the row, opposite the stepper (links or an action button). */
  children?: React.ReactNode;
}

/** Horizontal product line for the cart, saved items and wishlist: art, name, price and a bottom row for actions. */
export function ProductRow({ product: p, qty, onQtyChange, onOpen, meta, children }: ProductRowProps) {
  const { colors, space, radius } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s1_5 - space.s0_5 / 2, backgroundColor: colors.surface,
        borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg,
      }}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${p.name}`} onPress={() => onOpen?.(p)}>
        <ProduceArt art={p.art} tint={p.tint} image={p.images?.[0]} style={{ width: SPEC.art, height: SPEC.art, borderRadius: radius.md }} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0, gap: space.s0_5 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s1 }}>
          <Text variant="subtitle" numberOfLines={1} style={{ flexShrink: 1 }}>{p.name}</Text>
          {meta}
        </View>
        <PriceTag price={p.price} mrp={p.mrp} unit={unitLabel(p)} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s1 }}>
          <View style={{ flexShrink: 1 }}>{children}</View>
          {qty != null ? <QuantityStepper value={qty} onChange={(v) => onQtyChange?.(p, v)} variant="outline" label={`${p.name} quantity`} /> : null}
        </View>
      </View>
    </View>
  );
}
