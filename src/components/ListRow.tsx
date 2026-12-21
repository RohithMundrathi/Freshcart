import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Row measurements from the web spec (`fk-listrow`). */
export const LIST_ROW_SPEC = { minHeight: 56, tile: 40 } as const;
const SPEC = LIST_ROW_SPEC;

export interface ListRowProps {
  icon: IconName;
  label: string;
  /** Small muted line under the label. */
  sub?: string;
  onPress?: () => void;
  /** Trailing control (a Switch). Omit for a chevron; pass `null` for nothing. */
  right?: React.ReactNode;
  /** `danger` tints the icon tile and label (log out). */
  tone?: 'danger';
  /** Set when `right` is a Switch: the whole row becomes one switch for assistive tech and the inner Switch is hidden from it. */
  checked?: boolean;
}

/** Settings-style row: 40px tinted icon circle, label with optional note, and a chevron or custom control. */
export function ListRow({ icon, label, sub, onPress, right, tone, checked }: ListRowProps) {
  const { colors, space, radius } = useTheme();
  const danger = tone === 'danger';
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'switch'} accessibilityState={checked === undefined ? undefined : { checked }}
      accessibilityLabel={checked !== undefined ? label : sub ? `${label}, ${sub}` : label} onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: space.s1_5 + space.s0_5 / 2, minHeight: SPEC.minHeight, paddingVertical: space.s1_5, paddingHorizontal: space.s2,
        backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
      })}
    >
      <View style={{ width: SPEC.tile, height: SPEC.tile, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? colors.errorSubtle : colors.brandSubtle }}>
        <Icon name={icon} size={20} color={danger ? 'errorInk' : 'brandInk'} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} color={danger ? 'errorInk' : 'ink'} style={{ fontFamily: FONT_FAMILY['600'] }}>{label}</Text>
        {sub ? <Text variant="caption" color="inkMuted" numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right === undefined ? <Icon name="chev-right" size={18} color="inkSubtle" /> : checked === undefined ? right : (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{right}</View>
      )}
    </Pressable>
  );
}
