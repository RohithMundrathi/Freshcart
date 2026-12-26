import React, { useEffect, useRef, useState } from 'react';
import { Linking, Modal, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { BillRow } from '../components/BillRow';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { LiveMap } from '../components/LiveMap';
import { LiveRouteMap } from '../components/LiveRouteMap';
import { LottieAnimation, type AnimationName } from '../components/LottieAnimation';
import { OrderTimeline } from '../components/OrderTimeline';
import { ProduceArt } from '../components/ProduceArt';
import { ServiceBanner } from '../components/ServiceBanner';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { ApiError, api } from '../api/client';
import { refreshOrders } from '../hooks/useOrdersSync';
import { usePullRefresh } from '../hooks/usePullRefresh';

import { supabase } from '../api/supabase';
import { AGENT, ORDER_STEPS } from '../data/catalog';
import { TRACKING } from '../data/tracking';
import { useDestination } from '../hooks/useDestination';
import { useRiderLocation } from '../hooks/useRiderLocation';
import { distanceMeters, etaMinutes } from '../models/geo';
import { formatINR } from '../models/product';
import { ROUTES } from '../navigation/routes';
import { getProduct, useHydrated, useOrders, useToast, useUI, useUser, useUserStore } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** From the web reference: the ETA card pulls up over the map, item thumbnail edge, agent avatar; the wait before a deep-linked order counts as missing (same as the summary). */
const SPEC = { cardOverlap: 36, itemArt: 40, agentAvatar: 48, well: 72, wellLoader: 48, wellAnimation: 64, missingMs: 4000 } as const;

/** The animation for each status (placed, confirmed, packed, out for delivery, delivered). Cancelled has none. */
const STATUS_ANIMATION: AnimationName[] = ['loader-leaf', 'order-packing', 'order-packing', 'delivery-scooter', 'delivered'];

/** A brand-subtle well with the status animation. Key it by status so every change starts the new animation from the beginning. */
function StatusWell({ status }: { status: number }) {
  const { colors, radius } = useTheme();
  const name = status >= 0 ? STATUS_ANIMATION[status] : undefined;
  if (!name) return null;
  return (
    <View style={{ width: SPEC.well, height: SPEC.well, borderRadius: radius.lg, backgroundColor: colors.brandSubtle, alignItems: 'center', justifyContent: 'center' }}>
      <LottieAnimation name={name} size={name === 'loader-leaf' ? SPEC.wellLoader : SPEC.wellAnimation} />
    </View>
  );
}

/** Order tracking: map placeholder, ETA card with a timeline that advances by itself, agent card (call, chat), items, address and Cancel with confirmation. */
export default function OrderTrackingScreen() {
  const { id } = useLocalSearchParams<{ id?: string; fresh?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius, shadow } = useTheme();
  const orders = useOrders();
  const refreshControl = usePullRefresh(refreshOrders);
  const user = useUser();
  const toast = useToast();
  const ui = useUI();
  const ready = useHydrated([useUserStore]);
  const [cancel, setCancel] = useState(false);
  const [fullMap, setFullMap] = useState(false);

  // An explicit id never falls back to another order (a list still loading or reloading must not open, or redirect to, a different one).
  const o = id ? orders.get(id) : (orders.list.find((x) => x.status >= 0 && x.status < 4) ?? orders.list[0]);
  const status = o?.status ?? 0;
  const oid = o?.id;
  const prev = useRef(status);
  // The status this order had when it first showed up here: a list that loads late is not a status change.
  const opened = useRef<{ id: string; status: number } | null>(null);
  if (o && opened.current?.id !== o.id) { opened.current = { id: o.id, status: o.status }; prev.current = o.status; }
  // A deep link can arrive before the orders list loads: wait a moment before calling the order missing (as the summary does).
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), SPEC.missingMs); return () => clearTimeout(t); }, []);
  const addr = o ? (o.address ?? user.addresses.find((a) => a.id === o.addressId) ?? user.address) : undefined;
  // Real map for every active step (store and home pins); the rider pin and live updates only once out for delivery.
  const mapLive = !!supabase && status >= 0 && status < 4;
  const live = !!supabase && status === 3;
  const rider = useRiderLocation(o?.uuid, live);
  // The pin saved with the address is the door itself; only addresses without one are geocoded on the phone.
  const pinned = addr?.lat != null && addr?.lng != null ? { lat: addr.lat, lng: addr.lng } : null;
  const geocoded = useDestination(mapLive && !pinned ? o?.uuid : undefined, addr ? [`${addr.line1}, ${addr.line2}, ${addr.city}`, `${addr.line2}, ${addr.city}`].map((s) => s.replace(/(, )+/g, ', ').replace(/^, |, $/g, '')) : undefined);
  const dest = pinned ?? geocoded;
  const away = rider.position && dest ? etaMinutes(distanceMeters(rider.position, dest)) : null;

  // Demo (mock mode only): step the order forward every few seconds until it is delivered. With Supabase the status comes from the server.
  useEffect(() => {
    if (supabase || !oid || status < 0 || status >= 4) return;
    const t = setTimeout(() => orders.advance(oid), TRACKING.advanceMs);
    return () => clearTimeout(t);
  }, [oid, status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tracking is for orders on their way. A cancelled order (opened, or cancelled while watching) and an order that was
  // already delivered when opened go to the order summary instead of a map and a step list.
  // Once per opened order.
  const redirected = useRef<string | null>(null);
  useEffect(() => {
    if (!oid || redirected.current === oid) return;
    if (status < 0 || (status === 4 && opened.current?.status === 4)) { redirected.current = oid; router.replace(ROUTES.orderSummary(oid)); }
  }, [oid, status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (oid && status !== prev.current && status > 0) toast.show({ type: status === 4 ? 'success' : 'info', ...TRACKING.step(ORDER_STEPS[status], oid) });
    // Delivered while the person is watching: ask for a rating straight away, like the delivery apps do.
    if (status === 4 && prev.current >= 0 && prev.current < 4 && !o?.rated && oid) router.push(ROUTES.rateOrder(oid));
    prev.current = status;
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = () => (router.canGoBack() ? router.back() : router.navigate(ROUTES.orders));
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };
  const bar = <AppBar title={TRACKING.title} onBack={back} surface actions={<IconButton icon="help" label="Help" onPress={() => router.push(ROUTES.support)} />} />;

  if (!ready || (!o && !!supabase && !waited)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel="Loading order" accessibilityLiveRegion="polite">
        {bar}
        <Skeleton height={230} style={{ borderRadius: 0 }} />
        <View style={{ ...side, paddingTop: space.s2, gap: space.s1_5 }}>
          {Array.from({ length: TRACKING.skeletons }, (_, i) => <Skeleton key={i} variant="row" />)}
        </View>
      </View>
    );
  }

  if (!o) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        {bar}
        <EmptyState art="basket" icon="receipt" title={TRACKING.empty.title} message={TRACKING.empty.message} action={TRACKING.empty.action} onAction={() => router.replace(ROUTES.orders)} />
      </View>
    );
  }

  const cancelled = status < 0;
  const delivered = status === 4;
  const active = status >= 0 && status < 4;
  const agent = o.rider ?? (supabase ? undefined : AGENT);
  const etas = [...(ui.raining ? TRACKING.eta.rain : TRACKING.eta.normal), TRACKING.eta.delivered];
  // Server orders carry real step times; the sample times are for mock orders only.
  const times = (o.times ?? TRACKING.times).map((tm, i) => (i <= status ? tm : ''));
  // An instant order shows its promised time; a pre-order arrives in its slot, not in minutes, until it is out for delivery.
  const arrival = o.promisedBy ? TRACKING.instantBy(o.promisedBy) : o.preorder && status < 3 ? o.slot : etas[Math.max(0, status)];
  // What was charged for each line (server orders), not today's catalogue price.
  const items = o.items.flatMap((i) => { const product = getProduct(i.id); return product ? [{ qty: i.qty, product: i.price === undefined ? product : { ...product, price: i.price } }] : []; });

  // Google's universal maps link: opens the Google Maps app when installed, the website otherwise.
  const openInGoogleMaps = async (at: { lat: number; lng: number }) => {
    try { await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${at.lat},${at.lng}`); }
    catch { toast.show({ type: 'error', message: TRACKING.googleMapsFailed }); }
  };

  const call = async () => {
    if (!agent) return;
    try { await Linking.openURL(`tel:${agent.phone.replace(/\s/g, '')}`); } catch { toast.show({ type: 'error', message: TRACKING.callFailed, detail: agent.phone }); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {bar}
      <ScrollView refreshControl={refreshControl} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, space.s1_5) + space.s3 }}>
        {mapLive
          ? <LiveRouteMap position={live ? rider.position : null} destination={dest} origin={ui.store} waiting={live ? undefined : TRACKING.live.atStore}
              stale={rider.stale} now={rider.now} progress={Math.max(0, Math.min(1, status / 4))} label={TRACKING.mapLabel}
              onPress={() => setFullMap(true)} pressLabel={TRACKING.mapOpen} />
          : <LiveMap progress={Math.max(0, Math.min(1, status / 4))} caption={delivered ? TRACKING.mapDelivered : TRACKING.mapCaption} label={TRACKING.mapLabel} />}
        <View style={{ ...side, paddingTop: space.s2, marginTop: -SPEC.cardOverlap, gap: space.s1_5 }}>
          <View style={[{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s2 }, shadow.md]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s1 }}>
              <StatusWell key={status} status={status} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="caption" color="inkMuted">{delivered ? TRACKING.labels.delivered : cancelled ? TRACKING.labels.status : TRACKING.labels.arrival}</Text>
                <Text variant="titleLg" color={cancelled ? 'errorInk' : 'ink'} accessibilityLiveRegion="polite">
                  {cancelled ? TRACKING.labels.cancelled : delivered ? (o.deliveredAt || TRACKING.deliveredAtFallback) : arrival}
                </Text>
                {live && away != null && !rider.stale ? <Text variant="caption" color="brandInk">{TRACKING.live.away(away)}</Text> : null}
              </View>
              <Badge tone={delivered ? 'organic' : cancelled ? 'discount' : 'deal'}>{cancelled ? TRACKING.labels.cancelled : ORDER_STEPS[status]}</Badge>
            </View>
            {ui.raining && active ? <View style={{ marginTop: space.s1_5 }}><ServiceBanner mode="rain" variant="note" message={TRACKING.rainNote} /></View> : null}
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.s1_5 + space.s0_5 / 2 }} />
            <OrderTimeline steps={ORDER_STEPS} current={status} times={times} cancelled={cancelled} />
          </View>

          {delivered && !o.rated ? (
            <Card title={TRACKING.rate.cta}>
              <View style={{ gap: space.s1_5 }}>
                <Text variant="bodySm" color="inkMuted">{TRACKING.rate.ctaBody}</Text>
                <Button icon="star" onPress={() => router.push(ROUTES.rateOrder(o.id))}>{TRACKING.rate.cta}</Button>
              </View>
            </Card>
          ) : null}

          {status === 3 && agent ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, padding: space.s2, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
              <Avatar name={agent.name} size={SPEC.agentAvatar} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="subtitle" numberOfLines={1}>{agent.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 }}>
                  <Icon name="star-fill" size={12} color="accent" />
                  <Text variant="caption" color="inkMuted" numberOfLines={1} style={{ flexShrink: 1 }}>{`${agent.rating} · ${agent.vehicle}`}</Text>
                </View>
              </View>
              <IconButton icon="chat" label={TRACKING.agent.message} variant="outlined" round onPress={() => router.push(ROUTES.support)} />
              <IconButton icon="phone" label={TRACKING.agent.call(agent.name)} variant="outlined" round color="brand" onPress={call} />
            </View>
          ) : null}

          <Card title={TRACKING.items(items.length)} action={`#${o.id}`}>
            {items.map(({ product: p, qty }) => (
              <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 - space.s0_5 / 2, paddingVertical: space.s0_5 + space.s0_5 / 2 }}>
                <ProduceArt art={p.art} tint={p.tint} image={p.images?.[0]} size={SPEC.itemArt} style={{ borderRadius: radius.sm + space.s0_5 / 4 }} />
                <Text variant="bodySm" style={{ flex: 1 }}>{p.name}<Text variant="bodySm" color="inkMuted">{` × ${qty}`}</Text></Text>
                <Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{formatINR(p.price * qty)}</Text>
              </View>
            ))}
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.s1 }} />
            {o.wallet && o.wallet < o.total ? <BillRow label={TRACKING.wallet} value={`− ${formatINR(o.wallet)}`} tone="brand" /> : null}
            <BillRow
              label={o.paid === false ? TRACKING.toPay(o.payment) : TRACKING.paidVia(o.payment)}
              value={formatINR(o.wallet && o.wallet < o.total ? o.total - o.wallet : o.total)} strong
            />
          </Card>

          <Card title={TRACKING.deliveringTo}>
            {addr ? (
              <View style={{ flexDirection: 'row', gap: space.s1_5 - space.s0_5 / 2 }}>
                <Icon name="pin" size={18} color="brand" />
                <Text variant="bodySm" style={{ flex: 1 }}>
                  <Text variant="bodySm" style={{ fontFamily: FONT_FAMILY['700'] }}>{addr.tag}</Text>{` · ${addr.line1}, ${addr.line2}, ${addr.city}`}
                </Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: space.s1_5 - space.s0_5 / 2, marginTop: space.s1 }}>
              <Icon name="clock" size={18} color="inkMuted" />
              <Text variant="bodySm" color="inkMuted" style={{ flex: 1 }}>{o.slot}</Text>
            </View>
          </Card>

          {status >= 0 && status < 2 ? <Button variant="danger" block onPress={() => setCancel(true)}>{TRACKING.cancel}</Button> : null}
        </View>
      </ScrollView>

      {/* Full-screen map: pan and zoom, and hand the address to Google Maps for directions. Android Back closes it. */}
      {mapLive ? (
        <Modal visible={fullMap} animationType="slide" onRequestClose={() => setFullMap(false)} statusBarTranslucent>
          <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <AppBar title={TRACKING.mapTitle} surface actions={<IconButton icon="x" label={TRACKING.mapClose} onPress={() => setFullMap(false)} />} />
            <LiveRouteMap fill position={live ? rider.position : null} destination={dest} origin={ui.store} waiting={live ? undefined : TRACKING.live.atStore}
              stale={rider.stale} now={rider.now} progress={Math.max(0, Math.min(1, status / 4))} label={TRACKING.mapLabel} />
            {dest ? (
              <View style={{ ...side, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5), backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Button block variant="secondary" icon="pin" onPress={() => openInGoogleMaps(dest)}>{TRACKING.openInGoogleMaps}</Button>
              </View>
            ) : null}
          </View>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={cancel} tone="danger" icon="x" title={TRACKING.confirm.title} message={TRACKING.confirm.message}
        confirmLabel={TRACKING.confirm.confirm} cancelLabel={TRACKING.confirm.cancel} onCancel={() => setCancel(false)}
        onConfirm={async () => {
          setCancel(false);
          if (supabase && o.uuid) {
            try {
              await api.orders.cancel(o.uuid, 'Cancelled by you');
              // Realtime brings the new status; this just makes it immediate.
              api.orders.list().then((l) => orders.setList(l), () => undefined);
            } catch (e) {
              toast.show({ type: 'error', message: TRACKING.cancelFailed, detail: e instanceof ApiError ? e.message : undefined });
              return;
            }
          } else orders.cancel(o.id);
          toast.show({ type: 'warning', ...TRACKING.cancelled });
        }}
      />
    </View>
  );
}
