import React from 'react';
import { Pressable, View } from 'react-native';
import { KINDS, type NotifKind } from '../data/notifications';
import type { Notification } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Icon disc and unread dot from the web spec. */
const SPEC = { disc: 40, dot: 8 } as const;

export interface NotificationRowProps {
  notification: Notification;
  onPress: (n: Notification) => void;
}

/** One notification: kind icon on a tinted disc, title (bold while unread) with time, body and a `brand` unread dot. */
export function NotificationRow({ notification: n, onPress }: NotificationRowProps) {
  const { colors, space, radius } = useTheme();
  const k = KINDS[n.kind as NotifKind] ?? KINDS.order;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body}`} onPress={() => onPress(n)}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'flex-start', gap: space.s1_5 + space.s0_5 / 2, minHeight: 56, paddingVertical: space.s1_5, paddingHorizontal: space.s2,
        backgroundColor: pressed ? colors.surfaceSunken : n.read ? 'transparent' : colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
      })}
    >
      <View style={{ width: SPEC.disc, height: SPEC.disc, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors[k.bg] }}>
        <Icon name={k.icon} size={20} color={k.fg} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s1 }}>
          <Text style={{ flexShrink: 1, fontFamily: FONT_FAMILY[n.read ? '500' : '700'] }}>{n.title}</Text>
          <Text variant="caption" color="inkMuted">{n.time}</Text>
        </View>
        <Text variant="bodySm" color="inkMuted" style={{ marginTop: space.s0_5 / 2 }}>{n.body}</Text>
      </View>
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ width: SPEC.dot, height: SPEC.dot, borderRadius: SPEC.dot / 2, marginTop: space.s0_5 + space.s0_5 / 2, backgroundColor: n.read ? 'transparent' : colors.brand }}
      />
    </Pressable>
  );
}
