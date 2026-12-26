import React from 'react';
import { View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { ROUTES, TABS } from '../navigation/routes';

/** How far (px) or how fast (px/s) a horizontal drag must go to change tab. */
const SPEC = { distance: 72, velocity: 700, activeX: 24, failY: 16 } as const;

/**
 * Swipe left or right anywhere on a tab to move to the next or previous tab. Mostly-vertical drags fail the gesture, so
 * scrolling is untouched. Wrap the Tabs navigator once; the first and last tab simply ignore the outward swipe.
 */
export function TabSwipe({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-SPEC.activeX, SPEC.activeX],
    failOffsetY: [-SPEC.failY, SPEC.failY],
    onDeactivate: (e) => {
      const i = TABS.findIndex((t) => path === `/${t.id}`);
      if (i < 0) return;
      const left = e.translationX < -SPEC.distance || e.velocityX < -SPEC.velocity;
      const right = e.translationX > SPEC.distance || e.velocityX > SPEC.velocity;
      const to = left ? TABS[i + 1] : right ? TABS[i - 1] : undefined;
      if (to) router.navigate(ROUTES[to.id]);
    },
  });
  return <GestureDetector gesture={pan}><View style={{ flex: 1 }}>{children}</View></GestureDetector>;
}
