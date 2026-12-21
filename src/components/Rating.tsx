import React from 'react';
import { Pressable, View } from 'react-native';
import { DETAILS } from '../data/details';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

export interface RatingProps {
  value: number;
  /** Review count, shown as "(1.2k)". */
  count?: number;
  /** Icon edge in px. */
  size?: number;
  /** A row of five stars (filled up to the rounded value) instead of "★ 4.6". */
  stars?: boolean;
  /** Makes the row an input: tapping star n calls this with n. Implies `stars`. */
  onChange?: (value: number) => void;
  /** Names the input for screen readers, e.g. "Rate Tomato". */
  label?: string;
}

const STARS = [1, 2, 3, 4, 5];

/** Compact "★ 4.6 (1.3k)", a five-star row with `stars`, or a tap-to-rate input when `onChange` is set. */
export function Rating({ value, count, size = 14, stars, onChange, label }: RatingProps) {
  const { space, size: dim } = useTheme();

  if (onChange || stars) {
    const filled = Math.round(value);
    return (
      <View
        accessible={!onChange} accessibilityLabel={onChange ? undefined : `Rated ${value} out of 5`}
        accessibilityRole={onChange ? 'radiogroup' : undefined}
        style={{ flexDirection: 'row', alignItems: 'center', gap: onChange ? 0 : space.s0_5 / 2 }}
      >
        {STARS.map((n) => {
          const star = <Icon name="star-fill" size={size} color={n <= filled ? 'accent' : 'border'} />;
          return onChange ? (
            <Pressable
              key={n} accessibilityRole="radio" accessibilityLabel={`${label ?? 'Rate'} ${n} star${n === 1 ? '' : 's'}`}
              accessibilityState={{ selected: n === filled }} onPress={() => onChange(n)}
              style={{ minWidth: dim.touchMin - space.s0_5, height: dim.touchMin, alignItems: 'center', justifyContent: 'center' }}
            >
              {star}
            </Pressable>
          ) : <View key={n}>{star}</View>;
        })}
      </View>
    );
  }

  // Ratings are real reviews only: a product nobody has rated yet says "New", not "★ 0.0 (0)".
  if (count === 0) return <Text variant="caption" color="brandStrong" style={{ fontFamily: FONT_FAMILY['600'] }}>{DETAILS.newProduct}</Text>;
  const countText = count == null ? '' : `(${count >= 1000 ? `${(count / 1000).toFixed(1)}k` : count})`;
  return (
    <View
      accessible accessibilityLabel={`Rated ${value} out of 5${count ? `, ${count} reviews` : ''}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 }}
    >
      <Icon name="star-fill" size={size} color="accent" />
      <Text variant="caption" style={{ fontFamily: FONT_FAMILY['600'], fontVariant: ['tabular-nums'] }}>{value.toFixed(1)}</Text>
      {countText ? <Text variant="caption" color="inkMuted">{countText}</Text> : null}
    </View>
  );
}
