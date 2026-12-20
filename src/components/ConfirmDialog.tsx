import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useTheme } from '../theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Dialog measurements from the web spec. */
const SPEC = { maxWidth: 340, icon: 56, padX: 20, padTop: 24, gutter: 24 } as const;

export interface ConfirmDialogProps {
  open: boolean;
  /** A question: "Remove item?". */
  title: string;
  message: string;
  /** The verb, never "OK". */
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  icon?: IconName;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Centred dialog over a scrim for destructive or irreversible actions. Scrim tap and Android Back cancel. */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'default', icon, loading, onConfirm, onCancel }: ConfirmDialogProps) {
  const { colors, space, radius, shadow } = useTheme();
  const danger = tone === 'danger';
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPEC.gutter }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onCancel} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.overlay }} />
        <View
          accessibilityViewIsModal accessibilityRole="alert" accessibilityLabel={title}
          style={[
            { width: '100%', maxWidth: SPEC.maxWidth, backgroundColor: colors.surfaceRaised, borderRadius: radius.xl, paddingTop: SPEC.padTop, paddingHorizontal: SPEC.padX, paddingBottom: SPEC.padX, alignItems: 'center' },
            shadow.lg,
          ]}
        >
          <View style={{ width: SPEC.icon, height: SPEC.icon, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', marginBottom: space.s1_5, backgroundColor: danger ? colors.errorSubtle : colors.brandSubtle }}>
            <Icon name={icon ?? (danger ? 'trash' : 'help')} size={26} color={danger ? 'errorInk' : 'brandInk'} />
          </View>
          <Text variant="title" style={{ textAlign: 'center', marginBottom: space.s0_5 + space.s0_5 / 2 }}>{title}</Text>
          <Text color="inkMuted" style={{ textAlign: 'center' }}>{message}</Text>
          <View style={{ flexDirection: 'row', gap: space.s1_5, marginTop: space.s2 + space.s0_5, alignSelf: 'stretch' }}>
            <Button variant="secondary" style={{ flex: 1 }} onPress={onCancel}>{cancelLabel}</Button>
            <Button variant={danger ? 'destructive' : 'primary'} style={{ flex: 1 }} onPress={onConfirm} loading={loading}>{confirmLabel}</Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
