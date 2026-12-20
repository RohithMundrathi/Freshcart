import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Icon disc from the Notifications row spec. */
const SPEC = { disc: 40 } as const;

export interface PermissionPromptProps {
  icon: IconName;
  title: string;
  message: string;
  action: string;
  onAction: () => void;
}

/** Inline ask for an OS permission: icon, what you get, and one verb button. Shown until the permission is granted. */
export function PermissionPrompt({ icon, title, message, action, onAction }: PermissionPromptProps) {
  const { colors, space, radius } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s1_5, borderRadius: radius.md, backgroundColor: colors.brandSubtle }}>
      <View style={{ width: SPEC.disc, height: SPEC.disc, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
        <Icon name={icon} size={20} color="brandInk" />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="label" color="brandInk">{title}</Text>
        <Text variant="caption" color="brandInk">{message}</Text>
      </View>
      <Button size="sm" onPress={onAction}>{action}</Button>
    </View>
  );
}
