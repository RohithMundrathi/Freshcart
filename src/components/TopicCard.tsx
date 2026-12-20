import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Icon tile edge from the web spec. */
const SPEC = { tile: 36 } as const;

export interface TopicCardProps {
  icon: IconName;
  label: string;
  onPress: () => void;
}

/** Quick-start topic: tinted icon tile and a label on a `surface` card. Sits in a two-column grid. */
export function TopicCard({ icon, label, onPress }: TopicCardProps) {
  const { colors, space, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({
        flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.s1_5 - space.s0_5 / 2, padding: space.s1_5, borderRadius: radius.lg,
        backgroundColor: pressed ? colors.surfaceSunken : colors.surface, borderWidth: 1, borderColor: colors.border,
      })}
    >
      <View style={{ width: SPEC.tile, height: SPEC.tile, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSubtle }}>
        <Icon name={icon} size={18} color="brandInk" />
      </View>
      <Text variant="label" style={{ flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}
