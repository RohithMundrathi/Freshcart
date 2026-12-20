import React from 'react';
import { FONT_FAMILY } from '../theme';
import { Text, type TextProps } from './Text';

export interface TextLinkProps extends Omit<TextProps, 'color' | 'onPress'> {
  onPress: () => void;
}

/**
 * Inline link: `brand` text, semibold. Nest it inside a `Text` sentence ("agree to our Terms").
 * For a standalone tap target use `Button variant="ghost"` so it meets the 44px minimum.
 */
export function TextLink({ onPress, style, children, ...rest }: TextLinkProps) {
  return (
    <Text accessibilityRole="link" color="brand" onPress={onPress} style={[{ fontFamily: FONT_FAMILY['600'] }, style]} {...rest}>
      {children}
    </Text>
  );
}
