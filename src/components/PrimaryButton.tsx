import React from 'react';
import { Button, type ButtonProps } from './Button';

/** The ONE main action on a screen (Add to Cart, Checkout, Place Order). `brand` fill, `on-brand` label. */
export function PrimaryButton(props: Omit<ButtonProps, 'variant'>) {
  return <Button {...props} variant="primary" />;
}
