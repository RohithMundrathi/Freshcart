'use client';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { CommandPalette } from '@astryxdesign/core/CommandPalette';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Kbd } from '@astryxdesign/core/Kbd';
import { HStack } from '@astryxdesign/core/HStack';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
import { createStaticSource } from '@astryxdesign/core/Typeahead';
import { VStack } from '@astryxdesign/core/VStack';
import {
  ArrowRightStartOnRectangleIcon, BellAlertIcon, ChartBarIcon, ChartPieIcon, MagnifyingGlassIcon, SignalIcon, ChatBubbleLeftRightIcon, ClockIcon, CubeIcon, CurrencyRupeeIcon, HomeIcon, MoonIcon, ReceiptPercentIcon,
  ShieldCheckIcon, Squares2X2Icon, SunIcon, TagIcon, TruckIcon, UsersIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useNavStatus } from '@/features/nav/queries';
import { newOrderMessage, useDesktopAlerts, useNewOrderAlerts, useTitleCount } from '@/features/orders/alerts';
import { GROUPS, type SectionKey } from '@/features/registry';
import { createClient } from '@/lib/supabase/browser';
import { ROLE_LABEL, canOpen, type Role } from '@/lib/rbac';
import { ProduceArt } from './ProduceArt';
import { useCan } from './RoleProvider';
import { useTheme } from './ThemeRoot';

const ICON: Record<SectionKey, ComponentType<{ className?: string }>> = {
  dashboard: HomeIcon, reports: ChartBarIcon, insights: ChartPieIcon, operations: SignalIcon, orders: CubeIcon, riders: TruckIcon, refunds: CurrencyRupeeIcon, support: ChatBubbleLeftRightIcon, products: TagIcon,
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
  // Ctrl+K / Cmd+K: jump to any section this role can open.
  const [jump, setJump] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setJump((o) => !o); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const sections = useMemo(() => createStaticSource(
    groups.flatMap((g) => g.items.map((s) => ({ id: s.key, label: s.label, auxiliaryData: { group: g.label } }))),
    { keywords: (i) => [i.auxiliaryData.group] },
  ), [role]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AppShell
      variant="elevated"
      contentPadding={5}
      topNav={
        <TopNav
          label="FreshKart Admin"
          heading={<TopNavHeading logo={<ProduceArt art="basket" tint="green" size={32} label="FreshKart" />} heading="FreshKart" subheading="Admin" headingHref="/dashboard/" as={Link} />}
          endContent={
            <HStack gap={1} vAlign="center">
              <Button variant="secondary" size="sm" label="Jump to" icon={<MagnifyingGlassIcon width={16} height={16} />} endContent={<Kbd keys="mod+k" />} onClick={() => setJump(true)} />
              {seesOrders && desktop.permission === 'default' && (
                <Button variant="ghost" isIconOnly label="Enable desktop alerts" icon={<BellAlertIcon width={18} height={18} />} onClick={desktop.enable} />
              )}
              <DropdownMenu hasChevron={false} alignment="end" menuWidth={240}
                button={{ variant: 'ghost', isIconOnly: true, label: `Account: ${email}`, icon: <Avatar name={email} size="sm" /> }}
                items={[
                  { type: 'section', title: `${email} · ${ROLE_LABEL[role]}`, items: [
                    { label: dark ? 'Light theme' : 'Dark theme', icon: dark ? <SunIcon width={16} height={16} /> : <MoonIcon width={16} height={16} />, onClick: toggle },
                  ] },
                  { type: 'divider' },
                  { label: 'Sign out', icon: <ArrowRightStartOnRectangleIcon width={16} height={16} />, onClick: signOut, variant: 'destructive' },
                ]} />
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
      <CommandPalette isOpen={jump} onOpenChange={setJump} label="Jump to a section" searchSource={sections} value={path.split('/')[1]}
        emptySearchText="No section matches" onValueChange={(key) => { setJump(false); router.push(`/${key}`); }} />
    </AppShell>
  );
}
