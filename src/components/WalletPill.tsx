import React from 'react';
import { Pressable } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

export interface WalletPillProps {
  /** Formatted balance ("₹70"); null while it loads (icon only). */
  amount: string | null;
  label: string;
  onPress: () => void;
}

/** Header pill with the wallet balance (top right of Home, like Swiggy and BigBasket). 44px tall touch area. */
export function WalletPill({ amount, label, onPress }: WalletPillProps) {
  const { colors, space, radius, size } = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({
        height: size.touchMin, minWidth: size.touchMin, paddingHorizontal: space.s1_5, borderRadius: radius.full, borderWidth: 1,
        borderColor: colors.brandSubtle, backgroundColor: pressed ? colors.brandSubtle : colors.surface,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s0_5,
      })}
    >
      <Icon name="wallet" size={18} strokeWidth={2} color="brandInk" />
      {amount ? <Text variant="label" color="brandInk" style={{ fontFamily: FONT_FAMILY['700'], fontVariant: ['tabular-nums'] }}>{amount}</Text> : null}
    </Pressable>
  );
}
