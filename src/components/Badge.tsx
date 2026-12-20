import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme, type ColorName } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type BadgeTone = 'discount' | 'organic' | 'fresh' | 'deal' | 'neutral' | 'rain';

/** Badge measurements from the web spec (`fk-badge`). Default 22px tall, `sm` 18px. */
const SPEC = { height: 22, heightSm: 18, padX: 8, padXSm: 6, font: 11, fontSm: 10, trendingHeight: 28, trendingFont: 12 } as const;

const LOOK: Record<BadgeTone, { bg: ColorName; fg: ColorName; border?: ColorName; upper?: boolean }> = {
  discount: { bg: 'error', fg: 'onError' },
  organic: { bg: 'brandSubtle', fg: 'brandInk', upper: true },
  fresh: { bg: 'surface', fg: 'brandInk', border: 'brandSubtle', upper: true },
  deal: { bg: 'accent', fg: 'onAccent' },
  neutral: { bg: 'surfaceSunken', fg: 'inkMuted' },
  rain: { bg: 'rain', fg: 'onRain' },
};

export interface BadgeProps {
  children: string;
  tone?: BadgeTone;
  size?: 'md' | 'sm';
  icon?: IconName;
  /** Makes the badge a button (e.g. a trending-search shortcut). It keeps the 44px hit area through `hitSlop`. */
  onPress?: () => void;
  /** Trending-search shortcut proportions (28px tall, 12px label). */
  tall?: boolean;
  /** `surface` fill with a soft shadow, for sitting on a map or photo. */
  raised?: boolean;
}

/** Small pill label: discount, organic, fresh, deal or neutral. Badges inform; they are not controls unless `onPress` is set. */
export function Badge({ children, tone = 'neutral', size = 'md', icon, onPress, tall, raised }: BadgeProps) {
  const { colors, space, radius, size: dim, shadow } = useTheme();
  const look = LOOK[tone];
  const sm = size === 'sm';
  const height = tall ? SPEC.trendingHeight : sm ? SPEC.heightSm : SPEC.height;
  const fontSize = tall ? SPEC.trendingFont : sm ? SPEC.fontSm : SPEC.font;

  const body = (
    <View
      style={[{
        height, paddingHorizontal: tall ? space.s1 + space.s0_5 / 2 : sm ? SPEC.padXSm : SPEC.padX, borderRadius: radius.full, flexDirection: 'row',
        alignItems: 'center', gap: space.s0_5, backgroundColor: colors[look.bg],
        borderWidth: look.border ? 1 : 0, borderColor: look.border ? colors[look.border] : undefined,
      }, raised ? [{ backgroundColor: colors.surface }, shadow.sm] : null]}
    >
      {icon ? <Icon name={icon} size={sm ? 11 : 12} strokeWidth={2.2} color={look.fg} /> : null}
      <Text
        color={look.fg} upper={look.upper} numberOfLines={1}
        style={{
          fontFamily: tall ? FONT_FAMILY['600'] : FONT_FAMILY['700'], fontSize, lineHeight: fontSize + 2, includeFontPadding: false,
          letterSpacing: look.upper ? 0.6 : 0.3,
        }}
      >
        {children}
      </Text>
    </View>
  );

  if (!onPress) return body;
  const slop = Math.max(0, (dim.touchMin - height) / 2);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={children} onPress={onPress} hitSlop={{ top: slop, bottom: slop, left: space.s0_5, right: space.s0_5 }}>
      {body}
    </Pressable>
  );
}
