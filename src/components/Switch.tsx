import React, { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme';

/** Track and thumb from the web spec: 44 × 26 track, 20px thumb inset 3px. */
const SPEC = { width: 44, height: 26, thumb: 20, inset: 3 } as const;

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Names the switch for assistive tech; also show a visible label beside it. */
  label: string;
}

/** 44 × 26 toggle: on = `brand`, off = `border-strong`. */
export function Switch({ checked, onChange, label }: SwitchProps) {
  const { colors, duration, size, shadow } = useTheme();
  const reduced = useReducedMotion();
  const on = useSharedValue(checked ? 1 : 0);
  useEffect(() => { on.value = reduced ? (checked ? 1 : 0) : withTiming(checked ? 1 : 0, { duration: duration.fast }); }, [checked, reduced, duration.fast, on]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: on.value * (SPEC.width - SPEC.thumb - SPEC.inset * 2) }] }));
  return (
    <Pressable
      accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked }} onPress={() => onChange(!checked)}
      hitSlop={(size.touchMin - SPEC.height) / 2}
      style={{ width: SPEC.width, height: SPEC.height, borderRadius: SPEC.height / 2, backgroundColor: checked ? colors.brand : colors.borderStrong, justifyContent: 'center', paddingLeft: SPEC.inset }}
    >
      <Animated.View style={[{ width: SPEC.thumb, height: SPEC.thumb, borderRadius: SPEC.thumb / 2, backgroundColor: colors.surface }, shadow.sm, thumb]} />
    </Pressable>
  );
}
