import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme';

/** Dot and active-pill widths from the web spec. */
const DOT = 8;
const ACTIVE_WIDTH = 22;

export interface PagerDotsProps {
  count: number;
  /** Zero-based current page. */
  index: number;
  onChange: (index: number) => void;
}

function Dot({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  const { colors, duration, space, size } = useTheme();
  const reduced = useReducedMotion();
  const shape = useAnimatedStyle(() => ({
    width: withTiming(active ? ACTIVE_WIDTH : DOT, { duration: reduced ? 0 : duration.base }),
  }));
  // The dot is 8px; extend the hit area vertically to the 44px minimum. Horizontally the 6px gap is all the room there is.
  const slop = (size.touchMin - DOT) / 2;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }}
      hitSlop={{ top: slop, bottom: slop, left: space.s0_5 / 2 + 1, right: space.s0_5 / 2 + 1 }}
      onPress={onPress}
    >
      <Animated.View style={[{ height: DOT, borderRadius: DOT / 2, backgroundColor: active ? colors.brand : colors.borderStrong }, shape]} />
    </Pressable>
  );
}

/** Page indicator: the current page is a 22px `brand` pill, the others 8px `border-strong` dots. */
export function PagerDots({ count, index, onChange }: PagerDotsProps) {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2 }}>
      {Array.from({ length: count }, (_, n) => (
        <Dot key={n} active={n === index} label={`Slide ${n + 1}`} onPress={() => onChange(n)} />
      ))}
    </View>
  );
}
