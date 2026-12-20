import React from 'react';
import { Badge } from './Badge';

export interface OrganicBadgeProps {
  kind?: 'organic' | 'fresh';
  size?: 'md' | 'sm';
}

/** Leaf "Organic" on mint, or sparkle "Fresh" outlined. */
export function OrganicBadge({ kind = 'organic', size }: OrganicBadgeProps) {
  return (
    <Badge tone={kind} size={size} icon={kind === 'organic' ? 'leaf' : 'sparkle'}>
      {kind === 'organic' ? 'Organic' : 'Fresh'}
    </Badge>
  );
}
