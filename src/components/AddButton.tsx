import React from 'react';
import { Pressable } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface AddButtonProps {
  /** Verb label: "Add to Cart" on rows, "Sold out" on cards. Omit for an icon-only button (set `accessibilityLabel`). */
  label?: string;
  icon?: IconName;
  /** `info` is the blue "+" on product cards. */
  tone?: 'brand' | 'info';
  /** Greys the button out (sold out on a card). */
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}

/** Compact 36px outlined action (44px hit area) used by product cards and rows: brand text on `surface`. */
export function AddButton({ label, icon, tone = 'brand', disabled, accessibilityLabel, onPress }: AddButtonProps) {
  const { colors, space, radius, size } = useTheme();
  const iconOnly = !label;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      hitSlop={(size.touchMin - size.controlHSm) / 2}
      style={({ pressed }) => ({
        height: size.controlHSm, borderRadius: radius.sm, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s0_5,
        ...(iconOnly ? { width: size.controlHSm } : { paddingHorizontal: space.s1_5 + space.s0_5 / 2 }),
        backgroundColor: pressed ? colors[tone === 'info' ? 'infoSubtle' : 'brandSubtle'] : colors.surface, borderColor: disabled ? colors.border : colors[tone],
      })}
    >
      {icon && !disabled ? <Icon name={icon} size={iconOnly ? 20 : 16} strokeWidth={2.4} color={tone} /> : null}
      {label ? <Text variant="label" numberOfLines={1} color={disabled ? 'inkSubtle' : tone} style={{ fontFamily: FONT_FAMILY['700'] }}>{label}</Text> : null}
    </Pressable>
  );
}
