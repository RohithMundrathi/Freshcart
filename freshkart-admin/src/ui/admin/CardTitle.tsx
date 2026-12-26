import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { IconTile, type TileTone } from './IconTile';

/** The top row of a page card: icon tile, h2 and an optional line under it, with optional actions at the end. */
export const CardTitle = ({ icon, tone, description, end, children }: {
  icon?: ComponentType<SVGProps<SVGSVGElement>>; tone?: TileTone; description?: ReactNode; end?: ReactNode; children: ReactNode;
}) => (
  <HStack gap={1.5} vAlign="center" hAlign="between" wrap="wrap">
    <HStack gap={1.5} vAlign="center">
      {icon && <IconTile icon={icon} tone={tone} />}
      <VStack gap={0}>
        <Heading level={2}>{children}</Heading>
        {description && <Text type="supporting">{description}</Text>}
      </VStack>
    </HStack>
    {end}
  </HStack>
);
