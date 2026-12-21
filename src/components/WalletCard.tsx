import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme';
import { Icon, ICON_SIZE } from './Icon';
import { Text } from './Text';

/** Decorative rings and icon well (profile redesign); the rings bleed off the card's right edge. */
const SPEC = { well: 48, rings: 160 } as const;

export interface WalletCardProps {
  title: string;
  /** Formatted amount ("₹50"). */
  amount: string;
  caption: string;
}

/** The screen's one brand block: wallet balance on a `brand` fill with `on-brand` text. */
export function WalletCard({ title, amount, caption }: WalletCardProps) {
  const { colors, space, radius, shadow } = useTheme();
  return (
    // Shadow on the outer view: iOS clips shadows on a view with overflow hidden.
    <View accessible accessibilityLabel={`${title}, ${amount} ${caption}`} style={{ borderRadius: radius.xl, backgroundColor: colors.brand, ...shadow.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.s2, borderRadius: radius.xl, overflow: 'hidden' }}>
        <Svg width={SPEC.rings} height={SPEC.rings} style={{ position: 'absolute', right: -SPEC.rings / 3, top: -SPEC.rings / 4 }} accessible={false}>
          <Circle cx={SPEC.rings / 2} cy={SPEC.rings / 2} r={SPEC.rings / 2} fill={colors.onBrand} fillOpacity={0.06} />
          <Circle cx={SPEC.rings / 2} cy={SPEC.rings / 2} r={SPEC.rings / 3} fill={colors.onBrand} fillOpacity={0.06} />
        </Svg>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="overline" color="onBrand" upper>{title}</Text>
          <Text variant="priceLg" color="onBrand" style={{ marginTop: space.s0_5, fontVariant: ['tabular-nums'] }}>{amount}</Text>
          <Text variant="caption" color="onBrand">{caption}</Text>
        </View>
        <View style={{ width: SPEC.well, height: SPEC.well, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.onBrand }}>
          <Icon name="wallet" size={ICON_SIZE.nav} color="onBrand" />
        </View>
      </View>
    </View>
  );
}
