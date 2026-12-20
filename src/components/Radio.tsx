import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';

/** Radio mark from the web spec: 22px ring, 3px gap to the dot. */
const SPEC = { size: 22, ring: 2, gap: 3 } as const;

/** Decorative radio indicator for option cards; the card itself carries the radio role and state. */
export function Radio({ selected }: { selected: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{ width: SPEC.size, height: SPEC.size, borderRadius: SPEC.size / 2, borderWidth: SPEC.ring, borderColor: selected ? colors.brand : colors.borderStrong, padding: SPEC.gap - SPEC.ring }}
    >
      {selected ? <View style={{ flex: 1, borderRadius: SPEC.size, backgroundColor: colors.brand }} /> : null}
    </View>
  );
}
