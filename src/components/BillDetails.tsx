import React from 'react';
import { View } from 'react-native';
import { CART } from '../data/cart';
import { formatINR } from '../models/product';
import { FONT_FAMILY, useTheme } from '../theme';
import { BillRow } from './BillRow';
import { Icon } from './Icon';
import { Text } from './Text';

/** The numbers of a bill, as `cartTotals` returns them. */
export interface BillTotals {
  subtotal: number; mrpTotal: number; couponOff: number; deliveryFee: number; handling: number; rainFee: number; total: number; savings: number;
}

/** Itemised bill: item total, coupon, delivery (FREE when zero), handling, the rain fee in rain mode, To pay and a savings strip. */
export function BillDetails({ totals: t }: { totals: BillTotals }) {
  const { colors, space, radius } = useTheme();
  return (
    <View>
      <BillRow label={CART.bill.itemTotal} value={formatINR(t.subtotal)} sub={t.mrpTotal > t.subtotal ? CART.bill.mrp(formatINR(t.mrpTotal)) : undefined} />
      {t.couponOff > 0 ? <BillRow label={CART.bill.coupon} value={`− ${formatINR(t.couponOff)}`} tone="brand" /> : null}
      <BillRow label={CART.bill.delivery} value={t.deliveryFee ? formatINR(t.deliveryFee) : CART.bill.free} tone={t.deliveryFee ? undefined : 'brand'} />
      <BillRow label={CART.bill.handling} value={formatINR(t.handling)} />
      {t.rainFee > 0 ? (
        <BillRow
          label={(
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2 }}>
              <Icon name="rain" size={16} color="rainInk" />
              <Text color="rainInk" style={{ fontFamily: FONT_FAMILY['500'] }}>{CART.bill.rain}</Text>
            </View>
          )}
          sub={CART.bill.rainNote} value={formatINR(t.rainFee)}
        />
      ) : null}
      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.s1 }} />
      <BillRow label={CART.bill.toPay} value={formatINR(t.total)} strong />
      {t.savings > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2, marginTop: space.s1, paddingVertical: space.s1, paddingHorizontal: space.s1_5, borderRadius: radius.sm, backgroundColor: colors.brandSubtle }}>
          <Icon name="gift" size={16} color="brandInk" />
          <Text variant="bodySm" color="brandInk" style={{ fontFamily: FONT_FAMILY['600'], flex: 1 }}>{CART.bill.saving(formatINR(t.savings))}</Text>
        </View>
      ) : null}
    </View>
  );
}
