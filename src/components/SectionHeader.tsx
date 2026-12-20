import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

export interface SectionHeaderProps {
  title: string;
  /** Link label on the right ("See all"). */
  action?: string;
  onAction?: () => void;
}

/** Section title (`title` style) with an optional brand "See all ›" link at the end. */
export function SectionHeader({ title, action, onAction }: SectionHeaderProps) {
  const { space, size } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.s2, minHeight: size.touchMin }}>
      <Text variant="title" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Text>
      {action ? (
        <Pressable
          accessibilityRole="link" accessibilityLabel={`${action} ${title}`} onPress={onAction}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 / 2, minHeight: size.touchMin, paddingHorizontal: space.s0_5 }}
        >
          <Text variant="label" color="brand" style={{ fontFamily: FONT_FAMILY['600'] }}>{action}</Text>
          <Icon name="chev-right" size={16} color="brand" />
        </Pressable>
      ) : null}
    </View>
  );
}
