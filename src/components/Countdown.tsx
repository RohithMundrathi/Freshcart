import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Text } from './Text';

/** Tile geometry from the web spec (`fk-countdown`): min width, number size; the veil and border are `on-night` at 8% and 12%. */
const SPEC = { minWidth: 56, number: 22, numberLine: 26, unit: 11, unitLine: 14, veil: 0.08, edge: 0.12 } as const;

export interface CountdownProps {
  hours: number;
  minutes: number;
  seconds: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Hours / mins / secs tiles for a night-themed surface. Spoken once as a timer, not every second. */
export function Countdown({ hours, minutes, seconds }: CountdownProps) {
  const { colors, space, radius } = useTheme();
  const units = [[hours, 'hours'], [minutes, 'mins'], [seconds, 'secs']] as const;
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={`Opens in ${hours} hours ${minutes} minutes`} style={{ flexDirection: 'row', gap: space.s1 }}>
      {units.map(([n, label]) => (
        <View key={label} style={{ minWidth: SPEC.minWidth, alignItems: 'center', paddingVertical: space.s1, paddingHorizontal: space.s0_5 + space.s0_5 / 2, borderRadius: radius.md, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.onNight, opacity: SPEC.veil }} />
          <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.md, borderWidth: 1, borderColor: colors.onNight, opacity: SPEC.edge }} />
          <Text color="onNight" style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.number, lineHeight: SPEC.numberLine, fontVariant: ['tabular-nums'] }}>{pad(n)}</Text>
          <Text color="onNightMuted" style={{ fontFamily: FONT_FAMILY['600'], fontSize: SPEC.unit, lineHeight: SPEC.unitLine }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}
