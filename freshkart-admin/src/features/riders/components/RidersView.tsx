'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useState } from 'react';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { CheckCircleIcon, ExclamationTriangleIcon, PlusIcon, TruckIcon, UsersIcon } from '@heroicons/react/24/outline';
import { KpiTile } from '@/ui/admin/KpiTile';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { TableScroll } from '@/ui/admin/DataTable';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { useRiderBoard, type RiderRow } from '../queries';

type Filter = 'all' | 'busy' | 'free';

export function RidersView() {
  useRealtimeInvalidate('orders', [['rider-board']]);
  const q = useRiderBoard();
  const [filter, setFilter] = useState<Filter>('all');
  const all = q.data ?? [];
  const busy = all.filter((r) => r.now).length;
  const rows = all.filter((r) => filter === 'all' || (filter === 'busy') === !!r.now);

  return (
    <VStack gap={3}>
      <PageHeader title="Delivery partners" subtitle={q.data ? `${all.length} partners · ${busy} on delivery now` : 'Who is out, who is free, and how each partner is doing'}
        filters={
          <HStack wrap="wrap">
            <SegmentedControl label="Filter partners" value={filter} onChange={(v) => setFilter(v as Filter)}>
              <SegmentedControlItem value="all" label={`All (${all.length})`} />
              <SegmentedControlItem value="busy" label={`On delivery (${busy})`} />
              <SegmentedControlItem value="free" label={`Free (${all.length - busy})`} />
            </SegmentedControl>
          </HStack>
        }>
        <Button variant="primary" label="Add partner" icon={<Icon icon={PlusIcon} />} isDisabled tooltip={NOT_CONNECTED} />
      </PageHeader>
      <Grid columns={{ minWidth: 150, max: 3 }} gap={2}>
        <KpiTile loading={q.isPending} icon={UsersIcon} label="Partners" value={String(all.length)} hint={`${all.length - busy} free now`} />
        <KpiTile loading={q.isPending} icon={TruckIcon} label="On delivery now" value={String(busy)} tone={busy ? 'accent' : 'neutral'} />
        <KpiTile loading={q.isPending} icon={CheckCircleIcon} label="Delivered today" value={String(all.reduce((n, r) => n + r.today, 0))} />
      </Grid>
      <Card padding={0}>
        {q.isPending ? (
          <VStack gap={1.5} padding={2}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>
        ) : q.error ? (
          <EmptyState icon={<Icon icon={ExclamationTriangleIcon} color="warning" />} title="We could not load delivery partners" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => q.refetch()} />} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Icon icon={TruckIcon} color="secondary" />} title="No delivery partners" description={all.length ? 'No partner matches this filter.' : 'Partners will show up here once they are added.'} />
        ) : (
          <TableScroll columns={8} label="Delivery partners">
            <Table>
              <TableHeader>
                <TableRow>{['Partner', 'Status', 'Now', 'Today', 'Rating', 'Deliveries'].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}</TableRow>
              </TableHeader>
              <TableBody>{rows.map((r) => <Row key={r.id} r={r} />)}</TableBody>
            </Table>
          </TableScroll>
        )}
      </Card>
      <Grid columns={{ minWidth: 320, max: 2 }} gap={2} align="start">
        <Card>
          <VStack gap={1.5}>
            <Heading level={2}>Add delivery partner</Heading>
            {['Full name', 'Mobile number', 'Vehicle', 'Vehicle number'].map((l) => (
              <TextInput key={l} label={l} value="" isDisabled disabledMessage={NOT_CONNECTED} />
            ))}
            <Button label="Send invite" width="100%" isDisabled tooltip={NOT_CONNECTED} />
            <NotConnectedNote what="Adding delivery partners" />
          </VStack>
        </Card>
        <Card variant="muted">
          <VStack gap={1}>
            <Heading level={2}>Not tracked yet</Heading>
            <Text type="supporting">On-time rate, cash held, earnings, shift status and licence checks are not recorded yet, so they are not shown.</Text>
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}

const Row = ({ r }: { r: RiderRow }) => (
  <TableRow>
    <TableCell>
      <HStack gap={1.5} vAlign="center">
        <Avatar name={r.name} size="sm" tooltip={false} />
        <StackItem size="fill"><VStack>
          <Text weight="semibold" maxLines={1}>{r.name}</Text>
          <Text type="supporting" maxLines={1}>{[r.vehicle, r.phone].filter(Boolean).join(' · ') || '–'}</Text>
        </VStack></StackItem>
      </HStack>
    </TableCell>
    <TableCell><StatusBadge tone={r.now ? 'success' : 'neutral'}>{r.now ? 'On delivery' : 'Free'}</StatusBadge></TableCell>
    <TableCell>{r.now ?? '–'}</TableCell>
    <TableCell><Text hasTabularNumbers>{r.today}</Text></TableCell>
    <TableCell><Text hasTabularNumbers>{r.rating ? r.rating.toFixed(1) : '–'}</Text></TableCell>
    <TableCell><Text hasTabularNumbers>{r.deliveries}</Text></TableCell>
  </TableRow>
);
