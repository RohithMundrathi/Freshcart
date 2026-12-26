import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { ReactNode } from 'react';

/**
 * Every page starts with this: h1 and description on the left, actions (primary button last) on the right, and an
 * optional filter row underneath. Wraps on a phone.
 */
export const PageHeader = ({ title, subtitle, children, filters }: { title: string; subtitle?: string; children?: ReactNode; filters?: ReactNode }) => (
  <VStack gap={2}>
    <HStack gap={2} vAlign="end" hAlign="between" wrap="wrap">
      <VStack gap={0.5}>
        <Heading level={1}>{title}</Heading>
        {subtitle && <Text type="supporting">{subtitle}</Text>}
      </VStack>
      {children}
    </HStack>
    {filters}
  </VStack>
);
