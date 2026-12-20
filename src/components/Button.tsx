import React, { useEffect, useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { FONT_FAMILY, useTheme, type ColorName } from '../theme';
import { Icon, ICON_SIZE, ICON_STROKE, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'ghost' | 'light' | 'danger' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  /** Sentence-case label, verb first, 1–3 words. Prices may sit in it ("Pay ₹250"). Omit for an icon-only button. */
  children?: string;
  variant?: ButtonVariant;
  /** `sm` 36px (cards) · `md` 48px · `lg` 56px (sticky footers). */
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  /** Custom element before the label (e.g. a brand monogram); shown instead of `icon`. */
  leading?: React.ReactNode;
  /** Fill the parent's width. */
  block?: boolean;
  /** Shows a spinner and disables. */
  loading?: boolean;
  disabled?: boolean;
  /** Trim the side padding so a label fits a narrow share of a row (sticky footers). */
  tight?: boolean;
  onPress?: () => void;
  /** Required for an icon-only button. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

interface Look { bg: ColorName | null; pressedBg: ColorName | null; fg: ColorName; border: ColorName | null }

const LOOK: Record<ButtonVariant, Look> = {
  primary: { bg: 'brand', pressedBg: 'brandStrong', fg: 'onBrand', border: null },
  secondary: { bg: 'surface', pressedBg: 'surfaceSunken', fg: 'ink', border: 'borderStrong' },
  tonal: { bg: 'brandSubtle', pressedBg: 'brandSubtle', fg: 'brandInk', border: null },
  /** Inverse of primary: a `surface` button for use on brand fills (promo banner). */
  light: { bg: 'surface', pressedBg: 'surfaceSunken', fg: 'ink', border: null },
  ghost: { bg: null, pressedBg: 'brandSubtle', fg: 'brand', border: null },
  danger: { bg: 'surface', pressedBg: 'errorSubtle', fg: 'errorInk', border: 'error' },
  destructive: { bg: 'errorInk', pressedBg: 'errorInk', fg: 'surface', border: null },
};

const DISABLED_OPACITY = 0.45;
const PRESSED_SCALE = 0.98;
const SPIN_MS = 700;

function Spinner({ color }: { color: string }) {
  const { space } = useTheme();
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    turn.value = withRepeat(withTiming(360, { duration: SPIN_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [reduced, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const edge = space.s2 + space.s0_5 / 2;
  return (
    <Animated.View
      style={[{ width: edge, height: edge, borderRadius: edge / 2, borderWidth: space.s0_5 / 2, borderColor: color, borderRightColor: 'transparent' }, spin]}
    />
  );
}

export function Button({
  children, variant = 'primary', size = 'md', icon, iconRight, leading, block, loading, disabled, tight, onPress, accessibilityLabel, style,
}: ButtonProps) {
  const { colors, space, radius, size: dim, duration, type } = useTheme();
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const look = LOOK[variant];
  const inactive = disabled || loading;
  const iconOnly = !children;

  const press = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const setPress = (on: boolean) => {
    setPressed(on);
    scale.value = withTiming(on ? PRESSED_SCALE : 1, { duration: duration.fast });
  };

  const height = size === 'sm' ? dim.controlHSm : size === 'lg' ? dim.controlH + space.s1 : dim.controlH;
  const fontSize = size === 'sm' ? type.label.fontSize : type.body.fontSize;
  const fg = colors[look.fg];
  const fill = look.bg && colors[pressed && !inactive ? look.pressedBg ?? look.bg : look.bg];
  const ghostFill = !look.bg && pressed && !inactive && look.pressedBg ? colors[look.pressedBg] : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      onPressIn={() => setPress(true)}
      onPressOut={() => setPress(false)}
      // `sm` is 36px tall; extend the hit area to the 44px minimum.
      hitSlop={size === 'sm' ? { top: (dim.touchMin - dim.controlHSm) / 2, bottom: (dim.touchMin - dim.controlHSm) / 2 } : undefined}
      style={[block ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }, style]}
    >
      <Animated.View
        style={[
          {
            height, borderRadius: size === 'sm' ? radius.sm : radius.md, minWidth: dim.touchMin,
            ...(iconOnly ? { width: height } : null),
            paddingHorizontal: iconOnly ? 0 : tight ? space.s0_5 : variant === 'ghost' ? space.s1_5 : size === 'sm' ? space.s1_5 : space.s2 + space.s0_5,
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s1,
            backgroundColor: fill ?? ghostFill ?? 'transparent',
            borderWidth: look.border ? 1 : 0, borderColor: look.border ? colors[look.border] : undefined,
            opacity: disabled ? DISABLED_OPACITY : 1,
          },
          press,
        ]}
      >
        {loading ? <Spinner color={fg} /> : leading ? leading : icon ? (
          <Icon
            name={icon} color={look.fg}
            size={iconOnly ? ICON_SIZE.nav : size === 'sm' ? ICON_SIZE.inline : ICON_SIZE.md}
            strokeWidth={iconOnly ? ICON_STROKE.active + 0.1 : ICON_STROKE.rest}
          />
        ) : null}
        {children ? (
          <Text
            numberOfLines={1}
            color={look.fg}
            style={{ fontFamily: FONT_FAMILY['700'], fontSize, lineHeight: type.label.lineHeight, letterSpacing: 0.1 }}
          >
            {children}
          </Text>
        ) : null}
        {iconRight && !loading ? <Icon name={iconRight} size={size === 'sm' ? ICON_SIZE.inline : ICON_SIZE.md} color={look.fg} /> : null}
      </Animated.View>
    </Pressable>
  );
}
