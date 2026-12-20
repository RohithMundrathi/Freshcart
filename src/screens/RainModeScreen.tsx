import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { LottieAnimation } from '../components/LottieAnimation';
import { InfoRow } from '../components/InfoRow';
import { RainEffect } from '../components/RainEffect';
import { StatTile } from '../components/StatTile';
import { Switch } from '../components/Switch';
import { Text } from '../components/Text';
import { RAIN } from '../data/rain';
import { ROUTES } from '../navigation/routes';
import { useCart, useToast } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** Hero illustration width cap and footer split (Schedule 1 : Continue 1.3), from the web reference. */
const SPEC = { cloud: 176, scheduleFlex: 1, continueFlex: 1.3, drops: 30, dropOpacity: 0.35 } as const;

/** Rain mode explainer: hero with falling rain, three stats, what changes, an alert toggle and Schedule later / Continue shopping. */
export default function RainModeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius } = useTheme();
  const cart = useCart();
  const toast = useToast();
  const [alerts, setAlerts] = useState(true);

  const side = { paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right };
  const canGoBack = router.canGoBack();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar title={RAIN.title} surface onBack={canGoBack ? () => router.back() : undefined} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: space.s2, paddingBottom: space.s3, gap: space.s2 }}>
        <View style={{ ...side }}>
          <View style={{ borderRadius: radius.xl, backgroundColor: colors.rainSubtle, overflow: 'hidden', paddingTop: space.s1_5, paddingHorizontal: space.s2, paddingBottom: space.s2 + space.s0_5 }}>
            <RainEffect drops={SPEC.drops} color="rain" opacity={SPEC.dropOpacity} />
            <View style={{ alignSelf: 'center' }}>
              <LottieAnimation name="rain-cloud" size={SPEC.cloud} accessible={false} />
            </View>
            <View style={{ alignItems: 'center' }}>
              <Badge tone="rain" icon="rain">{RAIN.badge}</Badge>
              <Text variant="titleLg" color="rainInk" accessibilityRole="header" style={{ textAlign: 'center', marginTop: space.s1_5 - space.s0_5 / 2, marginBottom: space.s0_5 }}>{RAIN.heading}</Text>
              <Text variant="bodySm" color="rainInk" style={{ textAlign: 'center' }}>{RAIN.sub}</Text>
            </View>
          </View>
        </View>

        <View style={{ ...side, flexDirection: 'row', gap: space.s1 }}>
          {RAIN.stats.map((s) => <StatTile key={s.label} icon={s.icon} value={s.value} label={s.label} />)}
        </View>

        <View style={{ ...side, gap: space.s1_5 }}>
          <Card title={RAIN.changesTitle}>
            {RAIN.changes.map((c) => <InfoRow key={c.title} icon={c.icon} title={c.title} body={c.body} />)}
          </Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s2, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSunken }}>
              <Icon name="bell" size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONT_FAMILY['600'] }}>{RAIN.alert.title}</Text>
              <Text variant="bodySm" color="inkMuted">{RAIN.alert.body}</Text>
            </View>
            <Switch
              checked={alerts} label={RAIN.alert.label}
              onChange={(v) => { setAlerts(v); toast.show({ type: v ? 'success' : 'info', message: v ? RAIN.alert.on : RAIN.alert.off }); }}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s0_5 + space.s0_5 / 2, paddingHorizontal: space.s1 }}>
            <Icon name="umbrella" size={14} color="inkMuted" />
            <Text variant="caption" color="inkMuted" style={{ flexShrink: 1, textAlign: 'center' }}>{RAIN.tip}</Text>
          </View>
        </View>
      </ScrollView>

      <View
        style={{
          ...side, flexDirection: 'row', gap: space.s1_5 - space.s0_5 / 2, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5),
          backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
        }}
      >
        <Button variant="secondary" icon="calendar" style={{ flex: SPEC.scheduleFlex }} onPress={() => router.push(cart.totals.count ? ROUTES.checkout : ROUTES.listing({}))}>{RAIN.schedule}</Button>
        <Button style={{ flex: SPEC.continueFlex }} onPress={() => (canGoBack ? router.back() : router.replace(ROUTES.home))}>{RAIN.keepShopping}</Button>
      </View>
    </View>
  );
}
