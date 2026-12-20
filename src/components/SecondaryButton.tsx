import React from 'react';
import { Button, type ButtonProps } from './Button';

/** `surface` button with a `border-strong` outline, for the alternative next to a PrimaryButton. */
export function SecondaryButton(props: Omit<ButtonProps, 'variant'>) {
  return <Button {...props} variant="secondary" />;
}
