'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useState } from 'react';
import { inr, when } from '@/lib/format';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { CheckIcon, ExclamationTriangleIcon } from '@heroicons/react/20/solid';
import { ArrowUturnLeftIcon, ClockIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { KpiTile } from '@/ui/admin/KpiTile';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { TableScroll } from '@/ui/admin/DataTable';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useItemRefundList, useRefundOrders, type RefundOrder } from '../queries';

const TABS = [
  { id: 'pending', label: 'Refund pending', short: 'Pending', match: (o: RefundOrder) => o.payment_status === 'refund_pending' },
  { id: 'refunded', label: 'Refunded', short: 'Refunded', match: (o: RefundOrder) => o.payment_status === 'refunded' },
  { id: 'cancelled', label: 'Cancelled', short: 'Cancelled', match: (o: RefundOrder) => o.status === 'cancelled' },
] as const;
type TabId = (typeof TABS)[number]['id'];
const PAY: Record<string, [string, Tone]> = { refund_pending: ['Refund pending', 'warning'], refunded: ['Refunded', 'success'] };
// refund_error: Razorpay refused the refund outright, so the sweep stopped retrying and a person has to refund it.
const badge = (o: RefundOrder): [string, Tone] => o.refund_error && o.payment_status === 'refund_pending' ? ['Refund by hand', 'danger'] : PAY[o.payment_status] ?? [o.status === 'cancelled' ? (o.payment_status === 'cod_due' ? 'No payment was taken' : 'Cancelled') : o.payment_status, 'neutral'];
const customer = (a: unknown) => (a && typeof a === 'object' && 'name' in a && typeof a.name === 'string' ? a.name : '–');
const TILE: Record<TabId, [typeof ClockIcon, 'warning' | 'accent' | 'neutral']> = { pending: [ClockIcon, 'warning'], refunded: [ArrowUturnLeftIcon, 'accent'], cancelled: [XCircleIcon, 'neutral'] };
const HEADS = ['Order', 'Customer', 'Reason', 'Amount', 'Status', 'Placed'];
const ITEM_HEADS = ['Order', 'Item', 'Reason', 'Amount', 'To', 'Status', 'When'];
const ITEM_STATUS: Record<string, [string, Tone]> = { pending: ['Pending', 'warning'], processed: ['Refunded', 'success'], failed: ['Failed', 'danger'] };

export function RefundsView() {
  useRealtimeInvalidate('orders', [['refund-orders']]);
  const q = useRefundOrders();
  const items = useItemRefundList();
  const [tab, setTab] = useState<TabId>('pending');
  const [selId, setSelId] = useState<string | null>(null);
  const all = q.data ?? [];
  const rows = all.filter(TABS.find((t) => t.id === tab)!.match);
  const sel = rows.find((o) => o.id === selId) ?? null;

  return (
    <VStack gap={3}>
      <PageHeader title="Refunds & returns" subtitle="Cancelled orders and orders with a refund status. Customer refund requests are not recorded yet." />
      <Grid aria-label="Refund summary" columns={{ minWidth: 150, repeat: 'fit' }} gap={2}>
        {TABS.map((t) => {
          const m = all.filter(t.match);
          return <KpiTile key={t.id} icon={TILE[t.id][0]} tone={m.length ? TILE[t.id][1] : 'neutral'} loading={q.isPending} label={t.label} value={q.data ? String(m.length) : '–'} hint={q.data ? inr(m.reduce((s, o) => s + o.total_paise, 0)) : '–'} />;
        })}
      </Grid>
      <SegmentedControl label="Filter" value={tab} onChange={(v) => setTab(v as TabId)}>
        {TABS.map((t) => <SegmentedControlItem key={t.id} value={t.id} label={t.short} />)}
      </SegmentedControl>
      <HStack gap={2} wrap="wrap" vAlign="start">
        <StackItem size="fill">
          <Card padding={0}>
            {q.isPending ? (
              <VStack gap={1.5} padding={2}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>
            ) : q.error ? (
              <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load refunds" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => q.refetch()} />} />
            ) : rows.length === 0 ? (
              <EmptyState title="Nothing here" description="No orders match this queue." />
            ) : (
              <TableScroll columns={8} label="Refund queue">
              <Table hasHover>
                <TableHeader>
                  <TableRow>{HEADS.map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}</TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((o) => {
                    const [label, tone] = badge(o);
                    return (
                      <TableRow key={o.id} aria-selected={o.id === selId}>
                        <TableCell><Button variant={o.id === selId ? 'secondary' : 'ghost'} size="sm" label={o.public_id} onClick={() => setSelId(o.id)} /></TableCell>
                        <TableCell>{customer(o.address)}</TableCell>
                        <TableCell>{o.cancel_reason ?? '–'}</TableCell>
                        <TableCell><Text weight="bold" hasTabularNumbers>{inr(o.total_paise)}</Text></TableCell>
                        <TableCell><StatusBadge tone={tone}>{label}</StatusBadge></TableCell>
                        <TableCell>{when(o.placed_at)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              </TableScroll>
            )}
          </Card>
        </StackItem>
        {sel && (
          <Card width={360}>
            <VStack as="aside" aria-label="Review refund" gap={2}>
              <HStack gap={1} vAlign="start" hAlign="between">
                <VStack gap={0.5}>
                  <Heading level={2}>{`${sel.public_id} · ${customer(sel.address)}`}</Heading>
                  <Text type="supporting">{`Placed ${when(sel.placed_at)} · ${sel.payment_method.toUpperCase()}`}</Text>
                </VStack>
                <StatusBadge tone={badge(sel)[1]}>{badge(sel)[0]}</StatusBadge>
              </HStack>
              <Card variant="muted" padding={1.5}><Text>{sel.cancel_reason ? `“${sel.cancel_reason}”` : 'No reason recorded.'}</Text></Card>
              {sel.refund_error && sel.payment_status === 'refund_pending' && <Banner status="error" title={sel.refund_error} />}
              <Divider />
              <HStack hAlign="between" vAlign="end">
                <Text type="large" weight="semibold">Order total</Text>
                <Text type="display-3" hasTabularNumbers>{inr(sel.total_paise)}</Text>
              </HStack>
              <HStack gap={1.5}>
                <Button variant="destructive" label="Reject" isDisabled tooltip={NOT_CONNECTED} />
                <StackItem size="fill"><Button variant="primary" width="100%" icon={<Icon icon={CheckIcon} />} label="Approve refund" isDisabled tooltip={NOT_CONNECTED} /></StackItem>
              </HStack>
              <NotConnectedNote what="Approving, rejecting and issuing refunds" />
            </VStack>
          </Card>
        )}
      </HStack>
      <Card padding={0}>
        <VStack gap={1}>
          <VStack gap={0.5} padding={2} paddingBlockEnd={0}>
            <Heading level={2}>Item refunds</Heading>
            <Text type="supporting">Missing or damaged items refunded from a delivered order in Orders.</Text>
          </VStack>
          {items.isPending ? (
            <VStack gap={1.5} padding={2}>{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>
          ) : items.error ? (
            <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load item refunds" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => items.refetch()} />} />
          ) : items.data.length === 0 ? (
            <EmptyState title="No item refunds yet" description="Refund an item from a delivered order’s panel in Orders." />
          ) : (
            <TableScroll columns={9} label="Item refunds">
            <Table>
              <TableHeader>
                <TableRow>{ITEM_HEADS.map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}</TableRow>
              </TableHeader>
              <TableBody>
                {items.data.map((r) => {
                  const [label, tone] = ITEM_STATUS[r.status] ?? [r.status, 'neutral'];
                  return (
                    <TableRow key={r.id}>
                      <TableCell><Text weight="bold" color="accent">{r.orders?.public_id ?? '–'}</Text></TableCell>
                      <TableCell>{`${r.order_items?.name ?? '–'} × ${r.qty}`}</TableCell>
                      <TableCell>{r.reason}</TableCell>
                      <TableCell><Text weight="bold" hasTabularNumbers>{inr(r.amount_paise)}</Text></TableCell>
                      <TableCell>{r.destination === 'wallet' ? 'Wallet' : 'Original payment'}</TableCell>
                      <TableCell><StatusBadge tone={tone}>{label}</StatusBadge></TableCell>
                      <TableCell>{when(r.created_at)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </TableScroll>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
