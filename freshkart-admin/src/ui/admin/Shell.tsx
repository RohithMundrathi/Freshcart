'use client';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
import { VStack } from '@astryxdesign/core/VStack';
import {
  ArrowRightStartOnRectangleIcon, BellAlertIcon, ChartBarIcon, ChatBubbleLeftRightIcon, ClockIcon, CubeIcon, CurrencyRupeeIcon, HomeIcon, MoonIcon, ReceiptPercentIcon,
  ShieldCheckIcon, Squares2X2Icon, SunIcon, TagIcon, TruckIcon, UsersIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ComponentType, ReactNode } from 'react';
import { useNavStatus } from '@/features/nav/queries';
import { newOrderMessage, useDesktopAlerts, useNewOrderAlerts, useTitleCount } from '@/features/orders/alerts';
import { GROUPS, type SectionKey } from '@/features/registry';
import { createClient } from '@/lib/supabase/browser';
import { ROLE_LABEL, canOpen, type Role } from '@/lib/rbac';
import { ProduceArt } from './ProduceArt';
import { useCan } from './RoleProvider';
import { useTheme } from './ThemeRoot';

const ICON: Record<SectionKey, ComponentType<{ className?: string }>> = {
  dashboard: HomeIcon, reports: ChartBarIcon, orders: CubeIcon, riders: TruckIcon, refunds: CurrencyRupeeIcon, support: ChatBubbleLeftRightIcon, products: TagIcon,
  inventory: Squares2X2Icon, customers: UsersIcon, offers: ReceiptPercentIcon, delivery: ClockIcon, team: ShieldCheckIcon,
};
const MODE = { normal: ['Store open', 'success'], rain: ['Rain mode', 'info'], closed: ['Store closed', 'neutral'] } as const;
const hhmm = (t?: string) => (t ? new Date(`1970-01-01T${t}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).replace(':00', '') : '');

/** Astryx AppShell: top bar for identity and account, side nav for sections (a drawer on a phone). */
export function Shell({ email, role, children }: { email: string; role: Role; children: ReactNode }) {
  // The static build serves /support/ (trailingSlash); compare without the slash so the current section is selected.
  const path = usePathname().replace(/(.)\/$/, '$1');
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const nav = useNavStatus().data;
  // New-order alerts, the tab-title count and desktop alerts: only for staff who can see orders.
  const seesOrders = useCan('orders', 'view');
  const toast = useToast();
  const desktop = useDesktopAlerts();
  useNewOrderAlerts(seesOrders, (o) => toast({
    body: newOrderMessage(o), uniqueID: `order-${o.id}`, autoHideDuration: 10_000,
    endContent: <Button size="sm" variant="ghost" label="View" onClick={() => router.push(`/orders?q=${encodeURIComponent(o.public_id)}&open=${o.id}`)} />,
  }));
  useTitleCount(seesOrders ? (nav?.awaiting ?? 0) : 0, path);
  const signOut = async () => { await createClient().auth.signOut(); router.replace('/login'); router.refresh(); };
  const count: Partial<Record<SectionKey, { n: number; warn?: boolean }>> = nav
    ? { orders: { n: nav.openOrders }, refunds: { n: nav.refunds, warn: true }, support: { n: nav.waitingChats, warn: true }, inventory: { n: nav.lowStock, warn: true } }
    : {};
  // Only what this role can open. The server re-checks every page; this just keeps the nav honest.
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((s) => canOpen(role, s.key)) })).filter((g) => g.items.length > 0);
  const dark = theme === 'dark';

  return (
    <AppShell
      variant="wash"
      contentPadding={5}
      topNav={
        <TopNav
          label="FreshKart Admin"
          heading={<TopNavHeading logo={<ProduceArt art="basket" tint="green" size={32} label="FreshKart" />} heading="FreshKart" subheading="Admin" headingHref="/dashboard/" as={Link} />}
          endContent={
            <HStack gap={1} vAlign="center">
              {seesOrders && desktop.permission === 'default' && (
                <Button variant="ghost" isIconOnly label="Enable desktop alerts" icon={<BellAlertIcon width={18} height={18} />} onClick={desktop.enable} />
              )}
              <Button variant="ghost" isIconOnly label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
                icon={dark ? <SunIcon width={18} height={18} /> : <MoonIcon width={18} height={18} />} onClick={toggle} />
              <Avatar name={email} size="sm" tooltip={`${email} · ${ROLE_LABEL[role]}`} />
              <Button variant="ghost" isIconOnly label="Sign out" icon={<ArrowRightStartOnRectangleIcon width={18} height={18} />} onClick={signOut} />
            </HStack>
          }
        />
      }
      sideNav={
        <SideNav
          aria-label="Admin"
          footer={nav && (
            <VStack gap={0.5} padding={2}>
              <Badge variant={MODE[nav.mode][1]} label={MODE[nav.mode][0]} />
              <Text type="supporting">{`${hhmm(nav.opens)} – ${hhmm(nav.closes)} · ${ROLE_LABEL[role]}`}</Text>
            </VStack>
          )}
        >
          {groups.map((g) => (
            <SideNavSection key={g.label} title={g.label}>
              {g.items.map((s) => {
                const c = count[s.key];
                return (
                  <SideNavItem key={s.key} as={Link} href={`/${s.key}`} label={s.label} icon={ICON[s.key]} isSelected={path === `/${s.key}`}
                    endContent={c && c.n > 0 ? <Badge variant={c.warn ? 'warning' : 'neutral'} label={String(c.n)} /> : undefined} />
                );
              })}
            </SideNavSection>
          ))}
        </SideNav>
      }
    >
      {children}
    </AppShell>
  );
}
