import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { ProduceArt } from '../components/ProduceArt';
import { Rating } from '../components/Rating';
import { RatingFace } from '../components/RatingFace';
import { Text } from '../components/Text';
import { TextField } from '../components/TextField';
import { ApiError, api } from '../api/client';
import { RATE } from '../data/rate';
import { ROUTES } from '../navigation/routes';
import { getProduct, useOrders, useToast, useUIStore, useUser } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** Star and face sizes (Swiggy-style rate screen); item thumbnail edge. */
const SPEC = { orderStar: 40, riderStar: 32, itemStar: 28, face: 40, smallFace: 28, thumb: 40 } as const;

/** A card whose header row opens and closes its body (chevron, 44px+ header, announced as expanded/collapsed). */
function Collapsible({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  const { colors, space, radius, size } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle}
        style={{ minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', gap: space.s1, paddingHorizontal: space.s2, paddingVertical: space.s1_5 }}
      >
        <Text variant="subtitle" style={{ flex: 1 }}>{title}</Text>
        <Icon name={open ? 'chev-up' : 'chev-down'} size={20} color="inkMuted" />
      </Pressable>
      {open ? <View style={{ paddingHorizontal: space.s2, paddingBottom: space.s2, gap: space.s1_5 }}>{children}</View> : null}
    </View>
  );
}

/** Stars with the face and word for the chosen value under them; read-only (and labelled as final) once given. */
function StarsWithFace({ value, onChange, locked, star, face, label }: { value: number; onChange: (n: number) => void; locked: boolean; star: number; face: number; label: string }) {
  const { space } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.s1 }}>
      {locked ? <Rating value={value} stars size={star} /> : <Rating value={value} size={star} label={label} onChange={onChange} />}
      {value > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }} accessibilityLiveRegion="polite">
          <RatingFace value={value} size={face} />
          <Text variant="label">{RATE.words[value - 1]}</Text>
        </View>
      ) : null}
      {locked ? <Text variant="caption" color="inkMuted">{RATE.rated}</Text> : null}
    </View>
  );
}

/**
 * Rate a delivered order. Full: order stars (with a face), stars per item (the product review), a detailed review and the delivery
 * partner (both collapsed). `focus=delivery`: only the delivery partner, open. Stars already given are shown read-only.
 */
export default function RateOrderScreen() {
  const { id, focus } = useLocalSearchParams<{ id?: string; focus?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius } = useTheme();
  const orders = useOrders();
  const toast = useToast();
  const o = id ? orders.get(id) : undefined;
  const deliveryOnly = focus === 'delivery';

  const given = o?.rating;
  const [stars, setStars] = useState(given?.order ?? 0);
  const [riderStars, setRiderStars] = useState(given?.rider ?? 0);
  const user = useUser();
  // Item stars are the person's product reviews: one per product, changeable, so they start from what they gave before.
  const [prevItems, setPrevItems] = useState<Record<string, number>>({});
  const [itemStars, setItemStars] = useState<Record<string, number>>({});
  const productIds = o?.items.map((i) => i.id).join(',') ?? '';
  useEffect(() => {
    let on = true;
    api.reviews.mine(productIds ? productIds.split(',') : []).then((m) => { if (on) { setPrevItems(m); setItemStars((s) => ({ ...m, ...s })); } }, () => undefined);
    return () => { on = false; };
  }, [productIds]);
  const [comment, setComment] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [riderOpen, setRiderOpen] = useState(deliveryOnly);
  const [busy, setBusy] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.navigate(ROUTES.orders));
  const title = deliveryOnly ? RATE.titleDelivery : RATE.title;

  if (!o || o.status !== 4) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <AppBar title={title} onBack={back} surface />
        <EmptyState
          art="basket" icon="star" title={RATE.empty.title} message={o ? RATE.notDelivered : RATE.empty.message}
          action={RATE.empty.action} onAction={() => router.replace(ROUTES.orders)}
        />
      </View>
    );
  }

  const orderLocked = !!given?.order;
  const riderLocked = !!given?.rider;
  const changedItems = Object.entries(itemStars).filter(([pid, n]) => n > 0 && prevItems[pid] !== n);
  const newRider = !riderLocked && riderStars > 0;
  const hasNew = deliveryOnly
    ? newRider
    : (!orderLocked && stars > 0) || newRider || !!comment.trim() || changedItems.length > 0;
  const canSubmit = hasNew && (deliveryOnly || stars > 0);
  const lines = o.items.flatMap((i) => {
    const p = getProduct(i.id);
    const name = i.name ?? p?.name;
    return name ? [{ id: i.id, name, qty: i.qty, product: p }] : [];
  });


  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    try {
      await api.orders.rate(o.uuid, deliveryOnly
        ? { rider: riderStars }
        : { order: orderLocked ? undefined : stars, rider: newRider ? riderStars : undefined, comment: comment.trim() || undefined },
      !!given);
      if (!deliveryOnly) await Promise.all(changedItems.map(([pid, n]) => api.reviews.submit(pid, n, user.profile.name)));
      // New stars change products' averages: refetch the shelves so cards show them.
      if (changedItems.length) useUIStore.getState().bumpCatalog();
      // A rating doesn't change the orders row, so Realtime won't refresh the list: reload it for the stars.
      api.orders.list().then((l) => orders.setList(l), () => undefined);
      toast.show({ type: 'success', message: RATE.thanks });
      back();
    } catch (e) {
      toast.show({ type: 'error', message: RATE.failed, detail: e instanceof ApiError || e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const riderSection = o.rider ? (
    <Collapsible title={RATE.rider(o.rider.name)} open={riderOpen} onToggle={() => setRiderOpen((v) => !v)}>
      <Text variant="bodySm" color="inkMuted" style={{ textAlign: 'center' }}>{RATE.riderQuestion(o.rider.name)}</Text>
      <StarsWithFace value={riderStars} onChange={setRiderStars} locked={riderLocked} star={SPEC.riderStar} face={SPEC.smallFace} label={RATE.riderQuestion(o.rider.name)} />
    </Collapsible>
  ) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior="padding" enabled={Platform.OS === 'ios'}>
      <AppBar title={title} onBack={back} surface />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right, paddingTop: space.s2, paddingBottom: space.s3, gap: space.s1_5 }}>
        {deliveryOnly ? riderSection : (
          <>
            <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s2, gap: space.s2 }}>
              <Text variant="subtitle" accessibilityRole="header">{RATE.itemsHeading}</Text>
              <View style={{ gap: space.s0_5 }}>
                <Text variant="bodySm" color="inkMuted" style={{ textAlign: 'center' }}>{RATE.orderQuestion}</Text>
                <StarsWithFace value={stars} onChange={setStars} locked={orderLocked} star={SPEC.orderStar} face={SPEC.face} label={RATE.orderQuestion} />
              </View>
              <View style={{ height: 1, backgroundColor: colors.border }} />
              {lines.map((l) => (
                <View key={l.id} style={{ gap: space.s1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 }}>
                    {l.product ? <ProduceArt art={l.product.art} tint={l.product.tint} image={l.product.images?.[0]} size={SPEC.thumb} style={{ borderRadius: radius.sm }} /> : null}
                    <Text variant="bodySm" style={{ flex: 1, fontFamily: FONT_FAMILY['600'] }} numberOfLines={1}>{RATE.line(l.name, l.qty)}</Text>
                  </View>
                  <StarsWithFace
                    value={itemStars[l.id] ?? 0} onChange={(n) => setItemStars((st) => ({ ...st, [l.id]: n }))} locked={false}
                    star={SPEC.itemStar} face={SPEC.smallFace} label={RATE.rateItem(l.name)}
                  />
                </View>
              ))}
            </View>

            {given?.commented ? null : (
              <Collapsible title={RATE.review} open={reviewOpen} onToggle={() => setReviewOpen((v) => !v)}>
                <TextField
                  label={RATE.reviewLabel} value={comment} onChangeText={(v) => { if (!busy) setComment(v); }} maxLength={RATE.reviewMax}
                  multiline autoCapitalize="sentences" help={`${comment.length}/${RATE.reviewMax}`}
                />
              </Collapsible>
            )}
            {riderSection}
          </>
        )}
      </ScrollView>

      <View style={{ paddingLeft: space.s2 + insets.left, paddingRight: space.s2 + insets.right, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5), backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Button block loading={busy} disabled={!canSubmit} onPress={submit}>{RATE.submit}</Button>
      </View>
    </KeyboardAvoidingView>
  );
}
