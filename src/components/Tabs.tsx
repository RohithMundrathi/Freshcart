import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Text } from './Text';

export interface TabItem<T extends string> { value: T; label: string; count?: number }

export interface TabsProps<T extends string> {
  tabs: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Segmented control on a `surface-sunken` track; the selected segment lifts onto `surface`. */
export function Tabs<T extends string>({ tabs, value, onChange }: TabsProps<T>) {
  const { colors, space, radius, size, shadow } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.surfaceSunken, borderRadius: radius.md, padding: space.s0_5, gap: space.s0_5 }}>
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <Pressable
            key={t.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(t.value)}
            // The 36px segment sits in a 44px strip: extend the hit area to the touch minimum.
            hitSlop={{ top: (size.touchMin - size.controlHSm) / 2, bottom: (size.touchMin - size.controlHSm) / 2 }}
            style={[
              {
                flex: 1, height: size.controlHSm, borderRadius: radius.sm + space.s0_5 / 4, alignItems: 'center', justifyContent: 'center',
                flexDirection: 'row', gap: space.s0_5 + space.s0_5 / 2, backgroundColor: on ? colors.surface : 'transparent',
              },
              on && shadow.sm,
            ]}
          >
            <Text variant="label" numberOfLines={1} color={on ? 'ink' : 'inkMuted'} style={{ fontFamily: FONT_FAMILY['600'] }}>{t.label}</Text>
            {t.count != null ? (
              <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="overline" style={{ letterSpacing: 0 }}>{t.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
