import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Text } from './Text';

/** Initials font size as a share of the avatar's edge (web spec: 0.38). */
const INITIALS_SHARE = 0.38;

export interface AvatarProps {
  name: string;
  /** Edge in px; 44 meets the touch minimum when the avatar is a button. */
  size?: number;
}

/** Initials (first two words) on `brand-subtle`. */
export function Avatar({ name, size = 40 }: AvatarProps) {
  const { colors, radius } = useTheme();
  const initials = name.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const fontSize = Math.round(size * INITIALS_SHARE);
  return (
    <View
      accessible accessibilityLabel={name}
      style={{ width: size, height: size, borderRadius: radius.full, backgroundColor: colors.brandSubtle, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text color="brandInk" style={{ fontFamily: FONT_FAMILY['700'], fontSize, lineHeight: fontSize + 2, includeFontPadding: false }}>{initials}</Text>
    </View>
  );
}
