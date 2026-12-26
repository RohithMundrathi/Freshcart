import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { Icon, ICON_SIZE, ICON_STROKE, type IconName } from './Icon';
import { Text } from './Text';

export interface NavItem { id: string; label: string; icon: IconName }

export interface BottomNavProps {
  items: NavItem[];
  active: string;
  onChange: (id: string) => void;
  /** Badge counts keyed by item id, e.g. { Cart: 3 }. */
  badges?: Record<string, number>;
}

/** Fixed bottom bar. The active tab gets a `brand-subtle` pill and a heavier stroke. Height is `nav-h` plus the bottom inset. */
export function BottomNav({ items, active, onChange, badges = {} }: BottomNavProps) {
  const { colors, size, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        {
          flexDirection: 'row', height: size.navH + insets.bottom, paddingBottom: insets.bottom,
          backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
        },
        shadow.md,
      ]}
    >
      {items.map((item) => (
        <NavTab key={item.id} item={item} active={active === item.id} badge={badges[item.id] ?? 0} onPress={() => onChange(item.id)} />
      ))}
    </View>
  );
}

function NavTab({ item, active, badge, onPress }: { item: NavItem; active: boolean; badge: number; onPress: () => void }) {
  const { colors, space, radius, size, duration, type } = useTheme();
  const pill = useAnimatedStyle(() => ({
    backgroundColor: withTiming(active ? colors.brandSubtle : 'transparent', { duration: duration.base }),
  }));
  const badgeSize = type.overline.lineHeight + space.s0_5;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={badge > 0 ? `${item.label}, ${badge} item${badge === 1 ? '' : 's'}` : item.label}
      style={{ flex: 1, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', gap: space.s0_5 }}
    >
      <Animated.View
        style={[{ width: size.touchMin + space.s1, height: space.s4, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' }, pill]}
      >
        <Icon name={item.icon} size={ICON_SIZE.nav} strokeWidth={active ? ICON_STROKE.active : ICON_STROKE.rest} color={active ? 'brandInk' : 'inkSubtle'} duo={active} />
        {badge > 0 && (
          <View
            style={{
              position: 'absolute', top: -space.s0_5 / 2, right: space.s0_5 + space.s0_5 / 2, minWidth: badgeSize, height: badgeSize,
              paddingHorizontal: space.s0_5, borderRadius: badgeSize / 2, backgroundColor: colors.error,
              alignItems: 'center', justifyContent: 'center', borderWidth: space.s0_5 / 2, borderColor: colors.surface,
            }}
          >
            <Text variant="overline" color="onError" style={{ letterSpacing: 0 }}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </Animated.View>
      <Text variant="caption" color={active ? 'ink' : 'inkSubtle'} numberOfLines={1}>{item.label}</Text>
    </Pressable>
  );
}
