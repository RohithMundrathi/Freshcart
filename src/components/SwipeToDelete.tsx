import React, { useRef } from 'react';
import { View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Width of the revealed Remove action. */
const SPEC = { action: 88 } as const;

export interface SwipeToDeleteProps {
  children: React.ReactNode;
  /** Fires when the row is swiped open. The row springs back, so a ConfirmDialog can decide. */
  onDelete: () => void;
  /** Names the row for screen readers; it has no swipe gesture there, so the row must also offer a visible Remove. */
  label: string;
}

/** Swipe a row left to reveal a red Remove action. Opening it calls `onDelete` and closes the row again. */
export function SwipeToDelete({ children, onDelete, label }: SwipeToDeleteProps) {
  const { colors, space, radius } = useTheme();
  const ref = useRef<SwipeableMethods>(null);
  return (
    <Swipeable
      ref={ref} friction={2} rightThreshold={SPEC.action / 2} overshootRight={false}
      onSwipeableOpen={() => { onDelete(); ref.current?.close(); }}
      renderRightActions={() => (
        <View
          accessible={false} importantForAccessibility="no-hide-descendants"
          style={{ width: SPEC.action, marginLeft: space.s1, borderRadius: radius.lg, backgroundColor: colors.errorInk, alignItems: 'center', justifyContent: 'center', gap: space.s0_5 }}
        >
          <Icon name="trash" size={22} color="surface" />
          <Text variant="caption" color="surface" style={{ fontFamily: FONT_FAMILY['700'] }}>Remove</Text>
        </View>
      )}
    >
      <View accessibilityLabel={label}>{children}</View>
    </Swipeable>
  );
}
