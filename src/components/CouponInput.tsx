import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { Coupon } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';
import { TextField } from './TextField';

export interface CouponInputProps {
  /** The coupon in force, or null. */
  applied: Coupon | null;
  /** Rupees saved, shown in the applied row; falls back to the coupon title. */
  savings?: number;
  onApply: (code: string) => void;
  onRemove: () => void;
  loading?: boolean;
  /** Validation message from the API, shown under the field in `error-ink`. */
  error?: string;
  /** Tappable offer chips under the field. */
  offers?: Coupon[];
}

/** Dashed code field with Apply and offer chips; once applied it collapses to a `brand-subtle` "CODE applied · You save ₹n" row with Remove. Validation is the API's job. */
export function CouponInput({ applied, savings, onApply, onRemove, loading, error, offers = [] }: CouponInputProps) {
  const { colors, space, radius } = useTheme();
  const [code, setCode] = useState('');

  if (applied) {
    return (
      <View
        accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, paddingVertical: space.s1_5, paddingLeft: space.s1_5 + space.s0_5 / 2, paddingRight: space.s1, borderRadius: radius.md, backgroundColor: colors.brandSubtle }}
      >
        <Icon name="percent" size={22} color="brandInk" />
        <View style={{ flex: 1 }}>
          <Text color="brandInk" style={{ fontFamily: FONT_FAMILY['400'] }}>
            <Text color="brandInk" style={{ fontFamily: FONT_FAMILY['700'], letterSpacing: 1 }}>{applied.code}</Text>{' applied'}
          </Text>
          <Text variant="bodySm" color="brandInk">{savings ? `You save ₹${savings}` : applied.title}</Text>
        </View>
        <Button variant="ghost" size="sm" onPress={onRemove}>Remove</Button>
      </View>
    );
  }

  const submit = (c: string) => { if (c && !loading) onApply(c); };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s1 }}>
        <View style={{ flex: 1 }}>
          <TextField
            code icon="tag" value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="Enter coupon code"
            accessibilityLabel="Coupon code" error={error} autoCapitalize="characters" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => submit(code)}
          />
        </View>
        <Button variant="tonal" disabled={!code} loading={loading} onPress={() => submit(code)}>Apply</Button>
      </View>
      {offers.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.s1, paddingTop: space.s1_5 - space.s0_5 / 2 }}>
          {offers.map((o) => (
            <Pressable
              key={o.code} accessibilityRole="button" accessibilityLabel={`Apply ${o.code}, ${o.title}`} onPress={() => { setCode(o.code); submit(o.code); }}
              style={{ paddingVertical: space.s1, paddingHorizontal: space.s1_5 - space.s0_5 / 2, minHeight: 44, justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: radius.sm }}
            >
              <Text variant="bodySm" style={{ fontFamily: FONT_FAMILY['700'], letterSpacing: 0.8 }}>{o.code}</Text>
              <Text variant="caption" color="inkMuted">{o.title}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
