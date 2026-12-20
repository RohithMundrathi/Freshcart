import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

/** Monogram circle and glyph sizes from the web spec. */
const MONOGRAM = 22;
const GLYPH = 12;

export interface GoogleButtonProps {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

/**
 * "Continue with Google": a SecondaryButton with a plain G monogram. Replace the monogram with Google's
 * official sign-in button asset before production (see the design system's Iconography notes).
 */
export function GoogleButton({ onPress, loading, disabled }: GoogleButtonProps) {
  const { colors } = useTheme();
  return (
    <Button
      block size="lg" variant="secondary" loading={loading} disabled={disabled} onPress={onPress}
      leading={(
        <View
          importantForAccessibility="no-hide-descendants"
          style={{ width: MONOGRAM, height: MONOGRAM, borderRadius: MONOGRAM / 2, borderWidth: 1.5, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: FONT_FAMILY['800'], fontSize: GLYPH, lineHeight: GLYPH + 2 }}>G</Text>
        </View>
      )}
    >
      Continue with Google
    </Button>
  );
}
