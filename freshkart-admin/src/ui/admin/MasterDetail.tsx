'use client';
import { HStack } from '@astryxdesign/core/HStack';
import { StackItem } from '@astryxdesign/core/Stack';
import { VStack } from '@astryxdesign/core/VStack';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import type { ReactNode } from 'react';

/** List beside a fixed-width detail card on wide screens; stacked on narrow ones so the list never gets squeezed under it. */
export function MasterDetail({ list, detail }: { list: ReactNode; detail?: ReactNode }) {
  // 1200px viewport leaves the list about 530px next to a 340px card once the side nav and gutters are taken off.
  const wide = useMediaQuery('(min-width: 1200px)');
  return wide ? (
    <HStack gap={2} vAlign="start"><StackItem size="fill">{list}</StackItem>{detail}</HStack>
  ) : (
    <VStack gap={2}>{list}{detail}</VStack>
  );
}
