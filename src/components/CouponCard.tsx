import React, { useState } from 'react';
import { View } from 'react-native';
import { COUPONS_SCREEN as C } from '../data/coupons';
import { formatINR } from '../models/product';
import type { Coupon } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

/** Width of the offer strip down the left edge (Swiggy-style coupon card). */
const SPEC = { strip: 44 } as const;

export interface CouponCardProps {
  coupon: Coupon;
  /** Rupees still to add to reach the coupon's minimum; 0 when the cart qualifies. Above 0 the card is blocked. */
  short: number;
  /** This coupon is the one in force. */
  applied?: boolean;
  loading?: boolean;
  onApply: (code: string) => void;
}

/**
 * A coupon as a ticket: a vertical strip down the full height of the left edge with the offer ("20% OFF"), then the code,
 * "Add ₹Y more" while the cart is below the minimum, the headline and the terms, and Apply. Blocked cards are greyed (45%).
 */
export function CouponCard({ coupon: c, short, applied, loading, onApply }: CouponCardProps) {
  const { colors, space, radius, type } = useTheme();
  const [h, setH] = useState(0);
  const blocked = short > 0;
  const label = C.strip(c);
  return (
    <View
      accessible accessibilityLabel={`${c.code}, ${C.headline(c)}. ${blocked ? C.addMore(formatINR(short)) : C.detail(c)}`}
      accessibilityState={{ disabled: blocked, selected: !!applied }}
      style={{ flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1, borderColor: applied ? colors.brand : colors.border, borderRadius: radius.lg, overflow: 'hidden' }}
    >
      <View
        onLayout={(e) => setH(e.nativeEvent.layout.height)}
        style={{ width: SPEC.strip, backgroundColor: blocked ? colors.surfaceSunken : colors.brand, borderRightWidth: 1, borderRightColor: colors.border, borderStyle: 'dashed' }}
      >
        {h > 0 ? (
          // Rotated a quarter turn: laid out as a row as long as the strip is tall, then turned about its centre.
          <Text
            variant="overline" upper numberOfLines={1} color={blocked ? 'inkMuted' : 'onBrand'}
            style={{
              position: 'absolute', width: h, left: (SPEC.strip - h) / 2, top: (h - type.overline.lineHeight) / 2, textAlign: 'center',
              fontFamily: FONT_FAMILY['800'], transform: [{ rotate: '-90deg' }],
            }}
          >
            {label}
          </Text>
        ) : null}
      </View>
      <View style={{ flex: 1, padding: space.s2, gap: space.s0_5, opacity: blocked ? 0.45 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s1 }}>
          <Text variant="subtitle" style={{ fontFamily: FONT_FAMILY['800'], letterSpacing: 1, flexShrink: 1 }}>{c.code}</Text>
          <Button variant="ghost" size="sm" disabled={blocked || applied} loading={loading} onPress={() => onApply(c.code)} accessibilityLabel={`Apply ${c.code}`}>
            {applied ? C.applied : C.apply}
          </Button>
        </View>
        {blocked ? <Text variant="bodySm" color="errorInk" style={{ fontFamily: FONT_FAMILY['600'] }}>{C.addMore(formatINR(short))}</Text> : null}
        <Text variant="label" color={blocked ? 'inkMuted' : 'brandStrong'}>{C.headline(c)}</Text>
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.s0_5 }} />
        <Text variant="caption" color="inkMuted">{C.detail(c)}</Text>
      </View>
    </View>
  );
}
