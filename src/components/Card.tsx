import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Text } from './Text';

export interface CardProps {
  /** Section heading inside the card (`subtitle`). */
  title?: string;
  /** Link on the right of the heading, with its handler. Without a handler it is a plain label (an order number). */
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}

/** `surface` panel with a hairline border, `radius-lg`, 16px padding and an optional titled header. */
export function Card({ title, action, onAction, children }: CardProps) {
  const { colors, space, radius, size } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s2 }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.s1_5 }}>
          <Text variant="subtitle" accessibilityRole="header">{title}</Text>
          {action && !onAction ? (
            <Text variant="label" color="brand" style={{ fontFamily: FONT_FAMILY['600'] }}>{action}</Text>
          ) : action ? (
            <Pressable accessibilityRole="link" onPress={onAction} style={{ minHeight: size.touchMin, justifyContent: 'center' }}>
              <Text variant="label" color="brand" style={{ fontFamily: FONT_FAMILY['600'] }}>{action}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}
