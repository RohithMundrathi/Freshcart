import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';

/** The design system's easing: cubic-bezier(.2, .8, .2, 1). */
export const EASE_OUT = Easing.bezier(0.2, 0.8, 0.2, 1);

export interface RevealProps {
  children: React.ReactNode;
  /** Wait this long (ms) before starting; hidden until then. */
  delay?: number;
  /** Animation length in ms. */
  duration: number;
  /** Starting distance from the resting position, in px. */
  offset: number;
  /** `y` rises from below (default); `x` slides in from the right. Use offset 0 for a plain fade. */
  axis?: 'x' | 'y';
  style?: StyleProp<ViewStyle>;
}

/** Rises into place while fading in (the reference's `fk-splash-rise`). Shows instantly under reduce-motion. */
export function Reveal({ children, delay = 0, duration, offset, axis = 'y', style }: RevealProps) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) { progress.value = 1; return; }
    progress.value = withDelay(delay, withTiming(1, { duration, easing: EASE_OUT }));
  }, [reduced, delay, duration, progress]);

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: axis === 'y' ? [{ translateY: (1 - progress.value) * offset }] : [{ translateX: (1 - progress.value) * offset }],
  }));

  return <Animated.View style={[animated, style]}>{children}</Animated.View>;
}
