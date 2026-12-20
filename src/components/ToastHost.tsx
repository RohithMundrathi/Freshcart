import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useUIStore } from '../state/ui';
import { Toast } from './Toast';

/** Stacks up to three toasts at the top of the screen, below the status bar. Mount once, at the app root. */
export function ToastHost() {
  const toasts = useUIStore((s) => s.toasts);
  const dismiss = useUIStore((s) => s.dismissToast);
  const insets = useSafeAreaInsets();
  const { space } = useTheme();
  return (
    <View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute', top: insets.top + space.s1, left: Math.max(insets.left, space.s1_5), right: Math.max(insets.right, space.s1_5),
        gap: space.s1, zIndex: 80,
      }}
    >
      {toasts.map(({ id, duration: _duration, onAction, ...t }) => (
        <Toast
          key={id}
          {...t}
          onAction={onAction ? () => { onAction(); dismiss(id); } : undefined}
          onClose={() => dismiss(id)}
        />
      ))}
    </View>
  );
}
