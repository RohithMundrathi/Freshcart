import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Text } from './Text';

/** Number disc from the web spec. */
const SPEC = { disc: 24, font: 12 } as const;

export interface NumberedSectionProps {
  n: number;
  title: string;
  /** Link on the right ("Change", "View"). */
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}

/** Checkout step: a card headed by an ink number disc, the title and an optional link. */
export function NumberedSection({ n, title, action, onAction, children }: NumberedSectionProps) {
  const { colors, space, radius, size } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 - space.s0_5 / 2, marginBottom: space.s1_5, minHeight: action ? size.touchMin : undefined, marginVertical: action ? -space.s1 : 0 }}>
        <View importantForAccessibility="no-hide-descendants" style={{ width: SPEC.disc, height: SPEC.disc, borderRadius: SPEC.disc / 2, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Text color="surface" style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.font, lineHeight: SPEC.font + 2, fontVariant: ['tabular-nums'] }}>{n}</Text>
        </View>
        <Text variant="subtitle" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
        {action ? (
          <Pressable accessibilityRole="link" accessibilityLabel={`${action} ${title}`} onPress={onAction} style={{ minHeight: size.touchMin, justifyContent: 'center', paddingLeft: space.s1 }}>
            <Text variant="label" color="brand" style={{ fontFamily: FONT_FAMILY['600'] }}>{action}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}
