import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { LOGO_MARK } from '../data/art';
import { useTheme } from '../theme';
import { Text } from './Text';
import { Wordmark } from './Wordmark';

export interface LogoProps {
  /** Mark edge length; the wordmark scales with it. */
  size?: number;
  wordmark?: boolean;
  tagline?: string;
  /** Use on `brand` fills. */
  inverse?: boolean;
}

/** FreshKart mark (never recoloured) plus the "FreshKart" wordmark in Figtree 800. */
export function Logo({ size = 40, wordmark = true, tagline, inverse }: LogoProps) {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.28 }}>
      <SvgXml xml={LOGO_MARK} width={size} height={size} accessibilityLabel="FreshKart" />
      {wordmark && (
        <View>
          <Wordmark size={size * 0.62} inverse={inverse} />
          {tagline ? (
            <Text variant="caption" color="inkMuted" style={{ marginTop: space.s0_5 }}>{tagline}</Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
