import React from 'react';
import { Pressable, View } from 'react-native';
import { MAX_LINE_QTY } from '../models/product';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Stepper measurements from the web spec: button width and value width, per size. */
const SPEC = { button: 36, buttonLg: 48, value: 24, valueLg: 36, valueFont: 15, valueFontLg: 17 } as const;

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** `md` 36px (cards) · `lg` 48px (details, cart). */
  size?: 'md' | 'lg';
  /** `solid` brand fill (cards) · `outline` bordered (rows). */
  variant?: 'solid' | 'outline';
  /** Names the group for screen readers, e.g. "Tomato quantity". */
  label?: string;
}

/** − value + control. At 1 (with `min` 0) the minus becomes a trash icon: one more tap removes the line. */
export function QuantityStepper({ value, onChange, min = 0, max = MAX_LINE_QTY, size = 'md', variant = 'solid', label = 'Quantity' }: QuantityStepperProps) {
  const { colors, radius, size: dim } = useTheme();
  const lg = size === 'lg';
  const outline = variant === 'outline';
  const height = lg ? dim.controlH : dim.controlHSm;
  const fg = outline ? 'ink' : 'onBrand';
  const action = outline ? 'brand' : 'onBrand';
  const slop = Math.max(0, (dim.touchMin - height) / 2);
  const removing = value === 1 && min === 0;
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)));

  const Button = ({ kind }: { kind: 'minus' | 'plus' }) => {
    const disabled = kind === 'minus' ? value <= min : value >= max;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={kind === 'plus' ? 'Increase' : removing ? 'Remove' : 'Decrease'}
        disabled={disabled}
        onPress={() => set(value + (kind === 'plus' ? 1 : -1))}
        hitSlop={{ top: slop, bottom: slop }}
        style={({ pressed }) => ({
          width: lg ? SPEC.buttonLg : SPEC.button, height: '100%', alignItems: 'center', justifyContent: 'center',
          backgroundColor: pressed ? (outline ? colors.brandSubtle : colors.brandStrong) : 'transparent', opacity: disabled ? 0.5 : 1,
        })}
      >
        <Icon name={kind === 'plus' ? 'plus' : removing ? 'trash' : 'minus'} size={lg ? 20 : 16} strokeWidth={2.2} color={action} />
      </Pressable>
    );
  };

  return (
    <View
      accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ now: value, min, max }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      style={{
        flexDirection: 'row', alignItems: 'center', height, borderRadius: lg ? radius.md : radius.sm, overflow: 'hidden',
        backgroundColor: outline ? colors.surface : colors.brand, borderWidth: outline ? 1 : 0, borderColor: colors.borderStrong,
      }}
    >
      <Button kind="minus" />
      <Text
        color={fg} accessibilityLiveRegion="polite"
        style={{
          minWidth: lg ? SPEC.valueLg : SPEC.value, textAlign: 'center', fontFamily: FONT_FAMILY['700'], fontVariant: ['tabular-nums'],
          fontSize: lg ? SPEC.valueFontLg : SPEC.valueFont,
        }}
      >
        {value}
      </Text>
      <Button kind="plus" />
    </View>
  );
}
