import React from 'react';
import { Pressable, View } from 'react-native';
import type { ArtName, Tint } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { ProduceArt } from './ProduceArt';
import { Text } from './Text';

/** Card and image sizes from the web spec (`fk-cat`). */
const SPEC = { width: 76, image: 64 } as const;

export interface CategoryCardProps {
  label: string;
  art: ArtName;
  tint?: Tint;
  /** Selected: a brand ring around the image and a brand label. */
  active?: boolean;
  onPress?: () => void;
}

/** Round produce image with a two-line label. Sits in a horizontal rail. */
export function CategoryCard({ label, art, tint, active, onPress }: CategoryCardProps) {
  const { colors, space, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active }} onPress={onPress}
      style={{ width: SPEC.width, alignItems: 'center', gap: space.s1 }}
    >
      <View
        style={[
          { width: SPEC.image, height: SPEC.image, borderRadius: radius.full },
          // Ring: a 2px surface gap, then a 2px brand ring, drawn outside the image so it never shifts the layout.
          active && { boxShadow: [
            { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 2, color: colors.surface },
            { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 4, color: colors.brand },
          ] },
        ]}
      >
        <ProduceArt art={art} tint={tint} round style={{ width: '100%', height: '100%' }} />
      </View>
      <Text variant="caption" numberOfLines={2} color={active ? 'brand' : 'ink'} style={{ textAlign: 'center', fontFamily: FONT_FAMILY['600'] }}>
        {label}
      </Text>
    </Pressable>
  );
}
