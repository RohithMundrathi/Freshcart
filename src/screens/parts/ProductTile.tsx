import React, { memo } from 'react';
import { useRouter } from 'expo-router';
import { ProductCard } from '../../components/ProductCard';
import type { Product } from '../../models/types';
import { ROUTES } from '../../navigation/routes';
import { useCartQty, useCartStore, useIsWished, useWishlistStore } from '../../state';

/** A ProductCard wired to the cart, the wishlist and the details route. Uses narrow selectors so only this card re-renders. */
export const ProductTile = memo(function ProductTile({ product, width }: { product: Product; width?: number }) {
  const router = useRouter();
  const qty = useCartQty(product.id);
  const wished = useIsWished(product.id);
  return (
    <ProductCard
      product={product}
      width={width}
      qty={qty}
      wished={wished}
      onOpen={(p) => router.push(ROUTES.product(p.id))}
      onWish={(p) => useWishlistStore.getState().toggle(p.id)}
      onQtyChange={(p, v) => {
        const cart = useCartStore.getState();
        if (qty === 0 && v > 0) cart.add(p.id, v); else cart.set(p.id, v);
      }}
    />
  );
});
