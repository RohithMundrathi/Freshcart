import React, { useState } from 'react';
import { Pressable, ScrollView, Share, View, type RefreshControlProps } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { DiscountBadge } from '../components/DiscountBadge';
import { EmptyState } from '../components/EmptyState';
import { Icon, type IconName } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { ImageCarousel } from '../components/ImageCarousel';
import { OrganicBadge } from '../components/OrganicBadge';
import { PriceTag } from '../components/PriceTag';
import { QuantityStepper } from '../components/QuantityStepper';
import { Rating } from '../components/Rating';
import { SectionHeader } from '../components/SectionHeader';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { DETAILS } from '../data/details';
import { useDeliveryEta } from '../hooks/useDeliveryEta';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useProduct } from '../hooks/useProduct';
import { discountPct, formatINR, MAX_LINE_QTY, stockState, stockText, unitLabel } from '../models/product';
import type { Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { api } from '../api/client';
import { useCart, useToast, useUser, useWishlist } from '../state';
import { FONT_FAMILY, useTheme, type ColorName } from '../theme';
import { ProductTile } from './parts/ProductTile';

/** Geometry from the web reference: related card width, rating figure size, histogram bar, info icon tile. */
const SPEC = { relatedCardWidth: 156, scoreFont: 36, barHeight: 6, barLabel: 8, barPct: 28, tile: 40 } as const;

const STOCK_COLOR: Record<'in' | 'low' | 'out', ColorName> = { in: 'brandStrong', low: 'accentInk', out: 'errorInk' };

/** Product details: hero carousel, price and savings, stock, origin, quality promise, rating summary with tap-to-rate, related shelf and a sticky buy footer. */
export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, product, related, histogram, reload, refresh } = useProduct(id ?? '');
  const refreshControl = usePullRefresh(refresh);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();

  const back = () => (router.canGoBack() ? router.back() : router.replace(ROUTES.home));

  if (status === 'loading') return <Loading onBack={back} />;
  if (status !== 'ready' || !product) {
    const missing = status === 'missing';
    const copy = missing ? DETAILS.notFound : DETAILS.error;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + space.s1 }}>
        <View style={{ paddingHorizontal: space.s2 }}><IconButton icon="chev-left" label="Back" onPress={back} /></View>
        <EmptyState
          art="basket" icon={missing ? 'search' : 'alert'} title={copy.title} message={copy.message} action={copy.action}
          onAction={missing ? () => router.replace(ROUTES.listing({})) : reload}
        />
      </View>
    );
  }
  return <Details key={product.id} p={product} related={related} histogram={histogram} onBack={back} refreshControl={refreshControl} />;
}

function Loading({ onBack }: { onBack: () => void }) {
  const { colors, space, radius } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel="Loading product" accessibilityLiveRegion="polite">
      <View style={{ paddingTop: insets.top + space.s1, paddingHorizontal: space.s2 }}>
        <View style={{ position: 'absolute', top: insets.top + space.s1, left: space.s2 + space.s1, zIndex: 2 }}>
          <IconButton icon="chev-left" label="Back" variant="outlined" round onPress={onBack} />
        </View>
        <Skeleton aspect={1} style={{ borderRadius: radius.xl }} />
      </View>
      <View style={{ padding: space.s2, gap: space.s1_5 }}>
        <Skeleton width={120} height={24} />
        <Skeleton width="70%" height={32} />
        <Skeleton width={160} height={20} />
        <Skeleton width={180} height={36} />
        <Skeleton variant="line" count={3} />
      </View>
    </View>
  );
}

function InfoCard({ icon, tone, label, value }: { icon: IconName; tone: 'brand' | 'accent'; label: string; value: string }) {
  const { colors, space, radius } = useTheme();
  return (
    <View
      style={{
        flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s1_5 - space.s0_5 / 2, padding: space.s1_5,
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg,
      }}
    >
      <View style={{ width: SPEC.tile, height: SPEC.tile, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: tone === 'brand' ? colors.brandSubtle : colors.accentSubtle }}>
        <Icon name={icon} size={20} color={tone === 'brand' ? 'brandInk' : 'accentInk'} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="caption" color="inkMuted">{label}</Text>
        <Text variant="bodySm" numberOfLines={2} style={{ fontFamily: FONT_FAMILY['600'] }}>{value}</Text>
      </View>
    </View>
  );
}

function Details({ p, related, histogram, onBack, refreshControl }: { p: Product; related: Product[]; histogram: number[]; onBack: () => void; refreshControl: React.ReactElement<RefreshControlProps> }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space, radius } = useTheme();
  const cart = useCart();
  const wish = useWishlist();
  const toast = useToast();
  const eta = useDeliveryEta();
  const user = useUser();

  const inCart = cart.qty(p.id);
  const [qty, setQty] = useState(inCart || 1);
  const [myRating, setMyRating] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const off = discountPct(p);
  const stock = stockState(p);
  const wished = wish.has(p.id);
  const unit = unitLabel(p);
  const slides = p.images?.length
    ? p.images.map((image, i) => ({ art: p.art, tint: p.tint, image, label: i === 0 ? p.name : DETAILS.slideNames.photo(p.name, i + 1) }))
    : [
    { art: p.art, tint: p.tint, label: p.name },
    { art: p.art, tint: 'neutral' as const, label: DETAILS.slideNames.closeUp(p.name) },
    { art: 'basket' as const, tint: p.tint, label: DETAILS.slideNames.crate },
  ];

  const commit = () => { if (inCart) cart.set(p.id, qty); else cart.add(p.id, qty); };
  const addToCart = () => { commit(); if (inCart) toast.show({ type: 'success', message: DETAILS.cartUpdated(qty, p.name) }); };
  const buyNow = () => { commit(); router.push(ROUTES.checkout); };
  const share = async () => {
    try { await Share.share(DETAILS.share(p, eta)); } catch { toast.show({ type: 'error', message: DETAILS.shareFailed }); }
  };

  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };
  const card = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView refreshControl={refreshControl} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + space.s1, paddingBottom: space.s3 }}>
        <View style={side}>
          <View
            style={{ position: 'absolute', top: 0, left: gutter + insets.left + space.s1, right: gutter + insets.right + space.s1, zIndex: 2, flexDirection: 'row', justifyContent: 'space-between' }}
            pointerEvents="box-none"
          >
            <IconButton icon="chev-left" label="Back" variant="outlined" round onPress={onBack} />
            <View style={{ flexDirection: 'row', gap: space.s1 }}>
              <IconButton icon="send" label="Share" variant="outlined" round onPress={share} />
              <IconButton
                icon={wished ? 'heart-fill' : 'heart'} color={wished ? 'error' : 'ink'} variant="outlined" round
                label={wished ? 'Remove from wishlist' : 'Save to wishlist'} onPress={() => wish.toggle(p.id)}
              />
            </View>
          </View>
          <ImageCarousel slides={slides} />
        </View>

        <View style={{ ...side, paddingTop: space.s2 }}>
          <View style={{ flexDirection: 'row', gap: space.s0_5 + space.s0_5 / 2, marginBottom: space.s1_5 - space.s0_5 / 2 }}>
            {p.organic ? <OrganicBadge /> : null}
            {p.fresh ? <OrganicBadge kind="fresh" /> : null}
            {off > 0 ? <DiscountBadge percent={off} /> : null}
          </View>
          <Text variant="titleLg" accessibilityRole="header">{p.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1, marginTop: space.s0_5 + space.s0_5 / 2 }}>
            {p.reviews > 0 ? <Rating value={p.rating} stars size={14} /> : null}
            <Text variant="bodySm" color="inkMuted">{p.reviews > 0 ? DETAILS.ratings(p.reviews) : DETAILS.noRatings}</Text>
          </View>
          <View style={{ marginTop: space.s2 }}>
            <PriceTag price={p.price} mrp={p.mrp} unit={unit} size="lg" />
            {off > 0 ? (
              <Text variant="bodySm" color="brandStrong" style={{ fontFamily: FONT_FAMILY['600'], marginTop: space.s0_5 / 2 }}>
                {`You save ${formatINR(p.mrp - p.price)} per ${unit} · Inclusive of taxes`}
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2, marginTop: space.s1_5 - space.s0_5 / 2 }}>
            <Icon name={stock === 'out' ? 'alert' : 'package'} size={16} color={STOCK_COLOR[stock]} />
            <Text variant="bodySm" color={STOCK_COLOR[stock]} style={{ fontFamily: FONT_FAMILY['600'], flexShrink: 1 }}>
              {stockText(p)}{stock !== 'out' ? ` · ${p.stock} ${unit} available` : ''}
            </Text>
          </View>
        </View>

        <View style={{ ...side, flexDirection: 'row', gap: space.s1_5 - space.s0_5 / 2, paddingVertical: space.s2 }}>
          <InfoCard icon="pin" tone="brand" label={DETAILS.origin} value={p.origin} />
          <InfoCard icon="clock" tone="accent" label={DETAILS.delivery.label} value={DETAILS.delivery.value(eta)} />
        </View>

        <View style={side}>
          <Text variant="subtitle" accessibilityRole="header" style={{ marginTop: space.s0_5, marginBottom: space.s0_5 + space.s0_5 / 2 }}>{DETAILS.aboutTitle}</Text>
          <Text color="inkMuted">{p.description}{expanded ? DETAILS.more : ''}</Text>
          <Pressable
            accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
            style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
          >
            <Text variant="label" color="brand" style={{ fontFamily: FONT_FAMILY['600'] }}>{expanded ? DETAILS.showLess : DETAILS.readMore}</Text>
          </Pressable>
          <View style={{ ...card, paddingHorizontal: space.s1_5 + space.s0_5 / 2, paddingVertical: space.s0_5 + space.s0_5 / 2, marginTop: space.s0_5 }}>
            <Text variant="overline" color="inkMuted" style={{ paddingTop: space.s1, paddingBottom: space.s0_5 }}>{DETAILS.qualityTitle}</Text>
            {p.quality.map((q) => (
              <View key={q} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5 - space.s0_5 / 2, paddingVertical: space.s1 }}>
                <Icon name="shield" size={20} color="brand" />
                <Text variant="label" style={{ flex: 1, fontFamily: FONT_FAMILY['400'] }}>{q}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Reviews */}
        <View style={{ ...side, marginTop: space.s3 }}>
          <Text variant="title" accessibilityRole="header" style={{ marginBottom: space.s1_5 }}>{DETAILS.reviewsTitle}</Text>
          {p.reviews === 0 ? (
            <View style={{ ...card, padding: space.s2, gap: space.s0_5 }}>
              <Text variant="label">{DETAILS.noRatings}</Text>
              <Text variant="bodySm" color="inkMuted">{DETAILS.noRatingsHint}</Text>
            </View>
          ) : (
          <View style={{ ...card, padding: space.s2, flexDirection: 'row', alignItems: 'center', gap: space.s2 }}>
            <View style={{ alignItems: 'center' }}>
              <Text style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.scoreFont, lineHeight: SPEC.scoreFont + space.s0_5, fontVariant: ['tabular-nums'] }}>{p.rating.toFixed(1)}</Text>
              <Rating value={p.rating} stars size={12} />
              <Text variant="caption" color="inkMuted" style={{ marginTop: space.s0_5 }}>{DETAILS.ratings(p.reviews)}</Text>
            </View>
            <View style={{ flex: 1, gap: space.s0_5 }}>
              {histogram.map((pct, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
                  <Text variant="caption" style={{ width: SPEC.barLabel + space.s0_5, fontVariant: ['tabular-nums'] }}>{5 - i}</Text>
                  <View style={{ flex: 1, height: SPEC.barHeight, borderRadius: SPEC.barHeight / 2, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }}>
                    <View style={{ height: '100%', width: `${pct}%`, backgroundColor: colors.brand, borderRadius: SPEC.barHeight / 2 }} />
                  </View>
                  <Text variant="caption" color="inkMuted" style={{ width: SPEC.barPct, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{`${pct}%`}</Text>
                </View>
              ))}
            </View>
          </View>
          )}
          <View style={{ ...card, marginTop: space.s1_5 - space.s0_5 / 2, paddingLeft: space.s2, paddingRight: space.s1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="label" style={{ flexShrink: 1 }}>{myRating ? DETAILS.rated : DETAILS.rateTitle}</Text>
            <Rating
              value={myRating} size={24} label={`Rate ${p.name}`}
              onChange={(n) => {
                const before = myRating;
                setMyRating(n); // optimistic; the server only accepts it once this product was delivered to them
                api.reviews.submit(p.id, n, user.profile.name)
                  .then(() => toast.show({ type: 'success', message: DETAILS.ratedToast }))
                  .catch((e) => { setMyRating(before); toast.show({ type: 'error', message: DETAILS.rateFailed, detail: e instanceof Error ? e.message : undefined }); });
              }}
            />
          </View>
        </View>

        {related.length ? (
          <View style={{ marginTop: space.s3 }}>
            <SectionHeader title={DETAILS.relatedTitle} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter + insets.left, gap: space.s1_5 }}>
              {related.map((x) => <ProductTile key={x.id} product={x} width={SPEC.relatedCardWidth} />)}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>

      {/* Keeps scrolled content from showing under the status bar */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: colors.bg }} />

      {/* Sticky footer */}
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: space.s1, paddingTop: space.s1_5, paddingBottom: Math.max(insets.bottom, space.s1_5),
          paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
        }}
      >
        <QuantityStepper value={qty} onChange={setQty} min={1} max={Math.max(1, Math.min(p.stock, MAX_LINE_QTY))} size="lg" variant="outline" label={`${p.name} quantity`} />
        <Button variant="secondary" tight style={{ flex: 1 }} disabled={stock === 'out'} onPress={addToCart}>{inCart ? DETAILS.update : DETAILS.addToCart}</Button>
        <Button tight style={{ flex: 1 }} disabled={stock === 'out'} onPress={buyNow}>{DETAILS.buyNow}</Button>
      </View>
    </View>
  );
}
