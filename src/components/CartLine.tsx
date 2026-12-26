import React from 'react';
import { Pressable, View } from 'react-native';
import { CART } from '../data/cart';
import { formatINR, unitLabel } from '../models/product';
import type { Product } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { ProduceArt } from './ProduceArt';
import { QuantityStepper } from './QuantityStepper';
import { SortDropdown, type SortOption } from './SortDropdown';
import { Text } from './Text';

/** Art tile edge for a line inside the cart's items card. */
const SPEC = { art: 56 } as const;

export interface CartLineProps {
  product: Product;
  qty: number;
  onQtyChange: (product: Product, qty: number) => void;
  onOpen: (product: Product) => void;
  /** Other pack sizes (value = product id, label = pack). With two or more, the pack shows as a dropdown. */
  packs?: SortOption[];
  onPack?: (productId: string) => void;
  /** Under the pack (Save for later / Remove links). */
  children?: React.ReactNode;
}

/** One line of the cart's items card: art, name, pack (a dropdown when the item comes in other packs), stepper and line total. */
export function CartLine({ product: p, qty, onQtyChange, onOpen, packs, onPack, children }: CartLineProps) {
  const { space, radius } = useTheme();
  const pack = p.pack ?? unitLabel(p);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s1_5, paddingVertical: space.s1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${p.name}`} onPress={() => onOpen(p)}>
        <ProduceArt art={p.art} tint={p.tint} image={p.images?.[0]} style={{ width: SPEC.art, height: SPEC.art, borderRadius: radius.md }} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0, gap: space.s0_5 }}>
        <Text variant="label" numberOfLines={2}>{p.name}</Text>
        {packs && packs.length > 1 && onPack ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <SortDropdown value={p.id} options={packs} onChange={onPack} icon={null} align="left" a11yLabel={(c) => CART.pack(p.name, c)} />
          </View>
        ) : (
          <Text variant="caption" color="inkMuted">{pack}</Text>
        )}
        {children}
      </View>
      <View style={{ alignItems: 'flex-end', gap: space.s1 }}>
        <QuantityStepper value={qty} onChange={(v) => onQtyChange(p, v)} variant="outline" label={`${p.name} quantity`} />
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="label" style={{ fontFamily: FONT_FAMILY['700'], fontVariant: ['tabular-nums'] }}>{formatINR(p.price * qty)}</Text>
          {p.mrp > p.price ? (
            <Text variant="caption" color="inkSubtle" style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{formatINR(p.mrp * qty)}</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}
