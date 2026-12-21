import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { LIST_ROW_SPEC } from './ListRow';
import { Text } from './Text';

export interface ListGroupProps {
  /** Small caps heading above the card ("Shopping"). */
  title?: string;
  children: React.ReactNode;
}

/** A titled, softly elevated card that holds `ListRow`s, with hairlines inset to the row text. */
export function ListGroup({ title, children }: ListGroupProps) {
  const { colors, space, radius, shadow } = useTheme();
  // Inset = row padding + icon circle + row gap, so dividers line up under the labels.
  const inset = space.s2 + LIST_ROW_SPEC.tile + space.s1_5 + space.s0_5 / 2;
  const rows = React.Children.toArray(children);
  return (
    <View>
      {title ? <Text variant="overline" color="inkMuted" upper accessibilityRole="header" style={{ paddingHorizontal: space.s0_5, paddingBottom: space.s1 }}>{title}</Text> : null}
      <View style={{ paddingVertical: space.s0_5, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, ...shadow.sm }}>
        <View style={{ overflow: 'hidden', borderRadius: radius.lg }}>
          {rows.map((row, i) => (
            <React.Fragment key={i}>
              {i > 0 ? <View style={{ height: 1, marginLeft: inset, backgroundColor: colors.border }} /> : null}
              {row}
            </React.Fragment>
          ))}
        </View>
      </View>
    </View>
  );
}
