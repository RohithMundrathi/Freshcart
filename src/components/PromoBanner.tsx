import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Badge } from './Badge';
import { Button } from './Button';
import { LottieAnimation } from './LottieAnimation';
import { Text } from './Text';

/** Promo geometry from the reference HomeScreen (shop.jsx): decorative shapes and text column. */
const SPEC = {
  minHeight: 168, textShare: '62%',
  disc: { size: 200, right: -40, top: -40, opacity: 0.55 },
  sun: { size: 34, right: 70, top: 14 },
  art: { size: 164, right: -6, bottom: -8 },
  titleSize: 22, titleLine: 26, offSize: 20,
} as const;

export interface PromoBannerProps {
  badge: string;
  title: string;
  /** Text before the emphasised offer, e.g. "Up to". */
  lead: string;
  offer: string;
  action: string;
  onPress: () => void;
}

/** Brand-green hero card with a basket, a sun and a "Shop Now" button. The card is not a tap target; the button is. */
export function PromoBanner({ badge, title, lead, offer, action, onPress }: PromoBannerProps) {
  const { colors, space, radius } = useTheme();
  return (
    <View style={{ minHeight: SPEC.minHeight, overflow: 'hidden', borderRadius: radius.xl, backgroundColor: colors.brand, padding: space.s2 + space.s0_5 }}>
      <View
        importantForAccessibility="no-hide-descendants" pointerEvents="none"
        style={{
          position: 'absolute', right: SPEC.disc.right, top: SPEC.disc.top, width: SPEC.disc.size, height: SPEC.disc.size,
          borderRadius: radius.full, backgroundColor: colors.brandStrong, opacity: SPEC.disc.opacity,
        }}
      />
      <View
        importantForAccessibility="no-hide-descendants" pointerEvents="none"
        style={{ position: 'absolute', right: SPEC.sun.right, top: SPEC.sun.top, width: SPEC.sun.size, height: SPEC.sun.size, borderRadius: radius.full, backgroundColor: colors.accent }}
      />
      <View pointerEvents="none" style={{ position: 'absolute', right: SPEC.art.right, bottom: SPEC.art.bottom }}>
        {/* Decorative (the banner text says the offer). The basket's shadow is its only ink, so it takes the banner's darker green. */}
        <LottieAnimation name="basket-bounce" size={SPEC.art.size} tint={colors.brandStrong} accessible={false} />
      </View>

      <View style={{ maxWidth: SPEC.textShare, alignItems: 'flex-start' }}>
        <Badge tone="deal">{badge}</Badge>
        <Text
          color="onBrand" accessibilityRole="header"
          style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.titleSize, lineHeight: SPEC.titleLine, letterSpacing: -0.4, marginTop: space.s1 + space.s0_5 / 2, marginBottom: space.s0_5 / 2 }}
        >
          {title}
        </Text>
        <Text color="onBrand" style={{ fontFamily: FONT_FAMILY['600'] }}>
          {`${lead} `}
          <Text color="onBrand" style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.offSize }}>{offer}</Text>
        </Text>
        <Button variant="light" size="sm" iconRight="chev-right" onPress={onPress} style={{ marginTop: space.s1_5 + space.s0_5 / 2 }}>{action}</Button>
      </View>
    </View>
  );
}
