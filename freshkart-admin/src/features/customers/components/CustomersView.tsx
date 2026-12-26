'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { inr, when } from '@/lib/format';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { StackItem } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowDownTrayIcon, ExclamationTriangleIcon } from '@heroicons/react/20/solid';
import { ArrowPathIcon, ShoppingBagIcon, UserIcon, UsersIcon } from '@heroicons/react/24/outline';
import { KpiTile } from '@/ui/admin/KpiTile';
import { DataTable } from '@/ui/admin/DataTable';
import { DisabledField } from '@/ui/admin/DisabledField';
import { FilterBar } from '@/ui/admin/FilterBar';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { SidePanel } from '@/ui/admin/SidePanel';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { CUSTOMER_LIMIT, SEGMENT_TEXT, useCustomers, type Customer, type Segment } from '../queries';

const SEGMENTS: Segment[] = ['New', 'Repeat', 'VIP', 'At risk'];
const TONE: Record<Segment, Tone> = { New: 'info', Repeat: 'success', VIP: 'warning', 'At risk': 'danger' };

// Astryx Avatar derives the initials from this name (first letters of the first and last words).
const CustomerAvatar = ({ c, big }: { c: Customer; big?: boolean }) => <Avatar name={c.name || c.email || '?'} size={big ? 48 : 32} tooltip={false} />;

const columns: ColumnDef<Customer, any>[] = [
  { id: 'name', header: 'Customer', accessorFn: (c) => c.name ?? '', cell: ({ row: { original: c } }) => (
    <HStack gap={1.5} vAlign="center"><CustomerAvatar c={c} /><StackItem size="fill"><VStack gap={0}><Text weight="bold" maxLines={1}>{c.name || 'No name'}</Text><Text type="supporting" maxLines={1}>{c.phone || c.email || '–'}</Text></VStack></StackItem></HStack>
  ) },
  { accessorKey: 'orders', header: 'Orders', cell: (c) => <Text hasTabularNumbers>{c.getValue()}</Text> },
  { accessorKey: 'spent', header: 'Lifetime value', cell: (c) => <Text weight="bold" hasTabularNumbers>{inr(c.getValue())}</Text> },
  { accessorKey: 'last', header: 'Last order', cell: (c) => (c.getValue() ? when(c.getValue()) : '–') },
  { accessorKey: 'wallet', header: 'Wallet', cell: (c) => <Text hasTabularNumbers>{inr(c.getValue())}</Text> },
  { accessorKey: 'segment', header: 'Segment', cell: (c) => <StatusBadge tone={TONE[c.getValue() as Segment]}>{c.getValue()}</StatusBadge> },
];

export function CustomersView() {
  const { data, isPending, error, refetch } = useCustomers();
  const [q, setQ] = useState('');
  const [seg, setSeg] = useState<Segment | null>(null);
  const [sel, setSel] = useState<string | null>(null);

  const all = useMemo(() => data?.customers ?? [], [data]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter((c) => (!seg || c.segment === seg) && (!t || [c.name, c.phone, c.email].some((v) => v?.toLowerCase().includes(t))));
  }, [all, q, seg]);
  const picked = all.find((c) => c.user_id === sel) ?? null;

  const buyers = all.filter((c) => c.orders > 0);
  const recent = all.filter((c) => c.last && Date.now() - new Date(c.last).getTime() <= 30 * 864e5).length;
  const repeat = buyers.length ? Math.round((buyers.filter((c) => c.orders >= 2).length / buyers.length) * 100) : null;
  const count = (n: number) => (isPending ? '' : ` · ${n}`);

  if (error) return (
    <VStack gap={2}>
      <PageHeader title="Customers" />
      <EmptyState icon={<Icon icon={ExclamationTriangleIcon} color="warning" />} title="We could not load customers" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => refetch()} />} />
    </VStack>
  );

  return (
    <VStack gap={3}>
      <PageHeader title="Customers" subtitle="Who orders, how often, and what they spend"
        filters={
          <FilterBar search={q} onSearch={setQ} placeholder="Search name, phone or email">
            {/* Toggle buttons, not a SegmentedControl: clicking the active segment again clears it. */}
            <Button size="sm" variant={!seg ? 'primary' : 'secondary'} label={`All${count(all.length)}`} onClick={() => setSeg(null)} />
            {SEGMENTS.map((s) => <Button key={s} size="sm" variant={seg === s ? 'primary' : 'secondary'} label={`${s}${count(all.filter((c) => c.segment === s).length)}`} onClick={() => setSeg(seg === s ? null : s)} />)}
          </FilterBar>
        }>
        <Button variant="secondary" icon={<Icon icon={ArrowDownTrayIcon} />} label="Export" isDisabled tooltip={NOT_CONNECTED} />
      </PageHeader>
      <Grid columns={{ minWidth: 150, repeat: 'fit' }} gap={2} aria-label="Customer summary">
        <KpiTile loading={isPending} icon={UsersIcon} label="Customers" value={data ? data.total.toLocaleString('en-IN') : '–'} hint={`${buyers.length} have ordered`} />
        <KpiTile loading={isPending} icon={ShoppingBagIcon} label="Ordered in 30 days" value={String(recent)} />
        <KpiTile loading={isPending} icon={ArrowPathIcon} label="Repeat rate" value={repeat === null ? '–' : `${repeat}%`} hint="Buyers with 2 or more orders" />
      </Grid>
      <Text type="supporting" as="p">
        {SEGMENT_TEXT}
        {data?.capped && ` Showing the newest ${CUSTOMER_LIMIT} of ${data.total.toLocaleString('en-IN')} customers; counts and segments cover these only.`}
        {data?.ordersCapped && ' Order history is capped at 1,000 orders, so very active customers may be undercounted.'}
      </Text>
      <DataTable columns={columns} data={rows} getRowId={(c) => c.user_id} loading={isPending} onRowClick={(c) => setSel(c.user_id)} label="Customers" minColumns={8}
        emptyTitle={all.length ? 'No customers match' : 'No customers yet'} emptyMessage={all.length ? 'Try a different search or segment.' : 'Customers appear here after they sign up.'} />
      {/* Details open in the side panel (like Orders), so the table keeps the full width at 1280px and on a phone. */}
      {picked && (
        <SidePanel open icon={UserIcon} title={picked.name || 'Customer'} subtitle={picked.phone || picked.email || undefined} onClose={() => setSel(null)}>
          <VStack as="aside" aria-label="Customer details" gap={2}>
          <HStack gap={1.5} vAlign="center">
            <CustomerAvatar c={picked} big />
            <VStack gap={0.5}>
              <Text type="supporting">{`Customer since ${new Date(picked.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}${picked.email ? ` · ${picked.email}` : ''}`}</Text>
              {picked.phone && <Text type="supporting">{picked.phone}</Text>}
            </VStack>
          </HStack>
          <Grid columns={3} gap={1}>
            {([[picked.orders, 'orders'], [picked.orders ? inr(picked.avg) : '–', 'avg order'], [picked.refunds, 'refunds']] as const).map(([v, l]) => (
              <Card key={l} variant="muted" padding={1.5}>
                <VStack gap={0} hAlign="center"><Text type="large" weight="semibold" hasTabularNumbers>{v}</Text><Text type="supporting">{l}</Text></VStack>
              </Card>
            ))}
          </Grid>
          <VStack gap={0.5}>
            <Text type="label">Recent orders</Text>
            {picked.recent.length === 0 ? <Text type="supporting">No orders yet.</Text> : (
              <List density="compact" edge="flush" hasDividers>
                {picked.recent.map((o) => (
                  <ListItem key={o.id} label={<Text weight="semibold" color="accent">{o.public_id}</Text>} description={`${when(o.placed_at)} · ${o.status.replace(/_/g, ' ')}`}
                    endContent={<Text hasTabularNumbers>{inr(o.total_paise)}</Text>} />
                ))}
              </List>
            )}
          </VStack>
          <Divider />
          <VStack gap={1}>
            <DisabledField label="Add store credit" prefix="₹" value="" />
            <NotConnectedNote what="Store credit" />
          </VStack>
          <Switch label="Block ordering" description="For fraud or abuse only." value={false} onChange={() => {}} isDisabled disabledMessage={NOT_CONNECTED}
            labelPosition="start" labelSpacing="spread" width="100%" />
          <NotConnectedNote what="Blocking an account" />
          <Button variant="secondary" size="sm" label="View all orders" href="/orders/" as={Link} />
          </VStack>
        </SidePanel>
      )}
    </VStack>
  );
}
