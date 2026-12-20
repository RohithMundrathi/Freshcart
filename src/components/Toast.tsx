import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme, type ColorName } from '../theme';
import { Icon, type IconName } from './Icon';
import { EASE_OUT } from './Reveal';
import { Text } from './Text';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

const ICON: Record<ToastType, IconName> = { success: 'check', warning: 'alert', error: 'alert', info: 'info' };
const WELL: Record<ToastType, { bg: ColorName; fg: ColorName }> = {
  success: { bg: 'brandSubtle', fg: 'brandInk' },
  warning: { bg: 'accentSubtle', fg: 'accentInk' },
  error: { bg: 'errorSubtle', fg: 'errorInk' },
  info: { bg: 'infoSubtle', fg: 'info' },
};

/** Slide-in distance, px. */
const ENTER_OFFSET = 16;

export interface ToastProps {
  type?: ToastType;
  message: string;
  detail?: string;
  /** Shows a dismiss button. */
  onClose?: () => void;
  /** Text-link action (e.g. "Undo") and its handler. */
  action?: string;
  onAction?: () => void;
}

/** Floating message with a tinted icon well. Status is carried by icon and words, not colour alone. */
export function Toast({ type = 'success', message, detail, onClose, action, onAction }: ToastProps) {
  const { colors, space, size, radius, shadow, duration } = useTheme();
  const reduced = useReducedMotion();
  const enter = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) enter.value = withTiming(1, { duration: duration.base, easing: EASE_OUT });
  }, [reduced, duration.base, enter]);
  const animated = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * -ENTER_OFFSET }],
  }));

  const well = WELL[type];
  return (
    <Animated.View
      accessibilityRole={type === 'error' ? 'alert' : undefined}
      style={[
        {
          flexDirection: 'row', alignItems: 'center', gap: space.s1_5, paddingVertical: space.s1_5, paddingLeft: space.s1_5,
          paddingRight: space.s1, minHeight: size.touchMin + space.s1_5, borderRadius: radius.md, backgroundColor: colors.surfaceRaised,
          borderWidth: 1, borderColor: colors.border,
        },
        shadow.lg,
        animated,
      ]}
    >
      <View
        style={{
          width: size.touchMin - space.s1_5, height: size.touchMin - space.s1_5, borderRadius: radius.full,
          backgroundColor: colors[well.bg], alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Icon name={ICON[type]} size={18} strokeWidth={2.2} color={well.fg} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="label">{message}</Text>
        {detail ? <Text variant="bodySm" color="inkMuted">{detail}</Text> : null}
      </View>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={{ minHeight: size.touchMin, paddingHorizontal: space.s0_5, justifyContent: 'center' }}>
          <Text variant="label" color="brand">{action}</Text>
        </Pressable>
      ) : null}
      {onClose ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose}
          style={{ width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="x" size={16} color="inkMuted" />
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
