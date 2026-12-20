import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat,
  withSequence, withTiming,
} from 'react-native-reanimated';

export interface FloatProps {
  children: React.ReactNode;
  /** Peak lift in px. */
  amplitude: number;
  /** One full up-and-down cycle in ms. */
  period: number;
  /** Wait this long (ms) before the first cycle. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
}

/** Gentle endless bob (the reference's `fk-splash-float`). Stays still under reduce-motion. */
export function Float({ children, amplitude, period, delay = 0, style }: FloatProps) {
  const reduced = useReducedMotion();
  const lift = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    const leg = { duration: period / 2, easing: Easing.inOut(Easing.ease) };
    lift.value = withDelay(delay, withRepeat(withSequence(withTiming(-amplitude, leg), withTiming(0, leg)), -1));
    return () => cancelAnimation(lift);
  }, [reduced, amplitude, period, delay, lift]);

  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));

  return <Animated.View style={[animated, style]}>{children}</Animated.View>;
}
