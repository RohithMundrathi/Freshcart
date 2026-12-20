import React from 'react';
import { Pressable } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface AddButtonProps {
  /** Verb label: "Add" on cards, "Add to Cart" on rows, "Notify me" for sold-out items. */
  label: string;
  icon?: IconName;
  /** Greys the button out (sold out on a card). */
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}

/** Compact 36px outlined action (44px hit area) used by product cards and rows: brand text on `surface`. */
export function AddButton({ label, icon, disabled, accessibilityLabel, onPress }: AddButtonProps) {
  const { colors, space, radius, size } = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      hitSlop={{ top: (size.touchMin - size.controlHSm) / 2, bottom: (size.touchMin - size.controlHSm) / 2 }}
      style={({ pressed }) => ({
        height: size.controlHSm, paddingHorizontal: space.s1_5 + space.s0_5 / 2, borderRadius: radius.sm, borderWidth: 1, flexDirection: 'row',
        alignItems: 'center', gap: space.s0_5, backgroundColor: pressed ? colors.brandSubtle : colors.surface, borderColor: disabled ? colors.border : colors.brand,
      })}
    >
      {icon && !disabled ? <Icon name={icon} size={16} strokeWidth={2.4} color="brand" /> : null}
      <Text variant="label" numberOfLines={1} color={disabled ? 'inkSubtle' : 'brand'} style={{ fontFamily: FONT_FAMILY['700'] }}>{label}</Text>
    </Pressable>
  );
}
