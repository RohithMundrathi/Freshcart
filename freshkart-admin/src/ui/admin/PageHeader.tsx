import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { ReactNode } from 'react';

/** Page h1 and subtitle on the left, actions (buttons, tabs) on the right; wraps on a phone. */
export const PageHeader = ({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) => (
  <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
    <VStack gap={0.5}>
      <Heading level={1}>{title}</Heading>
      {subtitle && <Text type="supporting">{subtitle}</Text>}
    </VStack>
    {children}
  </HStack>
);
