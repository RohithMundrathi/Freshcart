import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { formatINR } from '../models/product';
import type { Product } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { LottieAnimation } from './LottieAnimation';
import { ProduceArt } from './ProduceArt';
import { Text } from './Text';

/** Bar, thumbnail and button measurements from the web spec (`fk-fcart`). */
const SPEC = { height: 56, thumb: 32, overlap: 10, cta: 40, burst: 44 } as const;

export interface FloatingCartSummaryProps {
  count: number;
  total: number;
  /** The first three are shown as overlapping thumbnails. */
  items?: Product[];
  onPress: () => void;
  cta?: string;
}

/** Dark bar above the bottom nav: thumbnails, item count, subtotal and a "View cart" pill. Hidden when the cart is empty. */
export function FloatingCartSummary({ count, total, items = [], onPress, cta = 'View cart' }: FloatingCartSummaryProps) {
  const { colors, space, radius, size, shadow } = useTheme();
  // When the count goes up, the thumbnails give way to the add-to-cart animation for one play, with a light tap.
  const prev = useRef(count);
  const [burst, setBurst] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (count > prev.current) {
      setBurst((b) => b + 1);
      setPlaying(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    prev.current = count;
  }, [count]);
  if (!count) return null;
  const thumbs = items.slice(0, 3);
  const thumbsWidth = thumbs.length * SPEC.thumb - Math.max(0, thumbs.length - 1) * SPEC.overlap;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${count} item${count === 1 ? '' : 's'}, ${formatINR(total)}. ${cta}`} onPress={onPress}
      style={[
        {
          flexDirection: 'row', alignItems: 'center', gap: space.s1_5, height: SPEC.height, paddingLeft: space.s2, paddingRight: space.s1,
          borderRadius: radius.lg, backgroundColor: colors.ink,
        },
        shadow.md,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: Math.max(thumbsWidth, SPEC.burst) }}>
        {playing ? (
          // The bar's text colour, so the cart reads on the dark bar in both themes.
          <LottieAnimation name="add-to-cart" size={SPEC.burst} tint={colors.surface} playKey={burst} accessible={false} onComplete={() => setPlaying(false)} />
        ) : thumbs.map((p, i) => (
          <ProduceArt
            key={p.id} art={p.art} tint={p.tint} round size={SPEC.thumb}
            style={{ borderWidth: 2, borderColor: colors.ink, marginLeft: i === 0 ? 0 : -SPEC.overlap, boxSizing: 'content-box' }}
          />
        ))}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="caption" color="surface" style={{ opacity: 0.8 }}>{`${count} item${count > 1 ? 's' : ''}`}</Text>
        <Text variant="subtitle" color="surface" style={{ fontFamily: FONT_FAMILY['700'], fontVariant: ['tabular-nums'] }}>{formatINR(total)}</Text>
      </View>
      <View
        style={{
          height: SPEC.cta, minWidth: size.touchMin, paddingLeft: space.s1_5 + space.s0_5 / 2, paddingRight: space.s1, borderRadius: radius.md,
          backgroundColor: colors.brand, flexDirection: 'row', alignItems: 'center', gap: space.s0_5,
        }}
      >
        <Text variant="label" color="onBrand" style={{ fontFamily: FONT_FAMILY['700'] }}>{cta}</Text>
        <Icon name="chev-right" size={16} strokeWidth={2.2} color="onBrand" />
      </View>
    </Pressable>
  );
}
