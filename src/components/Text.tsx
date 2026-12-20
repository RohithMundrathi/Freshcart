import React from 'react';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { useTheme, type ColorName, type TypeName } from '../theme';

export interface TextProps extends RNTextProps {
  /** Type-scale token. Defaults to `body`. */
  variant?: TypeName;
  /** Colour token. Defaults to `ink`. */
  color?: ColorName;
  /** Renders UPPERCASE; use for `overline` badges and eyebrows (never type caps by hand). */
  upper?: boolean;
}

/** The only way to render text: font family, size, line height and colour all come from tokens. */
export function Text({ variant = 'body', color = 'ink', upper, style, children, ...rest }: TextProps) {
  const t = useTheme();
  return (
    <RNText
      {...rest}
      style={[t.type[variant], { color: t.colors[color] }, upper && { textTransform: 'uppercase' }, style]}
    >
      {children}
    </RNText>
  );
}
