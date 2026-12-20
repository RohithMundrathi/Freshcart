import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';

/** Blank themed page. Placeholder body for routes whose screen is not built yet. */
export function EmptyScreen({ children }: { children?: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={{ flex: 1, backgroundColor: colors.bg }}>{children}</View>;
}
