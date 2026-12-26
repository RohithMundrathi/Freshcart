'use client';
import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { GROUPS } from '@/features/registry';

/**
 * Every page starts with this: where it sits in the nav (group / page), the h1 and description on the left, actions
 * (primary button last) on the right, and an optional filter row underneath. Wraps on a phone.
 */
export function PageHeader({ title, subtitle, children, filters }: { title: string; subtitle?: string; children?: ReactNode; filters?: ReactNode }) {
  const key = usePathname().split('/')[1];
  const group = GROUPS.find((g) => g.items.some((i) => i.key === key));
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="end" hAlign="between" wrap="wrap">
        <VStack gap={0.5}>
          {group && (
            <Breadcrumbs variant="supporting" label="You are here">
              <BreadcrumbItem>{group.label}</BreadcrumbItem>
              <BreadcrumbItem isCurrent>{title}</BreadcrumbItem>
            </Breadcrumbs>
          )}
          <Heading level={1}>{title}</Heading>
          {subtitle && <Text type="supporting">{subtitle}</Text>}
        </VStack>
        {children}
      </HStack>
      {filters}
    </VStack>
  );
}
