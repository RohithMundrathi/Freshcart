import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Countdown } from '../components/Countdown';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { Illustration } from '../components/Illustration';
import { ProduceArt } from '../components/ProduceArt';
import { Switch } from '../components/Switch';
import { Text } from '../components/Text';
import { CLOSED } from '../data/closed';
import { useCountdown } from '../hooks/useCountdown';
import { formatINR } from '../models/product';
import { ROUTES } from '../navigation/routes';
import { useCart, useToast } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** From the web reference: hero art cap, top row height, saved-cart avatar size and overlap, footer split (Browse 1 : Pre-order 1.6). */
const SPEC = { artMax: 300, topRow: 44, avatar: 36, overlap: 10, browseFlex: 1, preorderFlex: 1.6, heroPadX: 24 } as const;

/** Shop closed: night hero with a live countdown, earliest pre-order slot, saved cart, notify toggle, store hours and Browse / Pre-order. */
export default function ShopClosedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius } = useTheme();
  const cart = useCart();
  const toast = useToast();
  const [h, m, sec] = useCountdown(CLOSED.reopensInMin);
  const [notify, setNotify] = useState(false);

  const n = cart.totals.count;
  const side = { paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right };
  const canGoBack = router.canGoBack();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* The hero is dark in both themes, so the status bar needs light icons. */}
      <StatusBar style="light" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.s3 }}>
        <View style={{ backgroundColor: colors.night, paddingTop: insets.top + space.s1, paddingBottom: space.s3 + space.s0_5, paddingLeft: SPEC.heroPadX + insets.left, paddingRight: SPEC.heroPadX + insets.right, overflow: 'hidden' }}>
          <View style={{ height: SPEC.topRow, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -space.s2 }}>
            {canGoBack ? <IconButton icon="chev-left" label="Back" color="onNight" onPress={() => router.back()} /> : <View />}
            <IconButton icon="help" label="Help" color="onNight" onPress={() => router.push(ROUTES.support)} />
          </View>
          <View style={{ alignSelf: 'center', width: '100%', maxWidth: SPEC.artMax }}>
            <Illustration name="closed" />
          </View>
          <View style={{ alignItems: 'center', marginTop: space.s1 }}>
            <Text variant="overline" color="accent">{CLOSED.eyebrow}</Text>
            <Text variant="titleLg" color="onNight" accessibilityRole="header" style={{ marginVertical: space.s0_5 + space.s0_5 / 2, textAlign: 'center' }}>{CLOSED.heading}</Text>
            <Text variant="bodySm" color="onNightMuted" style={{ textAlign: 'center', maxWidth: 280, marginBottom: space.s2 }}>{CLOSED.sub}</Text>
            <Countdown hours={h} minutes={m} seconds={sec} />
            <Text variant="caption" color="onNightMuted" style={{ marginTop: space.s1_5 - space.s0_5 / 2 }}>{CLOSED.opensAt}</Text>
          </View>
        </View>

        <View style={{ ...side, paddingTop: space.s2, gap: space.s1_5 }}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s2, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.brand, borderRadius: radius.lg }}
          >
            <View style={{ width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSubtle }}>
              <Icon name="calendar" size={20} color="brandInk" />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="inkMuted">{CLOSED.earliest.label}</Text>
              <Text variant="subtitle">{CLOSED.earliest.value}</Text>
            </View>
            <Badge tone="organic">{CLOSED.earliest.badge}</Badge>
          </View>

          {n > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s2, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
              <View style={{ flexDirection: 'row' }}>
                {cart.totals.lines.slice(0, 3).map((l, i) => (
                  <ProduceArt
                    key={l.product.id} art={l.product.art} tint={l.product.tint} size={SPEC.avatar} round
                    style={{ marginLeft: i ? -SPEC.overlap : 0, borderWidth: 2, borderColor: colors.surface }}
                  />
                ))}
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodySm" style={{ fontFamily: FONT_FAMILY['700'] }}>{CLOSED.saved.title}</Text>
                <Text variant="bodySm" color="inkMuted">{CLOSED.saved.summary(n, formatINR(cart.totals.subtotal))}</Text>
              </View>
              <Button variant="ghost" size="sm" onPress={() => router.navigate(ROUTES.cart)}>{CLOSED.saved.view}</Button>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s2, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSunken }}>
              <Icon name="bell" size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT_FAMILY['600'] }}>{CLOSED.notify.title}</Text>
              <Text variant="bodySm" color="inkMuted">{CLOSED.notify.body}</Text>
            </View>
            <Switch checked={notify} label={CLOSED.notify.label} onChange={(v) => { setNotify(v); if (v) toast.show({ type: 'success', message: CLOSED.notify.on }); }} />
          </View>

          <Card title={CLOSED.hoursTitle}>
            {CLOSED.hours.map(([a, b]) => (
              <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s1, paddingVertical: space.s0_5 + space.s0_5 / 2 }}>
                <Text color="inkMuted" style={{ fontFamily: FONT_FAMILY['500'] }}>{a}</Text>
                <Text style={{ fontFamily: FONT_FAMILY['600'], fontVariant: ['tabular-nums'] }}>{b}</Text>
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>

      <View
        style={{
          ...side, flexDirection: 'row', gap: space.s1_5 - space.s0_5 / 2, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5),
          backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
        }}
      >
        <Button variant="secondary" style={{ flex: SPEC.browseFlex }} onPress={() => router.push(ROUTES.listing({}))}>{CLOSED.browse}</Button>
        <Button icon="calendar" style={{ flex: SPEC.preorderFlex }} onPress={() => router.push(n ? ROUTES.checkout : ROUTES.listing({}))}>{CLOSED.preorder(n)}</Button>
      </View>
    </View>
  );
}
