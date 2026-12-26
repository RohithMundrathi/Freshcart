import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { VStack } from '@astryxdesign/core/VStack';
import type { ReactNode } from 'react';

const COL_MIN = 130; // px per column before the table scrolls sideways

/** Gives an Astryx `<Table>` (or a row of board columns, with a larger `min`) a readable floor per column: below it the table scrolls instead of crushing its cells. */
export const ScrollTable = ({ columns, min = COL_MIN, children }: { columns: number; min?: number; children: ReactNode }) => (
  <ScrollableArea axis="inline" label="Table">
    <VStack width={`max(100%, ${columns * min}px)`} gap={0}>{children}</VStack>
  </ScrollableArea>
);
