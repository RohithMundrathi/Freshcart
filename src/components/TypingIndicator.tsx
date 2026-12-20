import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { Text } from './Text';

/** Three pulsing dots, 6px each, staggered by 150ms. */
const SPEC = { dot: 6, pulseMs: 400, stagger: 150, lo: 0.3 } as const;

function Dot({ i }: { i: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const o = useSharedValue(reduced ? 1 : SPEC.lo);
  useEffect(() => {
    if (reduced) return;
    o.value = withDelay(i * SPEC.stagger, withRepeat(withSequence(withTiming(1, { duration: SPEC.pulseMs, easing: Easing.inOut(Easing.quad) }), withTiming(SPEC.lo, { duration: SPEC.pulseMs })), -1));
    return () => cancelAnimation(o);
  }, [i, reduced, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width: SPEC.dot, height: SPEC.dot, borderRadius: SPEC.dot / 2, backgroundColor: colors.inkMuted }, style]} />;
}

/** "Tara is typing…" with animated dots. Announced politely once. */
export function TypingIndicator({ label }: { label: string }) {
  const { space } = useTheme();
  return (
    <View accessible accessibilityLiveRegion="polite" accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
      <View style={{ flexDirection: 'row', gap: space.s0_5 / 2 + 1 }}>{[0, 1, 2].map((i) => <Dot key={i} i={i} />)}</View>
      <Text variant="bodySm" color="inkMuted">{label}</Text>
    </View>
  );
}
