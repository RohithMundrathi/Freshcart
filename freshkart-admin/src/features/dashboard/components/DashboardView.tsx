'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useCan, useRole } from '@/ui/admin/RoleProvider';
import NextLink from 'next/link';
import { useState, type ReactNode } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Card } from '@astryxdesign/core/Card';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  ArrowRightIcon, ChatBubbleLeftRightIcon, ClockIcon, CubeIcon, CurrencyRupeeIcon, ExclamationTriangleIcon, PlusIcon, ReceiptPercentIcon, Squares2X2Icon, TagIcon,
} from '@heroicons/react/24/outline';
import { useQuery } from '@tanstack/react-query';
import type { useNavStatus } from '@/features/nav/queries';
import { useOrders } from '@/features/orders/queries';
import type { SectionKey } from '@/features/registry';
import { canOpen } from '@/lib/rbac';
import { inr } from '@/lib/format';
import { useSetServiceMode, type ServiceMode } from '@/features/delivery/mutations';
import { useServiceStatus } from '@/features/delivery/queries';
import { BarChart } from '@/ui/admin/BarChart';
import { KpiTile } from '@/ui/admin/KpiTile';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { LOW_STOCK, useDashboard } from '../queries';
import { CardTitle } from '@/ui/admin/CardTitle';

const MODES: { value: ServiceMode; label: string }[] = [{ value: 'normal', label: 'Normal' }, { value: 'rain', label: 'Rain mode' }, { value: 'closed', label: 'Closed' }];
const PIPELINE = [['placed', 'Placed'], ['confirmed', 'Confirmed'], ['packed', 'Packed'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered today'], ['cancelled', 'Cancelled']] as const;
const DASH = '–';
const STATUS: Record<string, [string, 'warning' | 'info']> = { placed: ['Waiting to confirm', 'warning'], confirmed: ['To pack', 'info'], packed: ['Ready for rider', 'info'] };
const QUICK: { key: SectionKey; href: string; label: string; icon: typeof CubeIcon }[] = [
  { key: 'orders', href: '/orders/', label: 'Orders', icon: CubeIcon },
  { key: 'support', href: '/support/', label: 'Support inbox', icon: ChatBubbleLeftRightIcon },
  { key: 'inventory', href: '/inventory/', label: 'Stock', icon: Squares2X2Icon },
  { key: 'products', href: '/products/', label: 'Products', icon: TagIcon },
  { key: 'offers', href: '/offers/', label: 'Coupons', icon: ReceiptPercentIcon },
  { key: 'delivery', href: '/delivery/', label: 'Store hours & fees', icon: ClockIcon },
];
type NavStatus = NonNullable<ReturnType<typeof useNavStatus>['data']>;
const age = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };

const Lines = ({ count }: { count: number }) => <VStack gap={1}>{Array.from({ length: count }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>;

const Panel = ({ title, link, children }: { title: string; link?: [string, string]; children: ReactNode }) => (
  <Card>
    <VStack gap={1.5}>
      <HStack gap={1} vAlign="center" hAlign="between">
        <Heading level={2}>{title}</Heading>
        {link && <Link as={NextLink} href={link[0]} type="label">{link[1]}</Link>}
      </HStack>
      {children}
    </VStack>
  </Card>
);

export function DashboardView() {
  useRealtimeInvalidate('orders', [['dashboard']]);
  useRealtimeInvalidate('service_status', [['service']]);
  const { data, isPending, error, refetch } = useDashboard();
  const service = useServiceStatus();
  const set = useSetServiceMode();
  const toast = useToast();
  const canService = useCan('offers');
  const canAddProduct = useCan('products');
  const [pick, setPick] = useState<ServiceMode | null>(null);
  const role = useRole();
  const seesOrders = useCan('orders', 'view');
  // RLS lets a role read only its own areas (staff_can in 20261226110000_staff_role_rls.sql): tiles for the rest would show zeros, so they are left out.
  const seesChats = canOpen(role, 'support');
  // Shell already runs useNavStatus (and owns its realtime channel); read the same cache here without a second subscription.
  const nav = useQuery<NavStatus>({ queryKey: ['nav-status'], enabled: false });
  // Same query as the Orders page (shared cache): the open orders staff still have to move, oldest first.
  const orders = useOrders();
  const pending = (orders.data ?? []).filter((o) => o.status in STATUS).sort((a, b) => a.placed_at.localeCompare(b.placed_at));
  const quick = QUICK.filter((q) => canOpen(role, q.key));

  if (error) return <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load the dashboard" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => refetch()} />} />;

  const mode = (service.data?.mode ?? 'normal') as ServiceMode;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const aov = data && data.today.orders > 0 ? inr(Math.round(data.today.revenue / data.today.orders)) : DASH;
  const max = Math.max(1, ...(data ? Object.values(data.pipeline) : [0]));
  const change = data?.change;

  return (
    <VStack gap={3}>
      <PageHeader title={greeting} subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
        <HStack gap={1.5} vAlign="center" wrap="wrap">
          <SegmentedControl label="Store service mode" value={mode} onChange={(v) => v !== mode && setPick(v as ServiceMode)}
            isDisabled={service.isPending || !canService} disabledMessage={canService ? undefined : 'Your role cannot change the service mode'}>
            {MODES.map((m) => <SegmentedControlItem key={m.value} value={m.value} label={m.label} />)}
          </SegmentedControl>
          {canAddProduct &&  <Button as={NextLink} href="/products/" variant="primary" label="Add product" icon={<Icon icon={PlusIcon} />} />}
        </HStack>
      </PageHeader>

      {mode === 'rain' && <Banner status="info" title="Rain mode is live" description={service.data?.message ?? 'Customers see a rain fee and longer delivery times.'} />}
      {mode === 'closed' && <Banner status="warning" title="Store is closed to same-day orders" description={service.data?.message ?? 'Customers can only pre-order for another day.'} />}

      <Grid columns={{ minWidth: 150, max: 4 }} gap={2}>
        {seesOrders && <KpiTile loading={isPending} icon={CurrencyRupeeIcon} label="Revenue today" value={inr(data?.today.revenue ?? 0)} hint={`Avg order ${aov}`} link={canOpen(role, 'reports') ? ['/reports/', 'Reports'] : undefined} />}
        {seesOrders && <KpiTile loading={isPending} icon={CubeIcon} label="Orders today" value={String(data?.today.orders ?? 0)} hint={`${data?.pipeline.out_for_delivery ?? 0} out for delivery`} link={['/orders/', 'Open orders']} />}
        {seesChats && <KpiTile loading={nav.isPending} icon={ChatBubbleLeftRightIcon} label="Waiting for support" value={nav.data ? String(nav.data.waitingChats) : DASH}
          tone={nav.data?.waitingChats ? 'warning' : 'accent'} hint={nav.data?.waitingChats ? 'Customers waiting for a person' : 'Nobody is waiting'} link={['/support/', 'Open inbox']} />}
        <KpiTile loading={isPending} icon={Squares2X2Icon} label="Low stock" value={`${data?.lowStock ?? 0} items`} tone={data?.lowStock ? 'warning' : 'accent'}
          hint={`Under ${LOW_STOCK} left`} link={canOpen(role, 'inventory') ? ['/inventory/', 'Manage stock'] : undefined} />
      </Grid>

      {seesOrders && <Grid columns={{ minWidth: 320, max: 2 }} gap={2}>
        <Card>
          <VStack gap={2}>
            <CardTitle icon={CurrencyRupeeIcon}
              description={data ? <>{inr(data.total)} total · <Text type="inherit" weight="semibold" color="accent">{change == null ? DASH : `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`}</Text> vs previous 14 days</> : undefined}>
              Revenue, last 14 days
            </CardTitle>
            {isPending ? <Skeleton height={180} />
              : data.total === 0 ? <EmptyState title="No orders in the last 14 days" description="Revenue shows here once customers order." />
              : <BarChart label="Revenue per day, last 14 days" data={data.days.map((d) => ({ label: d.label, value: d.revenue }))} format={inr} />}
          </VStack>
        </Card>

        {seesOrders ? (
          <Panel title="Orders needing action" link={['/orders/', 'Open board']}>
            {orders.isPending ? <Lines count={5} />
              : orders.error ? <EmptyState title="We could not load orders" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => orders.refetch()} />} />
              : pending.length === 0 ? <EmptyState title="All caught up" description="No order is waiting to be confirmed, packed or handed over." />
              : (
                <List hasDividers edge="flush">
                  {pending.slice(0, 6).map((o) => (
                    <ListItem key={o.id} href={`/orders/?q=${encodeURIComponent(o.public_id)}&open=${o.id}`}
                      label={<Text weight="semibold" color="accent">{o.public_id}</Text>} description={`${o.slot_label} · ${age(o.placed_at)}`}
                      endContent={<HStack gap={1} vAlign="center"><Text hasTabularNumbers>{inr(o.total_paise)}</Text><StatusBadge tone={STATUS[o.status][1]}>{STATUS[o.status][0]}</StatusBadge></HStack>} />
                  ))}
                </List>
              )}
            {pending.length > 6 && <Text type="supporting">{`${pending.length - 6} more open orders`}</Text>}
          </Panel>
        ) : (
          <Panel title="Live orders" link={['/orders/', 'Open board']}>
            {isPending ? <Lines count={6} /> : PIPELINE.map(([key, label]) => (
              <ProgressBar key={key} label={label} value={data.pipeline[key]} max={max} variant={key === 'cancelled' ? 'error' : 'accent'} hasValueLabel formatValueLabel={(v) => String(v)} />
            ))}
          </Panel>
        )}
      </Grid>}

      <Grid columns={{ minWidth: 280, max: 3 }} gap={2}>
        <Panel title="Low stock" link={['/inventory/', 'Manage stock']}>
          {isPending ? <Lines count={3} /> : data.lowItems.length === 0
            ? <EmptyState title="Nothing is running low" description={`Every product has ${LOW_STOCK} or more left.`} />
            : <List hasDividers edge="flush">{data.lowItems.map((p) => (
                <ListItem key={p.id} label={p.name} endContent={<StatusBadge tone={p.stock === 0 ? 'danger' : 'warning'}>{`${p.stock} ${p.unit}`}</StatusBadge>} />
              ))}</List>}
        </Panel>
        {seesOrders && <Panel title="Top sellers today" link={['/reports/', 'Full report']}>
          {isPending ? <Lines count={3} /> : data.topSellers.length === 0
            ? <EmptyState title="No sales yet today" description="Best sellers show here after the first order." />
            : <List hasDividers edge="flush">{data.topSellers.map((s) => (
                <ListItem key={s.name} label={s.name}
                  endContent={<HStack gap={1.5}><Text type="supporting" hasTabularNumbers>{`${s.qty} sold`}</Text><Text hasTabularNumbers>{inr(s.revenue)}</Text></HStack>} />
              ))}</List>}
        </Panel>}
        {seesOrders && (
          <Panel title="Today's pipeline" link={['/orders/', 'Open board']}>
            {isPending ? <Lines count={6} /> : PIPELINE.map(([key, label]) => (
              <ProgressBar key={key} label={label} value={data.pipeline[key]} max={max} variant={key === 'cancelled' ? 'error' : 'accent'} hasValueLabel formatValueLabel={(v) => String(v)} />
            ))}
          </Panel>
        )}
      </Grid>

      <Grid columns={{ minWidth: 320, max: 2 }} gap={2}>
        <Panel title="Quick links">
          <Grid columns={{ minWidth: 200, max: 2 }} gap={1}>
            {quick.map((q) => (
              <Button key={q.key} as={NextLink} href={q.href} variant="secondary" label={q.label} icon={<Icon icon={q.icon} />} endContent={<Icon icon={ArrowRightIcon} size="sm" />} />
            ))}
          </Grid>
        </Panel>
        {seesOrders && <Panel title="Riders" link={['/riders/', 'View all']}>
          {isPending ? <Lines count={3} /> : data.riders.length === 0
            ? <EmptyState title="No riders yet" description="Delivery partners show here once added." />
            : <List hasDividers edge="flush">{data.riders.map((r) => (
                <ListItem key={r.id} label={r.name} description={`${r.vehicle ?? DASH} · ${r.deliveries} deliveries`} startContent={<Avatar name={r.name} tooltip={false} />} />
              ))}</List>}
        </Panel>}
      </Grid>

      <AlertDialog isOpen={!!pick} onOpenChange={(open) => !open && setPick(null)} title={`Switch to ${pick} mode?`} isActionLoading={set.isPending}
        description={pick === 'rain' ? 'Customers are notified and a rain fee is added to every bill.' : pick === 'closed' ? 'New orders for today are blocked and customers see the reopening time.' : 'The store takes same-day orders again.'}
        actionLabel="Switch mode" actionVariant="primary" cancelLabel="Keep current"
        onAction={() => pick && set.mutate({ mode: pick }, {
          onSuccess: () => { setPick(null); toast('success', `Service mode is now ${pick}.`); },
          onError: (e) => { setPick(null); toast('error', e.message); },
        })} />
    </VStack>
  );
}
