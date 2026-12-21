import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Card } from '../components/Card';
import { CouponCard } from '../components/CouponCard';
import { CouponInput } from '../components/CouponInput';
import { EmptyState } from '../components/EmptyState';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { COUPONS_SCREEN as C } from '../data/coupons';
import { useCoupon } from '../hooks/useCoupon';
import { useQuote } from '../hooks/useQuote';
import type { Coupon } from '../models/types';
import { useTheme } from '../theme';

/** Rupees to add before `c` can be used. Same rule as the server (pricing.ts): the item total, before the coupon, against the minimum. */
const shortOf = (c: Coupon, subtotal: number) => Math.max(0, Math.ceil(c.min - subtotal));

/** Coupons from the cart's Savings corner: type a code, or pick a coupon card. Usable coupons first; the rest show how much more to add. */
export default function CouponsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const coupon = useCoupon();
  const { totals } = useQuote();
  const [pending, setPending] = useState('');

  const apply = async (code: string) => {
    if (coupon.busy) return;
    setPending(code);
    const ok = await coupon.apply(code);
    setPending('');
    if (ok) router.back();
  };

  const withShort = coupon.offers.map((c) => ({ c, short: shortOf(c, totals.subtotal) }));
  const usable = withShort.filter((x) => x.short === 0);
  const blocked = withShort.filter((x) => x.short > 0).sort((a, b) => a.short - b.short);
  const side = { paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right };
  const section = (title: string, list: typeof withShort) => (list.length ? (
    <View style={{ gap: space.s1_5 }}>
      <Text variant="overline" upper color="inkMuted" accessibilityRole="header">{title}</Text>
      {list.map(({ c, short }) => (
        <CouponCard key={c.code} coupon={c} short={short} applied={coupon.applied?.code === c.code} loading={pending === c.code} onApply={apply} />
      ))}
    </View>
  ) : null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar title={C.title} surface onBack={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}
          contentContainerStyle={{ ...side, paddingTop: space.s2, paddingBottom: space.s3 + insets.bottom, gap: space.s3 }}
        >
          <Card>
            <CouponInput
              applied={null} onApply={apply} onRemove={coupon.remove} loading={coupon.busy && !coupon.offers.some((c) => c.code === pending)} error={coupon.err}
            />
          </Card>
          {coupon.listed === 'loading' ? (
            <View style={{ gap: space.s1_5 }}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="row" />)}</View>
          ) : coupon.listed === 'error' ? (
            <EmptyState icon="alert" title={C.failed.title} message={C.failed.message} action={C.failed.action} onAction={coupon.reload} />
          ) : !coupon.offers.length ? (
            <EmptyState icon="tag" title={C.empty.title} message={C.empty.message} />
          ) : (
            <>
              {section(C.available, usable)}
              {section(C.unavailable, blocked)}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
