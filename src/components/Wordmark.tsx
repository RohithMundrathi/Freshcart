import React from 'react';
import { useTheme } from '../theme';
import { Text } from './Text';

export interface WordmarkProps {
  /** Font size in px; line height scales with it. */
  size: number;
  /** Letter spacing in em (negative tightens). Logo uses -0.03, the splash title -0.04. */
  tracking?: number;
  /** Use on `brand` fills: both halves render in `on-brand`. */
  inverse?: boolean;
}

/** "Fresh" + "Kart" set in Figtree 800, "Kart" in `brand`. */
export function Wordmark({ size, tracking = -0.03, inverse }: WordmarkProps) {
  const { type } = useTheme();
  const base = { fontFamily: type.display.fontFamily, fontSize: size, lineHeight: Math.round(size * 1.2), letterSpacing: size * tracking };
  return (
    <Text color={inverse ? 'onBrand' : 'ink'} style={base} accessibilityLabel="FreshKart">
      Fresh<Text color={inverse ? 'onBrand' : 'brand'} style={base}>Kart</Text>
    </Text>
  );
}
