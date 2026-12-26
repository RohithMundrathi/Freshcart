import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { IconButton } from '../components/IconButton';
import { OrderCard } from '../components/OrderCard';
import { Reveal } from '../components/Reveal';
import { Tabs } from '../components/Tabs';
import { ORDERS, groupOrders, type OrderTab } from '../data/orders';
import { refreshOrders } from '../hooks/useOrdersSync';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useReorder } from '../hooks/useReorder';
import type { Order, Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { getProduct, useOrders } from '../state';
import { useTheme } from '../theme';

const productsOf = (o: Order): Product[] => o.items.flatMap((i) => { const p = getProduct(i.id); return p ? [p] : []; });

/** My Orders tab: Active / Completed / Cancelled with counts, order cards with Track, Reorder and Get help. Finished orders open their summary. */
export default function OrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const orders = useOrders();
  const reorder = useReorder();
  const [tab, setTab] = useState<OrderTab>('active');
  const refreshControl = usePullRefresh(refreshOrders);

  const groups = groupOrders(orders.list);
  const list = groups[tab];
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.s1_5 }}>
        <AppBar title={ORDERS.title} surface actions={<IconButton icon="help" label="Help" onPress={() => router.push(ROUTES.support)} />} />
        <View style={side}>
          <Tabs value={tab} onChange={setTab} tabs={ORDERS.tabs.map((t) => ({ ...t, count: groups[t.value].length }))} />
        </View>
      </View>

      <ScrollView refreshControl={refreshControl} showsVerticalScrollIndicator={false} contentContainerStyle={{ ...side, paddingTop: space.s2, paddingBottom: space.s3, gap: space.s1_5 }}>
        {list.length === 0 ? (
          <EmptyState
            art="basket" icon="receipt" title={ORDERS.empty.title(tab)} message={tab === 'active' ? ORDERS.empty.active : ORDERS.empty.other}
            action={ORDERS.empty.action} onAction={() => router.navigate(ROUTES.home)}
          />
        ) : list.map((o) => {
          const active = o.status >= 0 && o.status < 4;
          const cancelled = o.status < 0;
          return (
            <Reveal key={`${tab}-${o.id}`} duration={220} offset={0}>
              <OrderCard
                order={o} products={productsOf(o)} onOpen={(x) => router.push(active ? ROUTES.tracking(x.id) : ROUTES.orderSummary(x.id))}
                onRate={(x, focus) => router.push(ROUTES.rateOrder(x.id, focus))}
                actions={(
                  <>
                    {active
                      ? <Button size="sm" icon="truck" style={{ flex: 1 }} onPress={() => router.push(ROUTES.tracking(o.id))}>{ORDERS.track}</Button>
                      : <Button size="sm" variant="tonal" icon="refresh" style={{ flex: 1 }} onPress={() => reorder(o)}>{ORDERS.reorder}</Button>}
                    {cancelled ? <Button size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => router.push(ROUTES.support)}>{ORDERS.help}</Button> : null}
                  </>
                )}
              />
            </Reveal>
          );
        })}
      </ScrollView>
    </View>
  );
}
