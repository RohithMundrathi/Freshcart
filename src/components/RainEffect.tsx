import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming,
} from 'react-native-reanimated';
import { useTheme, type ColorName } from '../theme';

/** Rain geometry from the web spec (`fk-rain`): drop width, fall distance and drift per cycle. */
const SPEC = { width: 1.5, fall: 220, drift: -36, top: -24 } as const;

export interface RainEffectProps {
  drops?: number;
  /** Fall speed multiplier. */
  speed?: number;
  opacity?: number;
  /** `onRain` on `rain` fills, `rain` on `rain-subtle`. */
  color?: ColorName;
  /** Slant in degrees. */
  angle?: number;
}

interface Drop { left: number; delay: number; duration: number; length: number; opacity: number }

function Streak({ drop, color, angle }: { drop: Drop; color: string; angle: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(drop.delay, withRepeat(withTiming(1, { duration: drop.duration, easing: Easing.linear }), -1));
    return () => cancelAnimation(t);
  }, [drop, t]);
  const fall = useAnimatedStyle(() => ({
    transform: [{ translateX: t.value * SPEC.drift }, { translateY: t.value * SPEC.fall }, { rotate: `${angle}deg` }],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', top: SPEC.top, left: `${drop.left}%`, width: SPEC.width, height: drop.length, borderRadius: 1, backgroundColor: color, opacity: drop.opacity },
        fall,
      ]}
    />
  );
}

/** Falling-rain layer. Fills its positioned parent, ignores touches, hidden from assistive tech and off under reduce-motion. */
export function RainEffect({ drops = 22, speed = 1, opacity = 0.55, color = 'onRain', angle = 12 }: RainEffectProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const list = useMemo<Drop[]>(() => Array.from({ length: drops }, (_, i) => {
    // Deterministic pseudo-random, the same sequence as the web version.
    const r = (n: number) => (Math.sin(i * 9301 + n * 49297) + 1) / 2;
    return { left: r(1) * 104 - 2, delay: r(2) * 1200, duration: ((0.55 + r(3) * 0.45) / speed) * 1000, length: 10 + r(4) * 12, opacity: 0.45 + r(5) * 0.55 };
  }), [drops, speed]);

  if (reduced) return null;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', opacity }}>
      {list.map((d, i) => <Streak key={i} drop={d} color={colors[color]} angle={angle} />)}
    </View>
  );
}
