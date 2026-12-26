import React from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddButton } from '../components/AddButton';
import { AppBar } from '../components/AppBar';
import { Button } from '../components/Button';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { EmptyState } from '../components/EmptyState';
import { IconButton } from '../components/IconButton';
import { ProductRow } from '../components/ProductRow';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { WISHLIST } from '../data/wishlist';
import { stockState, stockText } from '../models/product';
import type { Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { getProduct, useCart, useHydrated, useToast, useWishlist, useWishlistStore } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** Wishlist: saved product rows with remove, Add to Cart (or "Notify me" when sold out), Add all and an empty state. */
export default function WishlistScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const wish = useWishlist();
  const cart = useCart();
  const toast = useToast();
  const ready = useHydrated([useWishlistStore]);

  const items = wish.ids.map(getProduct).filter((p): p is Product => !!p);
  const gutter = space.s2;
  const side = { paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right };
  const back = () => (router.canGoBack() ? router.back() : router.replace(ROUTES.home));
  const open = (p: Product) => router.push(ROUTES.product(p.id));

  /** Add every in-stock item that is not in the cart yet, with a single Toast. */
  const addAll = () => {
    const todo = items.filter((p) => p.stock > 0 && !cart.qty(p.id));
    if (todo.length === 0) { toast.show({ type: 'info', ...WISHLIST.nothingToAdd }); return; }
    todo.forEach((p) => cart.set(p.id, 1));
    toast.show({ type: 'success', ...WISHLIST.addedAll(todo.length) });
  };

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel="Loading wishlist" accessibilityLiveRegion="polite">
        <AppBar title={WISHLIST.title(0)} onBack={back} surface />
        <View style={{ ...side, paddingTop: space.s1_5, gap: space.s1_5 - space.s0_5 / 2 }}>
          {Array.from({ length: WISHLIST.skeletons }, (_, i) => <Skeleton key={i} variant="row" />)}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppBar
        title={WISHLIST.title(items.length)} onBack={back} surface
        actions={items.length > 0 ? <Button variant="ghost" size="sm" onPress={addAll}>{WISHLIST.addAll}</Button> : undefined}
      />
      {items.length === 0 ? (
        <EmptyState
          art="apple" icon="heart" title={WISHLIST.empty.title} message={WISHLIST.empty.message}
          action={WISHLIST.empty.action} onAction={() => router.replace(ROUTES.listing({}))}
        />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, space.s1_5) + space.s3 }}>
          <Text variant="bodySm" color="inkMuted" style={{ ...side, paddingVertical: space.s1_5 }}>{WISHLIST.note}</Text>
          <View style={{ ...side, gap: space.s1_5 - space.s0_5 / 2 }}>
            {items.map((p) => {
              const qty = cart.qty(p.id);
              const stock = stockState(p);
              return (
                <SwipeToDelete key={p.id} label={p.name} onDelete={() => wish.remove(p.id)}>
                <ProductRow
                  product={p} onOpen={open} qty={qty || undefined}
                  onQtyChange={(_, v) => cart.set(p.id, v)}
                  meta={(
                    <View style={{ marginTop: -space.s1, marginRight: -space.s1 }}>
                      <IconButton icon="trash" label={WISHLIST.remove(p.name)} onPress={() => wish.remove(p.id)} />
                    </View>
                  )}
                >
                  <View style={{ gap: space.s0_5 }}>
                    <Text variant="caption" color={stock === 'low' ? 'accentInk' : stock === 'out' ? 'errorInk' : 'inkMuted'} style={stock !== 'in' ? { fontFamily: FONT_FAMILY['600'] } : undefined}>
                      {stockText(p)}
                    </Text>
                    {!qty ? (
                      p.stock <= 0
                        ? <AddButton label={WISHLIST.notify} accessibilityLabel={`${WISHLIST.notify} when ${p.name} is back`} onPress={() => toast.show({ type: 'info', ...WISHLIST.notified(p.name) })} />
                        : <AddButton label={WISHLIST.addToCart} icon="cart" onPress={() => cart.add(p.id)} />
                    ) : null}
                  </View>
                </ProductRow>
                </SwipeToDelete>
              );
            })}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
