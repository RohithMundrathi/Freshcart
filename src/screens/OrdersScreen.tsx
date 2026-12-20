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
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { ORDERS, groupOrders, type OrderTab } from '../data/orders';
import { useInvoice } from '../hooks/useInvoice';
import type { Order, Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { getProduct, useCartStore, useOrders, useToast } from '../state';
import { useTheme } from '../theme';

const productsOf = (o: Order): Product[] => o.items.flatMap((i) => { const p = getProduct(i.id); return p ? [p] : []; });

/** My Orders tab: Active / Completed / Cancelled with counts, order cards with Track, Reorder, Invoice and Get help. */
export default function OrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const orders = useOrders();
  const toast = useToast();
  const invoice = useInvoice();
  const [tab, setTab] = useState<OrderTab>('active');

  const groups = groupOrders(orders.list);
  const list = groups[tab];
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };

  /** Put the order's in-stock items back in the cart (one Toast for the lot), then open the cart. */
  const reorder = async (o: Order) => {
    const cart = useCartStore.getState();
    if (supabase && o.uuid) {
      // The server decides what is in stock; the local cart (what the app prices from) is set to match.
      try {
        const r = await api.orders.reorder(o.uuid);
        if (r.added.length === 0) { toast.show(ORDERS.reorderNone); return; }
        r.added.forEach((a) => cart.set(a.product_id, a.cart_qty));
        toast.show({ type: 'success', ...ORDERS.reordered(r.added.length) });
        if (r.skipped.length) toast.show(ORDERS.reorderSkipped(r.skipped.length));
        router.navigate(ROUTES.cart);
      } catch (e) {
        toast.show({ type: 'error', message: ORDERS.reorderFailed, detail: e instanceof Error ? e.message : undefined, action: ORDERS.retry, onAction: () => reorder(o) });
      }
      return;
    }
    const lines = o.items.flatMap((i) => { const p = getProduct(i.id); return p && p.stock > 0 ? [{ id: i.id, qty: i.qty }] : []; });
    const skipped = o.items.length - lines.length;
    if (lines.length === 0) { toast.show(ORDERS.reorderNone); return; }
    lines.forEach((l) => cart.set(l.id, (cart.items[l.id] || 0) + l.qty));
    toast.show({ type: 'success', ...ORDERS.reordered(lines.length) });
    if (skipped) toast.show(ORDERS.reorderSkipped(skipped));
    router.navigate(ROUTES.cart);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.s1_5 }}>
        <AppBar title={ORDERS.title} surface actions={<IconButton icon="help" label="Help" onPress={() => router.push(ROUTES.support)} />} />
        <View style={side}>
          <Tabs value={tab} onChange={setTab} tabs={ORDERS.tabs.map((t) => ({ ...t, count: groups[t.value].length }))} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...side, paddingTop: space.s2, paddingBottom: space.s3, gap: space.s1_5 }}>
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
                order={o} products={productsOf(o)} onOpen={(x) => router.push(ROUTES.tracking(x.id))}
                actions={(
                  <>
                    {active
                      ? <Button size="sm" icon="truck" style={{ flex: 1 }} onPress={() => router.push(ROUTES.tracking(o.id))}>{ORDERS.track}</Button>
                      : <Button size="sm" variant="tonal" icon="refresh" style={{ flex: 1 }} onPress={() => reorder(o)}>{ORDERS.reorder}</Button>}
                    {!cancelled
                      ? <Button size="sm" variant="secondary" icon="download" style={{ flex: 1 }} loading={invoice.busy === o.id} onPress={() => invoice.download(o)}>{ORDERS.invoice}</Button>
                      : <Button size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => router.push(ROUTES.support)}>{ORDERS.help}</Button>}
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
