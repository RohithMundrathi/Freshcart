import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import type { ArtName, Tint } from '../models/types';
import { Icon, type IconName } from './Icon';
import { ProduceArt } from './ProduceArt';
import { Text } from './Text';

export interface ChipProps {
  children: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** Leading round produce thumbnail (category chips). */
  art?: { art: ArtName; tint?: Tint };
  /** Filter-option style: selected fills `brand-subtle` instead of `ink`. Also used for removable applied-filter tokens. */
  soft?: boolean;
  count?: number;
}

/** 36px pill toggle. Default chips switch categories (selected = `ink` fill); `soft` chips are filter options. */
export function Chip({ children, active, onPress, icon, art, soft, count }: ChipProps) {
  const { colors, space, radius, size } = useTheme();
  const bg = active ? (soft ? colors.brandSubtle : colors.ink) : colors.surface;
  const border = active ? (soft ? colors.brand : colors.ink) : colors.border;
  const fg = active ? (soft ? 'brandInk' : 'surface') : 'ink';
  const slop = (size.touchMin - size.controlHSm) / 2;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress}
      hitSlop={{ top: slop, bottom: slop }}
      style={{
        height: size.controlHSm, paddingHorizontal: space.s1_5 + space.s0_5 / 2, ...(art && { paddingLeft: space.s0_5 }), borderRadius: radius.full, borderWidth: 1, flexDirection: 'row',
        alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2, backgroundColor: bg, borderColor: border,
      }}
    >
      {art ? <ProduceArt art={art.art} tint={art.tint} round size={size.controlHSm - space.s1} /> : null}
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text variant="label" color={fg} numberOfLines={1} style={{ fontFamily: FONT_FAMILY['600'] }}>{children}</Text>
      {count != null ? <Text variant="label" color="inkMuted" style={{ fontFamily: FONT_FAMILY['500'] }}>{count}</Text> : null}
    </Pressable>
  );
}
