import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, ICON_NAMES } from '../components/Icon';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { LottieAnimation } from '../components/LottieAnimation';
import { ProduceArt } from '../components/ProduceArt';
import { Text } from '../components/Text';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import { configureApi } from '../api/client';
import { ROUTES } from '../navigation/routes';
import { useUserStore } from '../state';
import { SERVICE_MODES } from '../dev/devMenu';
import { formatINR } from '../models/product';
import { useCart, useUI } from '../state';
import type { ArtName, Tint } from '../models/types';
import { ThemeOverride, useTheme, type ColorName, type ThemeMode, type ThemeName, type TypeName } from '../theme';
import { colorTokens } from '../theme/tokens.generated';
import { ANIMATION_NAMES, META, type AnimationName } from '../theme/animations';

/** TEMPORARY. Shows every token, icon and illustration in both themes. Delete with its route and Home link. */

const TYPE_SAMPLES: Record<TypeName, string> = {
  display: 'Freshness delivered',
  titleLg: 'Good Morning!',
  title: 'Popular this week',
  subtitle: 'Farm Fresh Tomato',
  body: 'Hand-picked this morning from Nashik farms.',
  bodySm: 'Delivered by 7:30 PM today',
  label: 'Add to cart',
  caption: '₹40 / kg · 4.6 ★',
  overline: 'Organic',
  price: '₹1,240',
  priceLg: '₹240',
};

const COLOR_NAMES = Object.keys(colorTokens.light) as ColorName[];

const ART: { art: ArtName; tint: Tint }[] = [
  ...PRODUCTS.map((p) => ({ art: p.art, tint: p.tint ?? 'neutral' })),
  ...CATEGORIES.filter((c) => !PRODUCTS.some((p) => p.art === c.art)).map((c) => ({ art: c.art, tint: c.tint })),
];

const MODES: { id: ThemeMode; label: string }[] = [
  { id: 'system', label: 'System' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' },
];

function ServiceControl() {
  const { colors, space, radius, size } = useTheme();
  const { service, setService } = useUI();
  const { totals, add, clear } = useCart();
  const line = (label: string, value: string, bold?: boolean) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant={bold ? 'label' : 'bodySm'} color={bold ? 'ink' : 'inkMuted'}>{label}</Text>
      <Text variant={bold ? 'price' : 'bodySm'} color={bold ? 'brand' : 'ink'}>{value}</Text>
    </View>
  );
  return (
    <View style={{ padding: space.s2, gap: space.s1_5, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Text variant="overline" color="inkMuted" upper>Service mode (also in the dev menu)</Text>
      <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceSunken, borderRadius: radius.md, padding: space.s0_5 }}>
        {SERVICE_MODES.map((m) => {
          const on = service === m.id;
          return (
            <Pressable
              key={m.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setService(m.id)}
              style={{ flex: 1, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: on ? colors.surface : 'transparent' }}
            >
              <Text variant="label" color={on ? 'brand' : 'inkMuted'}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: space.s1 }}>
        {[{ label: 'Cart: add tomato', run: () => add('tomato') }, { label: 'Cart: clear', run: clear }].map((b) => (
          <Pressable
            key={b.label} accessibilityRole="button" onPress={b.run}
            style={{ flex: 1, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
          >
            <Text variant="label" color="brand">{b.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ gap: space.s0_5 }}>
        {line('Subtotal', formatINR(totals.subtotal))}
        {line('Delivery', formatINR(totals.deliveryFee))}
        {line('Platform fee', formatINR(totals.handling))}
        {line('Rain fee', formatINR(totals.rainFee))}
        {line('Total', formatINR(totals.total), true)}
      </View>
    </View>
  );
}

const API_MODES = {
  ok: { label: 'OK', cfg: { delay: 0, failRate: 0, empty: false } },
  slow: { label: 'Slow', cfg: { delay: 3000, failRate: 0, empty: false } },
  fail: { label: 'Fail', cfg: { delay: 0, failRate: 1, empty: false } },
  empty: { label: 'Empty', cfg: { delay: 0, failRate: 0, empty: true } },
} as const;

function SplashControl() {
  const { colors, space, radius, size } = useTheme();
  const router = useRouter();
  const [mode, setMode] = React.useState<keyof typeof API_MODES>('ok');
  const pick = (m: keyof typeof API_MODES) => { setMode(m); configureApi(API_MODES[m].cfg); };
  const chip = (label: string, on: boolean, run: () => void) => (
    <Pressable
      key={label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={run}
      style={{ flex: 1, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: on ? colors.surface : 'transparent' }}
    >
      <Text variant="label" color={on ? 'brand' : 'inkMuted'}>{label}</Text>
    </Pressable>
  );
  const track = { flexDirection: 'row' as const, backgroundColor: colors.surfaceSunken, borderRadius: radius.md, padding: space.s0_5 };
  return (
    <View style={{ padding: space.s2, gap: space.s1_5, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Text variant="overline" color="inkMuted" upper>Splash test</Text>
      <View style={track}>{(Object.keys(API_MODES) as (keyof typeof API_MODES)[]).map((m) => chip(API_MODES[m].label, mode === m, () => pick(m)))}</View>
      <View style={track}>
        {chip('First launch', false, () => useUserStore.setState({ onboarded: false, loggedIn: false }))}
        {chip('Signed out', false, () => useUserStore.setState({ onboarded: true, loggedIn: false }))}
        {chip('Signed in', false, () => useUserStore.setState({ onboarded: true, loggedIn: true }))}
      </View>
      <Pressable
        accessibilityRole="button" onPress={() => router.replace(ROUTES.splash)}
        style={{ minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
      >
        <Text variant="label" color="brand">Replay splash</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button" onPress={() => router.push(ROUTES.onboarding)}
        style={{ minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
      >
        <Text variant="label" color="brand">Open onboarding</Text>
      </Pressable>
    </View>
  );
}

/** One animation on a surface-sunken well with a Replay button (changing `playKey` plays it again). */
function AnimationTile({ name }: { name: AnimationName }) {
  const { colors, space, radius } = useTheme();
  const [key, setKey] = useState(0);
  return (
    <View style={{ width: '47%', alignItems: 'center', gap: space.s0_5, padding: space.s1_5, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ width: 128, height: 128, borderRadius: radius.md, backgroundColor: colors.surfaceSunken, alignItems: 'center', justifyContent: 'center' }}>
        <LottieAnimation name={name} size={112} playKey={key} />
      </View>
      <Text variant="label">{name}</Text>
      <Text variant="caption" color="inkMuted">{META[name].loop ? 'Loops' : 'Plays once'}</Text>
      <Button variant="ghost" size="sm" icon="refresh" onPress={() => setKey((k) => k + 1)}>Replay</Button>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.s1, marginTop: space.s3 }}>
      <Text variant="overline" color="inkMuted" upper>{title}</Text>
      {children}
    </View>
  );
}

function Swatches() {
  const { colors, space, radius, size } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s1 }}>
      {COLOR_NAMES.map((name) => (
        <View key={name} style={{ width: '48%', flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
          <View
            style={{
              width: size.touchMin - space.s1, height: size.touchMin - space.s1, borderRadius: radius.sm,
              backgroundColor: colors[name], borderWidth: 1, borderColor: colors.borderStrong,
            }}
          />
          <View style={{ flex: 1 }}>
            <Text variant="caption" numberOfLines={1}>{name}</Text>
            <Text variant="caption" color="inkMuted" numberOfLines={1}>{colors[name]}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function Panel({ name }: { name: ThemeName }) {
  const { colors, space, radius, shadow, size, duration, type } = useTheme();
  return (
    <View style={{ backgroundColor: colors.bg, padding: space.s2, borderTopWidth: 1, borderTopColor: colors.border }}>
      <Text variant="titleLg">{name === 'light' ? 'Light theme' : 'Dark theme'}</Text>

      <Section title="Colour">
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.s1_5 }}>
          <Swatches />
        </View>
      </Section>

      <Section title="Type">
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.s2, gap: space.s1_5 }}>
          {(Object.keys(type) as TypeName[]).map((v) => (
            <View key={v}>
              <Text variant="caption" color="inkMuted">{`${v} · ${type[v].fontSize}/${type[v].lineHeight}`}</Text>
              <Text variant={v} color={v === 'price' || v === 'priceLg' ? 'brand' : 'ink'} upper={v === 'overline'}>{TYPE_SAMPLES[v]}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Spacing · radius · shadow · size · motion">
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.s2, gap: space.s1_5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.s1 }}>
            {Object.entries(space).map(([k, v]) => (
              <View key={k} style={{ alignItems: 'center', gap: space.s0_5 }}>
                <View style={{ width: v, height: v, backgroundColor: colors.brand }} />
                <Text variant="caption" color="inkMuted">{v}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: space.s1 }}>
            {Object.entries(radius).map(([k, v]) => (
              <View key={k} style={{ alignItems: 'center', gap: space.s0_5 }}>
                <View style={{ width: size.touchMin, height: size.touchMin, borderRadius: v, backgroundColor: colors.brandSubtle, borderWidth: 1, borderColor: colors.brand }} />
                <Text variant="caption" color="inkMuted">{k}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: space.s2 }}>
            {(['sm', 'md', 'lg'] as const).map((k) => (
              <View key={k} style={[{ flex: 1, height: size.controlH + space.s1, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }, shadow[k]]}>
                <Text variant="caption">{`shadow-${k}`}</Text>
              </View>
            ))}
          </View>
          <Text variant="bodySm" color="inkMuted">
            {`touch ${size.touchMin} · control ${size.controlH}/${size.controlHSm} · nav ${size.navH} · appbar ${size.appbarH} · motion ${duration.fast}/${duration.base}/${duration.slow} ms`}
          </Text>
        </View>
      </Section>

      <Section title="Icons">
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.s1_5, flexDirection: 'row', flexWrap: 'wrap' }}>
          {ICON_NAMES.map((n) => (
            <View key={n} style={{ width: '25%', alignItems: 'center', paddingVertical: space.s1, gap: space.s0_5 }}>
              <Icon name={n} size={size.touchMin - space.s2} color={n === 'heart-fill' ? 'error' : n === 'star-fill' ? 'accent' : 'ink'} />
              <Text variant="caption" color="inkMuted" numberOfLines={1}>{n}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Produce art">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s1_5 }}>
          {ART.map((a) => (
            <View key={a.art} style={{ width: '30%', alignItems: 'center', gap: space.s0_5 }}>
              <ProduceArt art={a.art} tint={a.tint} style={{ width: '100%', aspectRatio: 1 }} />
              <Text variant="caption" color="inkMuted">{a.art}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Lottie animations">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s1_5, justifyContent: 'space-between' }}>
          {ANIMATION_NAMES.map((n) => <AnimationTile key={n} name={n} />)}
        </View>
      </Section>

      <Section title="Logo">
        <View style={{ gap: space.s2 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.s2 }}>
            <Logo size={space.s6} tagline="Fresh from farm to door" />
          </View>
          <View style={{ backgroundColor: colors.brand, borderRadius: radius.lg, padding: space.s2 }}>
            <Logo size={space.s4} inverse />
          </View>
        </View>
      </Section>
    </View>
  );
}

export default function DesignCheckScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, size, mode, setMode } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + space.s1, paddingHorizontal: space.s2, paddingBottom: space.s1_5, gap: space.s1_5, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={{ width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center', marginLeft: -space.s1 }}>
            <Icon name="chev-left" size={22} />
          </Pressable>
          <Text variant="title">Design Check</Text>
        </View>
        <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceSunken, borderRadius: radius.md, padding: space.s0_5 }}>
          {MODES.map((m) => {
            const on = mode === m.id;
            return (
              <Pressable
                key={m.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setMode(m.id)}
                style={{ flex: 1, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: on ? colors.surface : 'transparent' }}
              >
                <Text variant="label" color={on ? 'brand' : 'inkMuted'}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.s4 }}>
        <ServiceControl />
        <SplashControl />
        <ThemeOverride name="light"><Panel name="light" /></ThemeOverride>
        <ThemeOverride name="dark"><Panel name="dark" /></ThemeOverride>
      </ScrollView>
    </View>
  );
}
