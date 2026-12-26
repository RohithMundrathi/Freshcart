'use client';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { CheckIcon, TruckIcon } from '@heroicons/react/20/solid';
import { inr } from '@/lib/format';
import { ScrollTable } from '@/ui/admin/ScrollTable';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { useToast } from '@/ui/admin/Providers';
import { useAdvanceOrder } from '../mutations';
import type { OrderRow } from '../queries';

const COLUMNS = [
  { status: 'placed', title: 'New', empty: 'No new orders. They appear here the moment a customer orders.', action: 'Accept' },
  { status: 'confirmed', title: 'Accepted', empty: 'Accepted orders wait here to be packed.', action: 'Mark packed' },
  { status: 'packed', title: 'Packed', empty: 'Nothing is waiting for a rider.', action: 'Hand to rider' },
  { status: 'out_for_delivery', title: 'Out for delivery', empty: 'Nothing is on the road.', action: 'Mark delivered' },
  { status: 'delivered', title: 'Delivered', empty: 'Nothing delivered yet.', action: '' },
] as const;
const DELIVERED_SHOWN = 8; // the board is for work in progress; the table has the full history
const COLUMN_MIN = 220; // px per column before the board scrolls sideways

type Addr = { name?: string; city?: string };
const who = (o: OrderRow) => (o.address && typeof o.address === 'object' && !Array.isArray(o.address) ? (o.address as Addr).name : undefined) ?? 'Customer';
const items = (o: OrderRow) => o.order_items.reduce((n, i) => n + i.qty, 0);
const mins = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
const age = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);

/** One order as a card, with the one action that moves it to the next column. Handing to a rider needs a rider, so it opens the order. */
function OrderCard({ o, column, riderName, canEdit, onOpen }: { o: OrderRow; column: (typeof COLUMNS)[number]; riderName?: string; canEdit: boolean; onOpen: (o: OrderRow) => void }) {
  const advance = useAdvanceOrder();
  const toast = useToast();
  const waiting = mins(o.placed_at);
  const awaitingPayment = o.payment_status === 'pending';
  const late = (o.status === 'placed' && waiting >= 10) || (o.status === 'packed' && waiting >= 45);
  const go = () => (o.status === 'packed'
    ? onOpen(o)
    : advance.mutate({ orderId: o.id }, {
      onSuccess: (r) => toast('success', `${r.public_id} moved to ${COLUMNS.find((c) => c.status === r.status)?.title.toLowerCase() ?? r.status}.`),
      onError: (e) => toast('error', e.message),
    }));

  return (
    <Card padding={1.5} variant={o.status === 'placed' ? 'yellow' : 'default'}>
      <VStack gap={1}>
        <HStack gap={1} vAlign="center" hAlign="between" wrap="wrap">
          <Text weight="bold" textWrap="nowrap">{o.public_id}</Text>
          {o.status === 'placed' ? <StatusBadge tone="warning">New</StatusBadge> : null}
          {late ? <StatusBadge tone="danger">{`Waiting ${age(waiting)}`}</StatusBadge> : <Text type="supporting">{`${age(waiting)} ago`}</Text>}
        </HStack>
        <VStack gap={0}>
          <Text weight="semibold">{who(o)}</Text>
          <Text type="supporting">{`${items(o)} item${items(o) === 1 ? '' : 's'} · ${o.slot_label}`}</Text>
          {o.rider_id ? <Text type="supporting">{`Rider: ${riderName ?? '–'}`}</Text> : null}
        </VStack>
        <HStack gap={1} vAlign="center" hAlign="between">
          <Text weight="bold" hasTabularNumbers>{inr(o.total_paise)}</Text>
          <Text type="supporting">{o.payment_method.toUpperCase()}{awaitingPayment ? ' · unpaid' : ''}</Text>
        </HStack>
        <HStack gap={1} wrap="wrap">
          {canEdit && column.action ? (
            <StackItem size="fill">
              <Button variant="primary" size="sm" width="100%" label={column.action} isLoading={advance.isPending} isDisabled={awaitingPayment}
                tooltip={awaitingPayment ? 'Waiting for the customer’s payment' : undefined}
                icon={<Icon icon={o.status === 'packed' ? TruckIcon : CheckIcon} />} onClick={go} />
            </StackItem>
          ) : null}
          <Button variant="secondary" size="sm" label="View" onClick={() => onOpen(o)} />
        </HStack>
      </VStack>
    </Card>
  );
}

/** Orders as a board: New, Accepted, Packed, Out for delivery, Delivered. Accepting a card moves it to the next column at once. */
export function OrderBoard({ rows, loading, riderName, canEdit, onOpen }: { rows: OrderRow[]; loading: boolean; riderName: Map<string, string>; canEdit: boolean; onOpen: (o: OrderRow) => void }) {
  return (
    <ScrollTable columns={COLUMNS.length} min={COLUMN_MIN}>
      <Grid columns={COLUMNS.length} gap={2} align="start">
        {COLUMNS.map((c) => {
          // Oldest first where work is waiting, newest first for the delivered history.
          const all = rows.filter((o) => o.status === c.status).sort((a, b) => (c.status === 'delivered' ? b.placed_at.localeCompare(a.placed_at) : a.placed_at.localeCompare(b.placed_at)));
          const shown = c.status === 'delivered' ? all.slice(0, DELIVERED_SHOWN) : all;
          return (
            <VStack key={c.status} gap={1.5} as="section" aria-label={c.title}>
              <HStack gap={1} vAlign="center">
                <Heading level={2}>{c.title}</Heading>
                {loading ? null : <Badge variant={c.status === 'placed' && all.length ? 'warning' : 'neutral'} label={String(all.length)} />}
              </HStack>
              {loading ? <Skeleton height={120} /> : shown.length === 0 ? <Text type="supporting">{c.empty}</Text>
                : shown.map((o) => <OrderCard key={o.id} o={o} column={c} canEdit={canEdit} riderName={o.rider_id ? riderName.get(o.rider_id) : undefined} onOpen={onOpen} />)}
            </VStack>
          );
        })}
      </Grid>
    </ScrollTable>
  );
}
