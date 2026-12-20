import React from 'react';
import { Badge } from './Badge';

export interface DiscountBadgeProps {
  percent: number;
  size?: 'md' | 'sm';
}

/** "20% OFF" on `error`. Renders nothing for a zero discount. */
export function DiscountBadge({ percent, size }: DiscountBadgeProps) {
  if (!percent) return null;
  return <Badge tone="discount" size={size}>{`${percent}% OFF`}</Badge>;
}
