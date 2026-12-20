import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { formatINR } from '../models/product';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Bar height from the web spec. */
const BAR = 6;

export interface DeliveryProgressProps {
  /** Cart subtotal. */
  subtotal: number;
  /** Subtotal at which delivery becomes free. */
  freeAbove: number;
}

/** Free-delivery nudge: truck, "Add ₹n more for free delivery" (or the unlocked message) and a brand progress bar. */
export function DeliveryProgress({ subtotal, freeAbove }: DeliveryProgressProps) {
  const { colors, space, radius, duration } = useTheme();
  const reduced = useReducedMotion();
  const left = Math.max(0, freeAbove - subtotal);
  const fill = useSharedValue(Math.min(1, subtotal / freeAbove));
  useEffect(() => {
    const to = Math.min(1, subtotal / freeAbove);
    fill.value = reduced ? to : withTiming(to, { duration: duration.slow });
  }, [subtotal, freeAbove, reduced, duration.slow, fill]);
  const bar = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const bold = { fontFamily: FONT_FAMILY['700'] } as const;

  return (
    <View
      accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, subtotal / freeAbove) * 100) }}
      style={{ padding: space.s1_5, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
        <Icon name="truck" size={18} color="brand" />
        <Text variant="bodySm" style={{ flex: 1 }}>
          {left > 0 ? (
            <>{'Add '}<Text variant="bodySm" style={{ ...bold, fontVariant: ['tabular-nums'] }}>{formatINR(left)}</Text>{' more for '}<Text variant="bodySm" style={bold}>free delivery</Text></>
          ) : (
            <><Text variant="bodySm" style={bold}>Yay! Free delivery</Text>{' unlocked on this order'}</>
          )}
        </Text>
      </View>
      <View style={{ height: BAR, borderRadius: BAR / 2, backgroundColor: colors.surfaceSunken, marginTop: space.s1_5 - space.s0_5 / 2, overflow: 'hidden' }}>
        <Animated.View style={[{ height: '100%', backgroundColor: colors.brand, borderRadius: BAR / 2 }, bar]} />
      </View>
    </View>
  );
}
