import React, { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { formatINR } from '../models/product';
import type { Product } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { PopIn } from './PopIn';
import { ProduceArt } from './ProduceArt';
import { Text } from './Text';

/** Pill and thumbnail measurements (Swiggy Instamart-style cart pill). */
const SPEC = { height: 56, thumb: 32, overlap: 12 } as const;

export interface FloatingCartSummaryProps {
  count: number;
  /** Read out to screen readers only. */
  total: number;
  /** Cart products in the order they were added; the newest three are shown as overlapping thumbnails. */
  items?: Product[];
  onPress: () => void;
  cta?: string;
}

/** Centred brand pill above the bottom nav: newest three thumbnails, "View cart", item count and a chevron. Hidden when the cart is empty. */
export function FloatingCartSummary({ count, total, items = [], onPress, cta = 'View cart' }: FloatingCartSummaryProps) {
  const { colors, space, radius, shadow, duration } = useTheme();
  const prev = useRef(count);
  useEffect(() => {
    if (count > prev.current) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    prev.current = count;
  }, [count]);
  if (!count) return null;
  // Keyed by id, so only a newly added product mounts and pops in; the rest slide along.
  const thumbs = items.slice(-3).reverse();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${count} item${count === 1 ? '' : 's'}, ${formatINR(total)}. ${cta}`} onPress={onPress}
      style={({ pressed }) => [
        {
          alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.s1_5, height: SPEC.height,
          paddingLeft: space.s1, paddingRight: space.s2, borderRadius: radius.full, backgroundColor: colors.brand, opacity: pressed ? 0.9 : 1,
        },
        shadow.md,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {thumbs.map((p, i) => (
          <PopIn key={p.id} duration={duration.base} style={{ marginLeft: i === 0 ? 0 : -SPEC.overlap, zIndex: thumbs.length - i }}>
            <ProduceArt
              art={p.art} tint={p.tint} image={p.images?.[0]} round size={SPEC.thumb}
              style={{ borderWidth: 2, borderColor: colors.onBrand, boxSizing: 'content-box' }}
            />
          </PopIn>
        ))}
      </View>
      <View>
        <Text variant="label" color="onBrand" style={{ fontFamily: FONT_FAMILY['700'] }}>{cta}</Text>
        <Text variant="caption" color="onBrand" style={{ opacity: 0.85, fontVariant: ['tabular-nums'] }}>{`${count} item${count > 1 ? 's' : ''}`}</Text>
      </View>
      <Icon name="chev-right" size={20} strokeWidth={2.4} color="onBrand" />
    </Pressable>
  );
}
