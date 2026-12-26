'use client';
import { Card } from '@astryxdesign/core/Card';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import NextLink from 'next/link';
import type { ComponentType, SVGProps } from 'react';
import { IconTile } from './IconTile';

type Props = {
  label: string; value: string; hint?: string; loading?: boolean;
  /** Heroicon on a tinted tile at the start, coloured by `tone`. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** `accent` (default) draws the figure in brand green; `warning`/`error` flag a figure that needs attention. */
  tone?: 'accent' | 'warning' | 'error' | 'neutral';
  /** Optional drill-down: `[href, label]`. */
  link?: [string, string];
};

/** One headline number on a raised card: icon tile and label, the figure, then a hint and an optional link. */
export function KpiTile({ label, value, hint, loading, icon, tone = 'accent', link }: Props) {
  return (
    <Card elevation="low">
      <VStack gap={1.5}>
        <HStack gap={1.5} vAlign="center">
          {icon && <IconTile icon={icon} tone={tone} />}
          <StackItem size="fill"><Text type="label" color="secondary" maxLines={1}>{label}</Text></StackItem>
        </HStack>
        {loading ? <Skeleton width={96} height={32} /> : <Text type="display-3" weight="semibold" hasTabularNumbers>{value}</Text>}
        {(hint || link) && (
          <HStack gap={1} vAlign="center" hAlign="between" wrap="wrap">
            {hint && <Text type="supporting">{hint}</Text>}
            {link && <Link as={NextLink} href={link[0]} type="label">{link[1]}</Link>}
          </HStack>
        )}
      </VStack>
    </Card>
  );
}
