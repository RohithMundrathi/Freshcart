import React, { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { formatINR, packLabel, unitLabel } from '../models/product';
import type { Product } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { ProduceArt } from './ProduceArt';
import { Text } from './Text';

/** Suggestion thumbnail edge and the delay that lets a tap on a suggestion land before blur hides the list (web spec). */
const SPEC = { thumb: 32, blurDelay: 150 } as const;

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Shows the dark filter button at the end of the row. */
  onFilter?: () => void;
  /** Active-filter count shown on the filter button. */
  filterCount?: number;
  /** Matches for `value`; listed under the field while it is focused. */
  suggestions?: Product[];
  onPick?: (product: Product) => void;
  onSubmit?: (query: string) => void;
}

/**
 * 48px search field with a clear/mic affordance, an optional filter button and a suggestion list. The list is part of
 * the layout (it pushes content down) rather than an overlay, because Android ignores touches outside a parent's bounds.
 */
export function SearchBar({
  value, onChange, placeholder = 'Search vegetables, fruits, groceries', onFilter, filterCount = 0, suggestions, onPick, onSubmit,
}: SearchBarProps) {
  const { colors, space, radius, size, shadow, type } = useTheme();
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(blurTimer.current), []);
  const show = focused && !!value && !!suggestions && suggestions.length > 0;

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
        <View
          style={{
            flex: 1, height: size.controlH, flexDirection: 'row', alignItems: 'center', gap: space.s1 + space.s0_5 / 2, paddingLeft: space.s1_5 + space.s0_5 / 2,
            paddingRight: space.s0_5 + space.s0_5 / 2, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1,
            borderColor: focused ? colors.brand : colors.border,
          }}
        >
          <Icon name="search" size={20} color="inkMuted" />
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder={placeholder}
            placeholderTextColor={colors.inkSubtle}
            selectionColor={colors.brand}
            cursorColor={colors.brand}
            accessibilityLabel="Search products"
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            onFocus={() => { clearTimeout(blurTimer.current); setFocused(true); }}
            onBlur={() => { blurTimer.current = setTimeout(() => setFocused(false), SPEC.blurDelay); }}
            onSubmitEditing={() => onSubmit?.(value)}
            style={{ flex: 1, minWidth: 0, height: '100%', padding: 0, includeFontPadding: false, fontFamily: FONT_FAMILY['400'], fontSize: type.body.fontSize, color: colors.ink }}
          />
          {value ? (
            <Pressable
              accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onChange('')}
              hitSlop={(size.touchMin - size.controlHSm) / 2}
              style={{ width: size.controlHSm, height: size.controlHSm, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="x" size={18} color="inkMuted" />
            </Pressable>
          ) : (
            <View importantForAccessibility="no-hide-descendants" style={{ width: size.controlHSm, height: size.controlHSm, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="mic" size={18} color="inkMuted" />
            </View>
          )}
        </View>
        {onFilter ? (
          <Pressable
            accessibilityRole="button" accessibilityLabel="Filters" onPress={onFilter}
            style={({ pressed }) => ({
              width: size.controlH, height: size.controlH, borderRadius: radius.md, backgroundColor: colors.ink, opacity: pressed ? 0.85 : 1,
              alignItems: 'center', justifyContent: 'center',
            })}
          >
            <Icon name="sliders" size={20} color="surface" />
            {filterCount > 0 ? (
              <View
                style={{
                  position: 'absolute', top: -space.s0_5, right: -space.s0_5, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9,
                  backgroundColor: colors.error, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center', boxSizing: 'content-box',
                }}
              >
                <Text variant="overline" color="onError" style={{ letterSpacing: 0 }}>{filterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>

      {show ? (
        <View
          accessibilityRole="list"
          style={[
            { marginTop: space.s0_5 + space.s0_5 / 2, padding: space.s0_5 + space.s0_5 / 2, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised },
            shadow.lg,
          ]}
        >
          {suggestions.map((s) => (
            <Pressable
              key={s.id} accessibilityRole="button" accessibilityLabel={`${s.name}, ${formatINR(s.price)} per ${unitLabel(s)}`} onPress={() => onPick?.(s)}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: space.s1 + space.s0_5 / 2, minHeight: size.touchMin, padding: space.s1, borderRadius: radius.sm,
                backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
              })}
            >
              <ProduceArt art={s.art} tint={s.tint} size={SPEC.thumb} style={{ borderRadius: radius.sm }} />
              <Text variant="label" style={{ flex: 1, fontFamily: FONT_FAMILY['400'] }} numberOfLines={1}>{s.name}</Text>
              <Text variant="caption" color="inkMuted">{`${packLabel(s)} · ${formatINR(s.price)}`}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
