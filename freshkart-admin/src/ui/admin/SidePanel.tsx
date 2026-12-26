'use client';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/VStack';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { IconTile } from './IconTile';

type Props = {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode;
  /** Line under the title (what this is, or the record's key facts). */
  subtitle?: ReactNode;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** Add/edit forms: a stray scrim click doesn't throw away what was typed (Escape and Cancel still close). */
  isForm?: boolean;
  width?: number;
};

/**
 * Astryx Drawer from the end edge. The header and the footer stay put while the body scrolls, so Save is always in reach
 * on a long form. Escape closes it; full width on a phone.
 */
export function SidePanel({ open, onClose, title, subtitle, icon, children, footer, isForm, width = 520 }: Props) {
  const change = (o: boolean) => { if (!o) onClose(); };
  return (
    <Drawer isOpen={open} onOpenChange={change} label={title} width={width} purpose={isForm ? 'form' : 'info'} experimental={{ isFullWidthOnMobile: true }}>
      <Layout
        defaultHasDividers
        header={<DrawerHeader title={title} subtitle={subtitle} onOpenChange={change} startContent={icon ? <IconTile icon={icon} /> : undefined} />}
        content={<LayoutContent><VStack gap={3}>{children}</VStack></LayoutContent>}
        footer={footer ? <LayoutFooter><HStack gap={1} wrap="wrap" width="100%">{footer}</HStack></LayoutFooter> : undefined}
      />
    </Drawer>
  );
}
