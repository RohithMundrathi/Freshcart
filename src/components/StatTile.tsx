import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface StatTileProps {
  icon: IconName;
  value: string;
  label: string;
}

/** Centred figure card for a row of three: a `rain-ink` icon, a bold tabular value and a muted label. */
export function StatTile({ icon, value, label }: StatTileProps) {
  const { colors, space, radius } = useTheme();
  return (
    <View
      accessible accessibilityLabel={`${label}: ${value}`}
      style={{ flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: space.s1_5, paddingHorizontal: space.s1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}
    >
      <Icon name={icon} size={18} color="rainInk" />
      <Text numberOfLines={1} style={{ marginTop: space.s0_5 + space.s0_5 / 2, fontFamily: FONT_FAMILY['800'], fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text variant="caption" color="inkMuted" numberOfLines={1}>{label}</Text>
    </View>
  );
}
