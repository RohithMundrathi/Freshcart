import React, { useMemo, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { CategoryCard } from '../components/CategoryCard';
import { EmptyState } from '../components/EmptyState';
import { FirstOrderBanner } from '../components/FirstOrderBanner';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { LocationSelector } from '../components/LocationSelector';
import { PriceTag } from '../components/PriceTag';
import { ProduceArt } from '../components/ProduceArt';
import { PromoBanner } from '../components/PromoBanner';
import { Reveal } from '../components/Reveal';
import { SearchBar } from '../components/SearchBar';
import { SectionHeader } from '../components/SectionHeader';
import { ServiceBanner } from '../components/ServiceBanner';
import { Skeleton } from '../components/Skeleton';
import { Tabs } from '../components/Tabs';
import { Text } from '../components/Text';
import { WalletPill } from '../components/WalletPill';
import { useDeliveryEta } from '../hooks/useDeliveryEta';
import { HOME, type RecTab } from '../data/home';
import { SERVICE } from '../data/catalog';
import { useCatalog } from '../hooks/useCatalog';
import { useSuggestions } from '../hooks/useSuggestions';
import { useWalletBalance } from '../hooks/useWalletBalance';
import { formatINR, unitLabel } from '../models/product';
import { ROUTES } from '../navigation/routes';
import { useCartStore, useCart, useOrdersStore, useToast, useUI, useUser } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';
import { CartFloat } from './parts/CartFloat';
import { ProductTile } from './parts/ProductTile';

/** Home-only measurements from the reference HomeScreen (shop.jsx). */
const SPEC = {
  /** Popular rail card width. */
  railCard: 164,
  /** Category skeleton label width. */
  categoryLabel: 52,
  /** Room under the last section so the floating cart never covers it: two `s6` steps. */
  floatClearance: 96,
} as const;

/** Home: location, greeting, search, promo, category and product rails, recommended tabs, a bundle and the floating cart. */
export default function HomeScreen() {
  const router = useRouter();
  const toast = useToast();
  const ui = useUI();
  const user = useUser();
  const wallet = useWalletBalance();
  const walletText = wallet ? formatINR(wallet / 100) : null;
  // A new customer: the server says they have no orders yet (not just "not loaded"), and the signup credit is there to spend.
  const firstOrder = useOrdersStore((s) => s.loaded && s.list.length === 0);
  const cart = useCart();
  const catalog = useCatalog();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, space, radius, size, duration } = useTheme();

  const [q, setQ] = useState('');
  const [tab, setTab] = useState<RecTab>('best');
  const suggestions = useSuggestions(q);

  const { feed, categories, status } = catalog;
  const loading = status === 'loading';
  const raining = ui.raining;
  const closed = ui.closed;
  const serviceMessage = ui.serviceMessage;
  const first = user.profile.name.split(' ')[0];

  const popular = feed.popular;
  const recommended = useMemo(() => feed[tab].slice(0, 4), [feed, tab]);
  const bundleItems = feed.bundle.products;
  const bundleReady = bundleItems.length >= 2;
  const bundlePrice = bundleItems.reduce((s, p) => s + p.price, 0);

  const addBundle = () => {
    const store = useCartStore.getState();
    // One toast for the whole bundle: `set` is silent, `add` toasts per item.
    bundleItems.forEach((p) => store.set(p.id, (store.items[p.id] || 0) + 1));
    toast.show({ type: 'success', message: `${bundleItems.length} items added to cart` });
  };

  const gutter = space.s2;
  const cardWidth = Math.floor((width - gutter * 2 - space.s1_5) / 2);
  const gap = space.s3;
  const rail = { paddingHorizontal: gutter, paddingTop: space.s0_5 / 2, paddingBottom: space.s0_5, gap: space.s1_5 } as const;
  const addressLine = user.address ? `${user.address.tag} · ${user.address.line2.split(',')[0]}` : 'Choose an address';
  const eta = useDeliveryEta();
  const mins = SERVICE.closed.reopensInMin;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + space.s0_5, paddingLeft: insets.left, paddingRight: insets.right }}
        refreshControl={(
          <RefreshControl
            refreshing={catalog.refreshing} onRefresh={catalog.refresh}
            tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor={colors.surface}
            progressViewOffset={insets.top}
          />
        )}
      >
        {/* Location · wallet · bell · avatar */}
        <View style={{ paddingHorizontal: gutter, flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <LocationSelector address={addressLine} eta={eta} tone={raining ? 'rain' : closed ? 'closed' : undefined} onPress={() => router.push(ROUTES.checkoutAddress)} />
          </View>
          <WalletPill amount={walletText} label={HOME.wallet(walletText)} onPress={() => router.navigate(ROUTES.profile)} />
          <IconButton
            icon="bell" variant="outlined" round dot={ui.unread > 0} label={`Notifications, ${ui.unread} unread`}
            onPress={() => router.push(ROUTES.notifications)}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.navigate(ROUTES.profile)} style={{ width: size.touchMin, height: size.touchMin }}>
            <Avatar name={user.profile.name} size={size.touchMin} />
          </Pressable>
        </View>

        {/* Greeting · search · trending */}
        <View style={{ paddingHorizontal: gutter, paddingTop: space.s2 }}>
          <Text variant="titleLg" accessibilityRole="header">{`${HOME.greeting(new Date().getHours())}, ${first}!`}</Text>
          <Text color="inkMuted" style={{ marginTop: space.s0_5 / 2, marginBottom: space.s2 }}>
            {closed ? HOME.tagline.closed : raining ? HOME.tagline.rain : HOME.tagline.normal}
          </Text>
          <SearchBar
            value={q} onChange={setQ} suggestions={suggestions}
            onPick={(p) => router.push(ROUTES.product(p.id))}
            // The search carries over to the listing; Home's box starts empty again when you come back.
            onSubmit={(v) => { setQ(''); router.navigate(ROUTES.listing({ q: v })); }}
            onFilter={() => router.navigate(ROUTES.listing({ openFilters: '1' }))}
          />
          {!q ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1, marginTop: space.s1 + space.s0_5 / 2, overflow: 'hidden' }}>
              <Text variant="caption" color="inkMuted">Trending:</Text>
              {HOME.trending.map((t) => <Badge key={t} tone="neutral" tall onPress={() => setQ(t)}>{t}</Badge>)}
            </View>
          ) : null}
        </View>

        {/* Service banner: only while rain or closed */}
        {raining || closed ? (
          <View style={{ paddingHorizontal: gutter, paddingTop: space.s2 }}>
            {raining ? (
              <ServiceBanner
                mode="rain" title={`Raining in ${SERVICE.rain.area}`} message={serviceMessage ?? 'Deliveries are running a little slower.'}
                meta={`+₹${SERVICE.rain.fee} rain fee · ${SERVICE.rain.eta}`} action="Details" onPress={() => router.push(ROUTES.rainMode)}
              />
            ) : (
              <ServiceBanner
                mode="closed" message={serviceMessage ?? `Pre-order now for ${SERVICE.closed.firstSlot.toLowerCase()}.`}
                meta={`Opens in ${Math.floor(mins / 60)}h ${mins % 60}m`} action="Pre-order" onPress={() => router.push(ROUTES.shopClosed)}
              />
            )}
          </View>
        ) : null}

        {/* First-order offer: until the first order, while the signup credit is in the wallet */}
        {firstOrder && walletText ? (
          <View style={{ paddingHorizontal: gutter, paddingTop: space.s2 }}>
            <Reveal duration={duration.slow} offset={space.s2}>
              <FirstOrderBanner
                title={HOME.firstOrder.title(walletText)} message={HOME.firstOrder.message} action={HOME.firstOrder.action}
                onPress={() => router.navigate(ROUTES.listing({ sort: 'popular' }))}
              />
            </Reveal>
          </View>
        ) : null}

        {/* Promo */}
        <View style={{ paddingHorizontal: gutter, paddingTop: space.s2 + space.s0_5 }}>
          <PromoBanner {...HOME.promo} onPress={() => router.navigate(ROUTES.listing({ sort: 'discount' }))} />
        </View>

        {status === 'empty' || status === 'error' ? (
          <View style={{ paddingTop: space.s3 }}>
            <EmptyState
              art="basket"
              title={status === 'error' ? HOME.error.title : HOME.empty.title}
              message={status === 'error' ? HOME.error.message : HOME.empty.message}
              action="Try again" onAction={catalog.reload}
            />
          </View>
        ) : (
          <>
            {/* Categories */}
            <View style={{ paddingTop: gap, gap: space.s1_5 }}>
              <SectionHeader title="Shop by category" action="See all" onAction={() => router.navigate(ROUTES.categories)} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...rail, gap: space.s0_5 }}>
                {loading
                  ? Array.from({ length: 5 }).map((_, i) => (
                    <View key={i} style={{ width: 76, alignItems: 'center', gap: space.s1 }}>
                      <Skeleton variant="circle" />
                      <Skeleton width={SPEC.categoryLabel} />
                    </View>
                  ))
                  : categories.map((c) => (
                    <CategoryCard key={c.id} label={c.label} art={c.art} tint={c.tint} onPress={() => router.navigate(ROUTES.listing({ category: c.id }))} />
                  ))}
              </ScrollView>
            </View>

            {/* Popular */}
            <View style={{ paddingTop: gap, gap: space.s1_5 }}>
              <SectionHeader title="Popular this week" action="View all" onAction={() => router.navigate(ROUTES.listing({ sort: 'popular' }))} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={rail}>
                {loading
                  ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} variant="card" style={{ width: SPEC.railCard }} />)
                  : popular.map((p) => <ProductTile key={p.id} product={p} width={SPEC.railCard} />)}
              </ScrollView>
            </View>

            {/* Recommended */}
            <View style={{ paddingTop: gap, gap: space.s1_5 }}>
              <SectionHeader title="Recommended for you" />
              <View style={{ paddingHorizontal: gutter }}>
                <Tabs tabs={HOME.recommended} value={tab} onChange={setTab} />
              </View>
              <Reveal key={`${tab}-${loading}`} duration={220} offset={0}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s1_5, paddingHorizontal: gutter }}>
                  {loading
                    ? [0, 1].map((i) => <Skeleton key={i} variant="card" style={{ width: cardWidth }} />)
                    : recommended.map((p) => <ProductTile key={p.id} product={p} width={cardWidth} />)}
                </View>
              </Reveal>
            </View>

            {/* Frequently bought together */}
            {loading || bundleReady ? (
              <View style={{ paddingTop: gap, gap: space.s1_5 }}>
                <SectionHeader title="Frequently bought together" />
                <View style={{ paddingHorizontal: gutter }}>
                  {loading ? (
                    <Skeleton variant="card" style={{ width: '100%' }} />
                  ) : (
                    <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.s2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2 }}>
                        {bundleItems.map((p, i) => (
                          <React.Fragment key={p.id}>
                            {i > 0 ? <Icon name="plus" size={16} color="inkSubtle" /> : null}
                            <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
                              <ProduceArt art={p.art} tint={p.tint} image={p.images?.[0]} style={{ width: '100%', aspectRatio: 1 }} />
                              <Text variant="caption" numberOfLines={1} style={{ marginTop: space.s0_5 + space.s0_5 / 2, fontFamily: FONT_FAMILY['600'] }}>{p.name}</Text>
                              <Text variant="caption" color="inkMuted" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>{`${formatINR(p.price)}/${unitLabel(p)}`}</Text>
                            </View>
                          </React.Fragment>
                        ))}
                      </View>
                      <View
                        style={{
                          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s1, marginTop: space.s1_5 + space.s0_5 / 2,
                          paddingTop: space.s1_5 + space.s0_5 / 2, borderTopWidth: 1, borderTopColor: colors.border,
                        }}
                      >
                        <View>
                          <Text variant="caption" color="inkMuted">Bundle price</Text>
                          <PriceTag price={bundlePrice - feed.bundle.discount} mrp={bundlePrice} />
                        </View>
                        <Button size="sm" icon="cart" onPress={addBundle}>{`Add all ${bundleItems.length}`}</Button>
                      </View>
                    </View>
                  )}
                </View>
              </View>
            ) : null}
          </>
        )}

        {/* Development only: Design Check is not reachable in production builds. */}
        {__DEV__ ? (
          <View style={{ paddingTop: gap, alignItems: 'center' }}>
            <Button variant="ghost" onPress={() => router.push(ROUTES.designCheck)}>Design Check</Button>
          </View>
        ) : null}
        <View style={{ height: cart.totals.count ? SPEC.floatClearance : gap }} />
      </ScrollView>

      <CartFloat />
    </View>
  );
}
