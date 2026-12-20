import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './Text';

export interface ListGroupProps {
  /** Small caps heading above the card ("Shopping"). */
  title?: string;
  children: React.ReactNode;
}

/** A titled card that holds `ListRow`s. */
export function ListGroup({ title, children }: ListGroupProps) {
  const { colors, space, radius } = useTheme();
  return (
    <View>
      {title ? <Text variant="overline" color="inkMuted" accessibilityRole="header" style={{ paddingHorizontal: space.s0_5, paddingBottom: space.s1 }}>{title}</Text> : null}
      <View style={{ overflow: 'hidden', paddingVertical: space.s0_5, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
        {children}
      </View>
    </View>
  );
}
