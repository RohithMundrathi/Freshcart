import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { ROUTES } from '../navigation/routes';

/** Checkout now lives in the Cart tab. `/checkout` (old deep links such as freshkart://checkout) lands there; `focus=address` still opens the address picker. */
export default function CheckoutScreen() {
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  return <Redirect href={focus === 'address' ? ROUTES.checkoutAddress : ROUTES.cart} />;
}
