import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { IconTile } from './IconTile';

/** One titled group of fields inside an add/edit form: icon, heading and a line on what the group controls, then the fields. */
export const FormSection = ({ title, description, icon, children }: { title: string; description?: string; icon?: ComponentType<SVGProps<SVGSVGElement>>; children: ReactNode }) => (
  <VStack as="section" aria-label={title} gap={1.5}>
    <HStack gap={1.5} vAlign="center">
      {icon && <IconTile icon={icon} tone="neutral" />}
      <VStack gap={0}>
        <Heading level={3}>{title}</Heading>
        {description && <Text type="supporting">{description}</Text>}
      </VStack>
    </HStack>
    {children}
  </VStack>
);
