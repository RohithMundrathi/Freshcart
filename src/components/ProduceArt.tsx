import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { ART } from '../data/art';
import type { ArtName, Tint } from '../models/types';
import { useTheme, type ColorName } from '../theme';

const TILE: Record<Tint, ColorName> = {
  neutral: 'tile', red: 'tileRed', orange: 'tileOrange', green: 'tileGreen', cream: 'tileCream',
};

/** Illustration share of the tile, per the web spec (78%). */
const ART_SHARE = 0.78;

export interface ProduceArtProps {
  art: ArtName;
  tint?: Tint;
  /** Square edge length. Omit to fill the parent (give the parent a size). */
  size?: number;
  round?: boolean;
  /** Draw the illustration alone, filling `size`, with no tile (splash sprites, empty-state discs). */
  bare?: boolean;
  /** Accessibility label; omit when a caption already names the product. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/** Flat produce illustration on a tinted tile. Swap for photography later behind this same slot. */
export function ProduceArt({ art, tint = 'neutral', size, round, bare, label, style }: ProduceArtProps) {
  const { colors, radius } = useTheme();
  const xml = ART[art];
  const share = bare ? '100%' : `${ART_SHARE * 100}%`;
  return (
    <View
      accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      style={[
        { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
        !bare && { backgroundColor: colors[TILE[tint]], borderRadius: round ? radius.full : radius.lg },
        size ? { width: size, height: size } : null,
        style,
      ]}
    >
      {xml ? <SvgXml xml={xml} width={share} height={share} /> : null}
    </View>
  );
}
