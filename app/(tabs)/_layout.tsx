import React from 'react';
import { Tabs } from 'expo-router';
import { TabSwipe } from '../../src/components/TabSwipe';
import { BottomNav } from '../../src/components/BottomNav';
import { TABS } from '../../src/navigation/routes';
import { useCartStore } from '../../src/state';

export default function TabsLayout() {
  const cartCount = useCartStore((s) => Object.values(s.items).reduce((n, q) => n + q, 0));
  return (
    <TabSwipe>
    <Tabs
      screenOptions={{ headerShown: false, animation: 'fade' }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <BottomNav
          items={TABS}
          active={state.routes[state.index].name}
          badges={{ cart: cartCount }}
          onChange={(id) => {
            const route = state.routes.find((r) => r.name === id);
            if (!route) return;
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!event.defaultPrevented && state.routes[state.index].key !== route.key) navigateToTab(route.key);
          }}
        />
      )}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.id} name={t.id} options={{ title: t.label }} />
      ))}
    </Tabs>
    </TabSwipe>
  );
}
