'use client';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import type { ReactNode } from 'react';

/** Astryx Drawer from the end edge: Escape and the scrim close it; full width-ish on a phone. */
export function SidePanel({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const change = (o: boolean) => { if (!o) onClose(); };
  return (
    <Drawer isOpen={open} onOpenChange={change} label={title} width={480}>
      <VStack gap={3}>
        <DrawerHeader title={title} onOpenChange={change} />
        {children}
        {footer && <HStack gap={1} wrap="wrap">{footer}</HStack>}
      </VStack>
    </Drawer>
  );
}
