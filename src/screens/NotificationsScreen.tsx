import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { refreshOrders } from '../hooks/useOrdersSync';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { NotificationRow } from '../components/NotificationRow';
import { PermissionPrompt } from '../components/PermissionPrompt';
import { KINDS, NOTIFICATIONS_COPY as COPY, PUSH, type NotifKind } from '../data/notifications';
import { usePushPermission } from '../hooks/usePushPermission';
import type { Notification } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { api } from '../api/client';
import { useOrders, useToast, useUI } from '../state';
import { useTheme } from '../theme';

/** Where a notification leads: the order it is about (or the one its text names, else the live one), support, the discount listing, or the arrival's product. */
function routeFor(n: Notification, orders: ReturnType<typeof useOrders>) {
  if (n.kind === 'support') return ROUTES.support;
  if (n.kind === 'order' || n.kind === 'delivery') {
    const id = n.order ?? /FK-\d+/.exec(`${n.title} ${n.body}`)?.[0] ?? orders.list.find((o) => o.status >= 0 && o.status < 4)?.id ?? orders.list[0]?.id;
    return id ? ROUTES.tracking(id) : ROUTES.orders;
  }
  if (n.kind === 'offer') return ROUTES.listing({ sort: 'discount' });
  return ROUTES.product(COPY.arrivalProduct);
}

/** Notifications: kind filter chips with an unread count, unread dots, Mark all read, tap to open the thing it is about, and the push-permission ask. */
export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const ui = useUI();
  const orders = useOrders();
  const push = usePushPermission();
  const toast = useToast();
  /** Read on the device at once, then on the server (a failure is a Toast; the next sync shows the truth). */
  const markRead = (id: string | 'all') => {
    ui.markRead(id);
    api.notifications.markRead(id).catch(() => toast.show({ type: 'error', message: COPY.markFailed }));
  };
  const refreshControl = usePullRefresh(refreshOrders);
  const [filter, setFilter] = useState<'all' | NotifKind>('all');

  const list = ui.notifications.filter((n) => filter === 'all' || n.kind === filter);
  const side = { paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right };
  const askPush = push.status === 'undetermined' || push.status === 'denied';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.s1_5 }}>
        <AppBar
          title={COPY.title} surface onBack={() => (router.canGoBack() ? router.back() : router.replace(ROUTES.home))}
          actions={ui.unread > 0 ? <Button variant="ghost" size="sm" onPress={() => markRead('all')}>{COPY.markAll}</Button> : undefined}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...side, gap: space.s1, alignItems: 'center' }}>
          <Chip active={filter === 'all'} onPress={() => setFilter('all')} count={ui.unread || undefined}>{COPY.all}</Chip>
          {(Object.keys(KINDS) as NotifKind[]).map((k) => <Chip key={k} active={filter === k} onPress={() => setFilter(k)}>{KINDS[k].label}</Chip>)}
        </ScrollView>
      </View>

      <ScrollView refreshControl={refreshControl} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: space.s1, paddingBottom: Math.max(insets.bottom, space.s1_5) + space.s2 }}>
        {askPush ? (
          <View style={{ ...side, paddingVertical: space.s1 }}>
            <PermissionPrompt
              icon="bell" title={PUSH.title} message={push.status === 'denied' ? PUSH.deniedMessage : PUSH.message}
              action={push.status === 'denied' ? PUSH.settings : PUSH.action} onAction={push.request}
            />
          </View>
        ) : null}
        {list.length === 0 ? (
          <EmptyState art="organic" icon="bell" title={COPY.empty.title} message={COPY.empty.message} />
        ) : list.map((n) => (
          <NotificationRow key={n.id} notification={n} onPress={(x) => { if (!x.read) markRead(x.id); router.push(routeFor(x, orders)); }} />
        ))}
      </ScrollView>
    </View>
  );
}
