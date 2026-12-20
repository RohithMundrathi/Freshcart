import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { EASE_OUT } from './Reveal';

export interface PopInProps {
  children: React.ReactNode;
  /** Animation length in ms. */
  duration: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Scales .6 → 1.06 → 1 while fading in over the first 60% (the reference's `fk-splash-logo`).
 * Shows instantly under reduce-motion.
 */
export function PopIn({ children, duration, style }: PopInProps) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) { progress.value = 1; return; }
    progress.value = withTiming(1, { duration, easing: EASE_OUT });
  }, [reduced, duration, progress]);

  const animated = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6, 1], [0, 1, 1]),
    transform: [{ scale: interpolate(progress.value, [0, 0.6, 1], [0.6, 1.06, 1]) }],
  }));

  return <Animated.View style={[animated, style]}>{children}</Animated.View>;
}
