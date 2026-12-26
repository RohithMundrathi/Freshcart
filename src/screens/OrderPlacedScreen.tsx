import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { LottieAnimation } from '../components/LottieAnimation';
import { ProduceArt } from '../components/ProduceArt';
import { Reveal } from '../components/Reveal';
import { Text } from '../components/Text';
import { SERVICE } from '../data/catalog';
import { ORDER_PLACED } from '../data/orderPlaced';
import { useReduceMotion } from '../hooks/useAnimationGates';
import { formatINR } from '../models/product';
import type { Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { getProduct, useOrders, useUI } from '../state';
import { useTheme } from '../theme';

/** Screen 17 measurements: the animation, the arrival icon tile, the item thumbnails (orders.jsx · OrderPlacedScreen). */
const SPEC = { animation: 220, tile: 44, thumb: 44, maxThumbs: 6, tick: 40, fps: 60, missingMs: 4000 } as const;

/** Shown after checkout: the order-placed animation plays once, then the title, arrival slot, order summary and what to do next. */
export default function OrderPlacedScreen() {
  const { id, preorder } = useLocalSearchParams<{ id?: string; preorder?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, size } = useTheme();
  const orders = useOrders();
  const ui = useUI();
  const reduced = useReduceMotion();
  const [done, setDone] = useState(false);
  const buzzed = useRef(false);

  // An explicit id never falls back to another order. Checkout adds the order before opening this screen; after a restart
  // the list may still be loading, so give it a moment before treating the order as gone.
  const o = id ? orders.get(id) : orders.list[0];
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), SPEC.missingMs); return () => clearTimeout(t); }, []);

  // A success tap as the tick lands (about frame 40); once only, straight away under reduced motion.
  useEffect(() => {
    if (buzzed.current) return;
    buzzed.current = true;
    const t = setTimeout(() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); }, reduced ? 0 : (SPEC.tick / SPEC.fps) * 1000);
    return () => clearTimeout(t);
  }, [reduced]);

  // Nothing to show if the order is gone (e.g. the app was restarted on this screen).
  useEffect(() => { if (!o && (waited || !id)) router.replace(ROUTES.home); }, [o, waited, id, router]);
  if (!o) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  const items = o.items.flatMap((i) => { const p = getProduct(i.id); return p ? [p] : []; }) as Product[];
  const isPreorder = preorder === '1' || ui.closed;
  const gutter = space.s2;
  const card = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s2 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + space.s3, paddingBottom: space.s3 }}>
        <View style={{ alignItems: 'center', paddingHorizontal: space.s3, paddingBottom: space.s1 }}>
          <LottieAnimation name="order-placed" size={SPEC.animation} onComplete={() => setDone(true)} />
          <Text variant="titleLg" accessibilityRole="header" style={{ textAlign: 'center', marginTop: space.s0_5, marginBottom: space.s0_5 + space.s0_5 / 2 }}>
            {isPreorder ? ORDER_PLACED.title.preorder : ORDER_PLACED.title.normal}
          </Text>
          <Text color="inkMuted" style={{ textAlign: 'center', maxWidth: 290 }}>{ORDER_PLACED.sub}</Text>
        </View>

        <View style={{ paddingHorizontal: gutter + insets.left, paddingTop: space.s2, gap: space.s1_5 }}>
          <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: space.s1_5 }]}>
            <View style={{ width: SPEC.tile, height: SPEC.tile, borderRadius: radius.md, backgroundColor: colors.brandSubtle, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="clock" size={20} color="brandInk" />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="inkMuted">{ORDER_PLACED.arriving}</Text>
              <Text variant="subtitle">{o.slot}</Text>
            </View>
            {ui.raining ? <Badge tone="rain">{ORDER_PLACED.rainDelay(SERVICE.rain.delay)}</Badge> : null}
          </View>

          <View style={card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="subtitle">{ORDER_PLACED.order(o.id)}</Text>
              <Text variant="subtitle" style={{ fontVariant: ['tabular-nums'] }}>{formatINR(o.total)}</Text>
            </View>
            <Text variant="caption" color="inkMuted" style={{ marginTop: space.s0_5 / 2 }}>{ORDER_PLACED.meta(items.length, o.payment)}</Text>
            <View style={{ flexDirection: 'row', gap: space.s1, marginTop: space.s1_5 }}>
              {items.slice(0, SPEC.maxThumbs).map((p) => (
                <ProduceArt key={p.id} art={p.art} tint={p.tint} image={p.images?.[0]} size={SPEC.thumb} style={{ borderRadius: radius.md }} />
              ))}
            </View>
          </View>

          {done ? (
            <Reveal duration={220} offset={0}>
              <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s0_5 + space.s0_5 / 2 }}>
                <Icon name="bell" size={14} color="inkMuted" />
                <Text variant="caption" color="inkMuted">{ORDER_PLACED.notify}</Text>
              </View>
            </Reveal>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={{
          flexDirection: 'row', gap: space.s1_5, paddingHorizontal: gutter + insets.left, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5),
          backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, minHeight: size.controlH,
        }}
      >
        <Button variant="secondary" size="lg" style={{ flex: 1 }} onPress={() => router.replace(ROUTES.home)}>{ORDER_PLACED.continue}</Button>
        <Button size="lg" icon="truck" style={{ flex: 1.3 }} onPress={() => router.replace(ROUTES.tracking(o.id, true))}>{ORDER_PLACED.track}</Button>
      </View>
    </View>
  );
}
