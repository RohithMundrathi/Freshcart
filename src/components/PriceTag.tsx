import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { formatINR } from '../models/product';
import { Text } from './Text';

export interface PriceTagProps {
  price: number;
  /** Original price; struck through when higher than `price`. */
  mrp?: number;
  unit?: string;
  size?: 'md' | 'lg';
  /** Price above the struck-through original instead of beside it. */
  stacked?: boolean;
}

/** Current price in bold with an optional "/unit" and a struck-through original price. */
export function PriceTag({ price, mrp, unit, size = 'md', stacked }: PriceTagProps) {
  const { space } = useTheme();
  const lg = size === 'lg';
  const hasMrp = mrp !== undefined && mrp > price;
  return (
    <View
      style={{ flexDirection: stacked ? 'column' : 'row', flexWrap: 'wrap', alignItems: stacked ? 'flex-start' : 'baseline', columnGap: space.s0_5 + space.s0_5 / 2 }}
    >
      <Text variant={lg ? 'priceLg' : 'price'}>
        {formatINR(price)}
        {unit ? <Text variant={lg ? 'label' : 'caption'} color="inkMuted" style={{ fontFamily: FONT_FAMILY['500'] }}>{`/${unit}`}</Text> : null}
      </Text>
      {hasMrp ? (
        <Text
          variant={lg ? 'body' : 'bodySm'} color="inkSubtle" accessibilityLabel={`Original price ${formatINR(mrp)}`}
          style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}
        >
          {formatINR(mrp)}
        </Text>
      ) : null}
    </View>
  );
}
