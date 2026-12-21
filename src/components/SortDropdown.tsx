import React, { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SORT_OPTIONS } from '../models/product';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Menu width and gap below the button (web spec). */
const SPEC = { menuMinWidth: 220, gap: 6 } as const;

export interface SortOption { value: string; label: string }

export interface SortDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options?: SortOption[];
  /** Leading icon; null hides it (the cart's pack-size pill). */
  icon?: IconName | null;
  /** Screen-reader name of the pill, given the current label. */
  a11yLabel?: (current: string) => string;
  /** Which edge of the pill the menu lines up with. `left` for pills near the left edge (the cart's pack size). */
  align?: 'left' | 'right';
}

/**
 * Pill showing the current sort; opens a menu with a check on the active one. The menu is drawn in a Modal, anchored
 * under the pill, so it can overlap the list and still receive touches on Android.
 */
export function SortDropdown({ value, onChange, options = SORT_OPTIONS, icon = 'sliders', a11yLabel = (c) => `Sort by ${c}`, align = 'right' }: SortDropdownProps) {
  const { colors, space, radius, size, shadow } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<{ top: number; right?: number; left?: number } | null>(null);
  const cur = options.find((o) => o.value === value) ?? options[0];

  // On Android measureInWindow leaves out the status bar, but the translucent Modal starts at the very top of the screen.
  const open = () => button.current?.measureInWindow((x, y, w, h) => setAnchor({
    top: y + h + SPEC.gap + (Platform.OS === 'android' ? insets.top : 0),
    ...(align === 'left' ? { left: Math.max(space.s2, Math.min(x, width - SPEC.menuMinWidth - space.s2)) } : { right: Math.max(space.s2, width - (x + w)) }),
  }));

  return (
    <>
      <Pressable
        ref={button} accessibilityRole="button" accessibilityLabel={a11yLabel(cur.label)} accessibilityState={{ expanded: !!anchor }} onPress={open}
        hitSlop={(size.touchMin - size.controlHSm) / 2}
        style={{
          height: size.controlHSm, paddingHorizontal: space.s1_5, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border,
          backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2,
        }}
      >
        {icon ? <Icon name={icon} size={16} /> : null}
        <Text variant="label" numberOfLines={1} style={{ fontFamily: FONT_FAMILY['600'] }}>{cur.label}</Text>
        <Icon name={anchor ? 'chev-up' : 'chev-down'} size={16} />
      </Pressable>

      <Modal visible={!!anchor} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setAnchor(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={() => setAnchor(null)} style={{ flex: 1 }}>
          {anchor ? (
            <View
              accessibilityRole="menu"
              style={[
                {
                  position: 'absolute', top: anchor.top, left: anchor.left, right: anchor.right, minWidth: SPEC.menuMinWidth, padding: space.s0_5 + space.s0_5 / 2,
                  backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
                },
                shadow.lg,
              ]}
            >
              {options.map((o) => {
                const on = o.value === value;
                return (
                  <Pressable
                    key={o.value} accessibilityRole="menuitem" accessibilityState={{ selected: on }} onPress={() => { onChange(o.value); setAnchor(null); }}
                    style={({ pressed }) => ({
                      height: size.touchMin, paddingHorizontal: space.s1 + space.s0_5 / 2, borderRadius: radius.sm, flexDirection: 'row', alignItems: 'center',
                      justifyContent: 'space-between', backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
                    })}
                  >
                    <Text variant="label" color={on ? 'brand' : 'ink'} style={{ fontFamily: on ? FONT_FAMILY['700'] : FONT_FAMILY['500'] }}>{o.label}</Text>
                    {on ? <Icon name="check" size={18} strokeWidth={2.2} color="brand" /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}
