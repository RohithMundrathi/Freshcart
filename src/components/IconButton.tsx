import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme, type ColorName } from '../theme';
import { Icon, ICON_SIZE, type IconName } from './Icon';

/** Unread dot: 8px with a 2px surface ring, offset from the button's top-right (web spec). */
const DOT = { size: 8, top: 9, right: 10 } as const;

export interface IconButtonProps {
  icon: IconName;
  /** Required: an icon-only button has no visible text. */
  label: string;
  onPress: () => void;
  color?: ColorName;
  disabled?: boolean;
  /** `ghost` (default) is bare; `outlined` has a hairline border on `surface`. */
  variant?: 'ghost' | 'outlined';
  /** Circular instead of rounded-square. */
  round?: boolean;
  /** Red unread dot. */
  dot?: boolean;
}

/** 44px icon-only button (back, close, filter, bell). Pressed fills with `surface-sunken`. */
export function IconButton({ icon, label, onPress, color = 'ink', disabled, variant = 'ghost', round, dot }: IconButtonProps) {
  const { colors, size, radius } = useTheme();
  const outlined = variant === 'outlined';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: size.touchMin, height: size.touchMin, borderRadius: round ? radius.full : radius.md, alignItems: 'center', justifyContent: 'center',
        backgroundColor: pressed ? colors.surfaceSunken : outlined ? colors.surface : 'transparent',
        borderWidth: outlined ? 1 : 0, borderColor: colors.border, opacity: disabled ? 0.45 : 1,
      })}
    >
      <Icon name={icon} size={ICON_SIZE.nav} color={color} />
      {dot ? (
        <View
          style={{
            position: 'absolute', top: DOT.top, right: DOT.right, width: DOT.size, height: DOT.size, borderRadius: DOT.size / 2,
            backgroundColor: colors.error, borderWidth: 2, borderColor: colors.surface, boxSizing: 'content-box',
          }}
        />
      ) : null}
    </Pressable>
  );
}
