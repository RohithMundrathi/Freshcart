import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme, type ColorName } from '../theme';
import { Text } from './Text';

export interface BillRowProps {
  /** A string, or an element for a label with an icon (rain fee). */
  label: React.ReactNode;
  value: string;
  /** Total line: larger and heavier. */
  strong?: boolean;
  /** `brand` for discounts and FREE. */
  tone?: 'brand';
  /** Small note under the label ("MRP ₹120"). */
  sub?: string;
  /** Struck-through amount before the value: what a waived fee would have been. */
  was?: string;
}

/** One line of a bill: muted label (with optional note) on the left, tabular amount (optionally after a struck-through one) on the right. */
export function BillRow({ label, value, strong, tone, sub, was }: BillRowProps) {
  const { space, type } = useTheme();
  const valueColor: ColorName = tone === 'brand' ? 'brand' : 'ink';
  const font = { fontFamily: strong ? FONT_FAMILY['800'] : FONT_FAMILY['500'], fontSize: strong ? type.subtitle.fontSize + 1 : type.label.fontSize };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: space.s0_5 + 1, gap: space.s1 }}>
      <View style={{ flexShrink: 1 }}>
        {typeof label === 'string' ? <Text color={strong ? 'ink' : 'inkMuted'} style={font}>{label}</Text> : label}
        {sub ? <Text variant="caption" color="inkMuted">{sub}</Text> : null}
      </View>
      <Text color={valueColor} style={{ ...font, fontVariant: ['tabular-nums'] }}>
        {was ? <Text color="inkSubtle" style={{ ...font, textDecorationLine: 'line-through' }}>{`${was} `}</Text> : null}
        {value}
      </Text>
    </View>
  );
}
