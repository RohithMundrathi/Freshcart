import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export interface FirstOrderBannerProps {
  title: string;
  message: string;
  action: string;
  onPress: () => void;
}

/** New-customer offer card on Home: gift icon, the offer, how it applies and an Order now button. */
export function FirstOrderBanner({ title, message, action, onPress }: FirstOrderBannerProps) {
  const { colors, space, radius, size } = useTheme();
  return (
    <View
      accessibilityRole="summary"
      style={{
        flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s2, borderRadius: radius.lg,
        backgroundColor: colors.accentSubtle, borderWidth: 1, borderColor: colors.accent,
      }}
    >
      <View style={{ width: size.touchMin, height: size.touchMin, borderRadius: radius.full, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="gift" size={22} strokeWidth={2} color="onAccent" />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: space.s0_5 / 2 }}>
        <Text variant="subtitle" style={{ fontFamily: FONT_FAMILY['700'] }}>{title}</Text>
        <Text variant="caption" color="inkMuted">{message}</Text>
      </View>
      <Button size="sm" onPress={onPress}>{action}</Button>
    </View>
  );
}
