import React from 'react';
import { Pressable, View } from 'react-native';
import type { PaymentMethod } from '../models/types';
import { FONT_FAMILY, useTheme, type ColorName } from '../theme';
import { Icon, type IconName } from './Icon';
import { Radio } from './Radio';
import { Text } from './Text';

/** Logo tile edge from the web spec. */
const SPEC = { logo: 44 } as const;

const MONO: Record<string, { bg: ColorName; fg: ColorName }> = {
  brand: { bg: 'brandSubtle', fg: 'brandInk' },
  info: { bg: 'infoSubtle', fg: 'info' },
  neutral: { bg: 'surfaceSunken', fg: 'ink' },
};

export interface PaymentOptionProps {
  method: PaymentMethod;
  selected: boolean;
  onSelect: (id: string) => void;
}

/** Full-width radio card: 44px method mark (monogram or icon), label and detail, radio at the end. Selected has a `brand` border. */
export function PaymentOption({ method: m, selected, onSelect }: PaymentOptionProps) {
  const { colors, space, radius } = useTheme();
  const tone = (m.tone && MONO[m.tone]) || { bg: 'surfaceSunken' as ColorName, fg: 'ink' as ColorName };
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${m.label}, ${m.detail}`} onPress={() => onSelect(m.id)}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s1_5, minHeight: 64, borderRadius: radius.md, backgroundColor: colors.surface,
        borderWidth: selected ? 2 : 1, borderColor: selected ? colors.brand : colors.border, margin: selected ? 0 : 1,
      }}
    >
      <View style={{ width: SPEC.logo, height: SPEC.logo, borderRadius: radius.sm + space.s0_5 / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors[tone.bg] }}>
        {m.icon ? <Icon name={m.icon as IconName} size={22} color={tone.fg} /> : <Text variant="label" color={tone.fg} style={{ fontFamily: FONT_FAMILY['800'] }}>{m.mono}</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="subtitle">{m.label}</Text>
        <Text variant="bodySm" color="inkMuted">{m.detail}</Text>
      </View>
      <Radio selected={selected} />
    </Pressable>
  );
}
