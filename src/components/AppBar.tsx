import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { IconButton } from './IconButton';
import { Text } from './Text';

export interface AppBarProps {
  /** Plain title. Ignored when `children` is given. */
  title?: string;
  /** Custom title content (a chat header with avatar and status). */
  children?: React.ReactNode;
  /** Shows a back button when given. */
  onBack?: () => void;
  /** Trailing controls, e.g. an `IconButton`. */
  actions?: React.ReactNode;
  /** `surface` fill with a hairline, for screens with scrolling cards. */
  surface?: boolean;
  center?: boolean;
}

/** `appbar-h` (56px) bar below the status bar: optional back button, title and trailing actions. */
export function AppBar({ title, children, onBack, actions, surface, center }: AppBarProps) {
  const { colors, space, size } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top, paddingLeft: space.s1 + insets.left, paddingRight: space.s1 + insets.right, backgroundColor: surface ? colors.surface : colors.bg,
        borderBottomWidth: surface ? 1 : 0, borderBottomColor: colors.border,
      }}
    >
      <View style={{ height: size.appbarH, flexDirection: 'row', alignItems: 'center', gap: space.s0_5 }}>
        {onBack ? <IconButton icon="chev-left" label="Back" onPress={onBack} /> : null}
        {children ? (
          <View style={{ flex: 1, minWidth: 0, paddingLeft: onBack ? space.s0_5 : space.s1 }}>{children}</View>
        ) : (
          <Text
            variant="title" numberOfLines={1} accessibilityRole="header"
            style={{ flex: 1, paddingLeft: onBack ? space.s0_5 : space.s1, paddingRight: space.s0_5, textAlign: center ? 'center' : 'left' }}
          >
            {title}
          </Text>
        )}
        {actions}
      </View>
    </View>
  );
}
