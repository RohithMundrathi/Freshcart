'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useCan } from '@/ui/admin/RoleProvider';
import type { ColumnDef } from '@tanstack/react-table';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { inr, when } from '@/lib/format';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Step, Stepper } from '@astryxdesign/core/Stepper';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowDownTrayIcon, CheckIcon, PhoneIcon, ReceiptPercentIcon } from '@heroicons/react/20/solid';
import { DataTable } from '@/ui/admin/DataTable';
import { FilterBar } from '@/ui/admin/FilterBar';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { SidePanel } from '@/ui/admin/SidePanel';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useAdvanceOrder, useCancelOrder } from '../mutations';
import { ORDER_STATUSES, useItemRefunds, useOrderItems, useOrders, useRiders, type OrderRow } from '../queries';
import { RefundItemDialog } from './RefundItemDialog';

const LABEL: Record<string, string> = { placed: 'Placed', confirmed: 'Confirmed', packed: 'Packed', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
const NEXT_LABEL: Record<string, string> = { confirmed: 'Confirm order', packed: 'Mark packed', out_for_delivery: 'Hand to rider', delivered: 'Mark delivered' };
const TONE: Record<string, Tone> = { placed: 'warning', confirmed: 'warning', packed: 'warning', out_for_delivery: 'info', delivered: 'success', cancelled: 'danger' };
const STEPS = ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered'];
const DASH = '–';
const BOARD_PAGE = 10; // cards per board column before "Show more"
const REFUND_STATUS: Record<string, [string, Tone]> = { pending: ['Pending', 'warning'], processed: ['Refunded', 'success'], failed: ['Failed', 'danger'] };
const DAY = 86_400_000;
const DATES = [{ value: 'all', label: 'All dates' }, { value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' }, { value: '7d', label: 'Last 7 days' }];

type Addr = { name?: string; line1?: string; line2?: string; city?: string; pincode?: string; phone?: string };
const addr = (o: OrderRow) => (o.address && typeof o.address === 'object' && !Array.isArray(o.address) ? (o.address as Addr) : {});
const itemCount = (o: OrderRow) => o.order_items.reduce((n, i) => n + i.qty, 0);

function inDate(iso: string, key: string) {
  const t = new Date(iso).getTime();
  const start = new Date().setHours(0, 0, 0, 0);
  if (key === 'today') return t >= start;
  if (key === 'yesterday') return t >= start - DAY && t < start;
  if (key === '7d') return t >= start - 6 * DAY;
  return true;
}

/** Two-line table cell: main value over a supporting line. */
const Stacked = ({ main, sub, strong }: { main: string; sub: string; strong?: boolean }) => (
  <VStack gap={0}><Text weight={strong ? 'semibold' : undefined}>{main}</Text><Text type="supporting">{sub}</Text></VStack>
);

export function OrdersView() {
  useRealtimeInvalidate('orders', [['orders']]);
  const orders = useOrders();
  const riders = useRiders();
  // ?q=FK-…&open=<id> (the Support inbox links here) prefills the search and opens that order.
  const params = useSearchParams();
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const [status, setStatus] = useState('all');
  const [date, setDate] = useState('all');
  const [slot, setSlot] = useState('all');
  const [pay, setPay] = useState('all');
  const [openId, setOpenId] = useState<string | null>(() => params.get('open'));
  // Table, or a board with one column per status (the columns replace the status tabs).
  const [view, setView] = useState<'table' | 'board'>('table');
  // A later link while already on Orders (the new-order toast's View) opens that order too.
  useEffect(() => {
    const open = params.get('open');
    if (!open) return;
    setOpenId(open);
    setSearch(params.get('q') ?? '');
  }, [params]);

  const riderName = useMemo(() => new Map((riders.data ?? []).map((r) => [r.id, r.name])), [riders.data]);
  const all = orders.data ?? [];
  const slots = useMemo(() => [...new Set(all.map((o) => o.slot_label))].sort(), [all]);
  const payments = useMemo(() => [...new Set(all.map((o) => o.payment_method))].sort(), [all]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    for (const o of all) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [all]);

  const q = search.trim().toLowerCase();
  // Every filter but status: the board shows all statuses side by side, the table narrows by the status tab too.
  const filtered = useMemo(() => all.filter((o) => {
    const a = addr(o);
    return inDate(o.placed_at, date) && (slot === 'all' || o.slot_label === slot) && (pay === 'all' || o.payment_method === pay)
      && (!q || o.public_id.toLowerCase().includes(q) || o.order_number.includes(q) || (a.name ?? '').toLowerCase().includes(q) || (a.phone ?? '').includes(q));
  }), [all, date, slot, pay, q]);
  const rows = useMemo(() => (status === 'all' ? filtered : filtered.filter((o) => o.status === status)), [filtered, status]);

  const columns = useMemo<ColumnDef<OrderRow, any>[]>(() => [
    { accessorKey: 'public_id', header: 'Order', cell: (c) => <Text weight="bold" color="accent" textWrap="nowrap">{c.getValue()}</Text> },
    { id: 'customer', header: 'Customer', accessorFn: (o) => addr(o).name ?? DASH, cell: ({ row: { original: o } }) => <Stacked strong main={addr(o).name ?? DASH} sub={addr(o).city ?? ''} /> },
    { id: 'items', header: 'Items', accessorFn: itemCount, cell: (c) => <Text hasTabularNumbers>{c.getValue()}</Text> },
    { id: 'slot', header: 'Slot', accessorFn: (o) => o.slot_label, cell: ({ row: { original: o } }) => <Stacked main={o.slot_label} sub={o.slot_date} /> },
    { accessorKey: 'total_paise', header: 'Total', cell: (c) => <Text weight="bold" hasTabularNumbers>{inr(c.getValue())}</Text> },
    { accessorKey: 'payment_method', header: 'Payment', cell: (c) => <Text>{String(c.getValue()).toUpperCase()}</Text> },
    { accessorKey: 'status', header: 'Status', cell: (c) => <StatusBadge tone={TONE[c.getValue()] ?? 'neutral'}>{LABEL[c.getValue()] ?? c.getValue()}</StatusBadge> },
    { id: 'rider', header: 'Rider', accessorFn: (o) => (o.rider_id ? riderName.get(o.rider_id) ?? DASH : 'Unassigned'), cell: (c) => <Text>{c.getValue()}</Text> },
  ], [riderName]);

  const open = all.find((o) => o.id === openId) ?? null;
  const tabs = [{ value: 'all', label: 'All', count: counts.all }, ...ORDER_STATUSES.map((s) => ({ value: s, label: LABEL[s], count: counts[s] ?? 0 }))];

  return (
    <VStack gap={2}>
      <PageHeader title="Orders" subtitle={orders.data ? `${rows.length} of ${all.length} recent orders` : undefined}>
        <HStack gap={1} wrap="wrap">
          <SegmentedControl label="Orders view" size="sm" value={view} onChange={(v) => setView(v as 'table' | 'board')}>
            <SegmentedControlItem value="table" label="Table" />
            <SegmentedControlItem value="board" label="Board" />
          </SegmentedControl>
          <Button variant="secondary" size="sm" icon={<Icon icon={ArrowDownTrayIcon} />} label="Export CSV" isDisabled tooltip={NOT_CONNECTED} />
          <Button variant="secondary" size="sm" icon={<Icon icon={ReceiptPercentIcon} />} label="Print packing slips" isDisabled tooltip={NOT_CONNECTED} />
        </HStack>
      </PageHeader>
      <NotConnectedNote what="Export and packing slips are" />

      <VStack gap={1.5}>
        {view === 'table' && (
          <TabList value={status} onChange={setStatus} hasDivider>
            {tabs.map((t) => <Tab key={t.value} value={t.value} label={t.label} endContent={<Badge variant="neutral" label={String(t.count)} />} />)}
          </TabList>
        )}
        <FilterBar search={search} onSearch={setSearch} placeholder="Search order, customer or phone">
          <Selector label="Date" size="sm" options={DATES} value={date} onChange={setDate} />
          <Selector label="Slot" size="sm" options={[{ value: 'all', label: 'All slots' }, ...slots]} value={slot} onChange={setSlot} />
          <Selector label="Payment" size="sm" options={[{ value: 'all', label: 'All' }, ...payments.map((p) => ({ value: p, label: p.toUpperCase() }))]} value={pay} onChange={setPay} />
        </FilterBar>
      </VStack>

      {view === 'table' ? (
        <DataTable columns={columns} data={rows} getRowId={(o) => o.id} loading={orders.isPending}
          error={orders.error ? 'Check your connection and try again.' : null} onRetry={() => orders.refetch()}
          emptyTitle="No orders match" emptyMessage="Try another status, date or search." onRowClick={(o) => setOpenId(o.id)} />
      ) : (
        <OrdersBoard orders={filtered} loading={orders.isPending} failed={!!orders.error} onRetry={() => orders.refetch()}
          riderName={riderName} riders={riders.data ?? []} onOpen={setOpenId} />
      )}
      <OrderPanel order={open} riderName={open?.rider_id ? riderName.get(open.rider_id) : undefined} onClose={() => setOpenId(null)} />
    </VStack>
  );
}

/** Board: one column per status, each order a card that opens the same side panel as a table row. */
function OrdersBoard({ orders, loading, failed, onRetry, riderName, riders, onOpen }: {
  orders: OrderRow[]; loading: boolean; failed: boolean; onRetry: () => void; riderName: Map<string, string>; riders: { id: string; name: string }[]; onOpen: (id: string) => void;
}) {
  // Each column draws a page of cards at a time; "Show more" adds the next page.
  const [shown, setShown] = useState<Record<string, number>>({});
  if (failed) return <EmptyState title="Could not load orders" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={onRetry} />} />;
  return (
    <ScrollableArea axis="inline" label="Orders by status">
      <HStack gap={1.5} vAlign="start">
        {ORDER_STATUSES.map((s) => {
          const list = orders.filter((o) => o.status === s);
          const limit = shown[s] ?? BOARD_PAGE;
          return (
            <Card key={s} variant="muted" padding={1.5} width={288}>
              <VStack gap={1}>
                <HStack gap={1} vAlign="center" justify="between">
                  <StatusBadge tone={TONE[s] ?? 'neutral'}>{LABEL[s] ?? s}</StatusBadge>
                  <Badge variant="neutral" label={loading ? DASH : String(list.length)} />
                </HStack>
                {loading
                  ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={72} index={i} />)
                  : list.length === 0
                    ? <Text type="supporting">No orders</Text>
                    : list.slice(0, limit).map((o) => (
                      <BoardCard key={o.id} order={o} riderName={o.rider_id ? riderName.get(o.rider_id) : undefined} riders={riders} onOpen={onOpen} />
                    ))}
                {!loading && list.length > limit && (
                  <Button variant="secondary" size="sm" width="100%" label={`Show ${Math.min(BOARD_PAGE, list.length - limit)} more (${list.length - limit} left)`}
                    onClick={() => setShown((m) => ({ ...m, [s]: limit + BOARD_PAGE }))} />
                )}
              </VStack>
            </Card>
          );
        })}
      </HStack>
    </ScrollableArea>
  );
}

/** A board card: the next step is one button on the card; the card itself opens the full order panel. */
function BoardCard({ order: o, riderName, riders, onOpen }: { order: OrderRow; riderName?: string; riders: { id: string; name: string }[]; onOpen: (id: string) => void }) {
  const toast = useToast();
  const canEdit = useCan('orders');
  const advance = useAdvanceOrder();
  const [rider, setRider] = useState('');
  const step = STEPS.indexOf(o.status);
  const next = step >= 0 && step < STEPS.length - 1 ? STEPS[step + 1] : null;
  const needsRider = next === 'out_for_delivery' && !o.rider_id;
  const awaitingPayment = o.payment_status === 'pending';
  const items = itemCount(o);
  return (
    <ClickableCard label={`Order ${o.public_id}`} padding={1.5} elevation="low" onClick={() => onOpen(o.id)}>
      <VStack gap={1}>
        <VStack gap={0.5}>
          <HStack gap={1} justify="between">
            <Text weight="bold" color="accent" textWrap="nowrap">{o.public_id}</Text>
            <Text weight="bold" hasTabularNumbers>{inr(o.total_paise)}</Text>
          </HStack>
          <Text weight="semibold">{addr(o).name ?? DASH}</Text>
          <Text type="supporting">{`${o.slot_label} · ${items} ${items === 1 ? 'item' : 'items'} · ${o.payment_method.toUpperCase()}`}</Text>
          {o.rider_id && <Text type="supporting">{`Rider: ${riderName ?? DASH}`}</Text>}
        </VStack>
        {next && canEdit && (
          <VStack gap={1}>
            {needsRider && (
              <Selector label="Rider" size="sm" placeholder="Choose a rider" value={rider} onChange={setRider}
                options={riders.map((r) => ({ value: r.id, label: r.name }))} />
            )}
            <Button variant="primary" size="sm" width="100%" icon={<Icon icon={CheckIcon} />} label={NEXT_LABEL[next]}
              isLoading={advance.isPending} isDisabled={(needsRider && !rider) || awaitingPayment}
              tooltip={awaitingPayment ? 'Waiting for the customer’s payment' : needsRider && !rider ? 'Choose a rider first' : undefined}
              onClick={() => advance.mutate({ orderId: o.id, riderId: rider || undefined }, {
                onSuccess: (r) => toast('success', `${r.public_id} is now ${LABEL[r.status].toLowerCase()}.`),
                onError: (e) => toast('error', e.message),
              })} />
          </VStack>
        )}
      </VStack>
    </ClickableCard>
  );
}

function OrderPanel({ order, riderName, onClose }: { order: OrderRow | null; riderName?: string; onClose: () => void }) {
  const toast = useToast();
  const canEdit = useCan('orders');
  const items = useOrderItems(order?.id ?? null);
  const riders = useRiders();
  const advance = useAdvanceOrder();
  const cancel = useCancelOrder();
  const refunds = useItemRefunds(order?.id ?? null);
  const canRefund = useCan('refunds');
  const [rider, setRider] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  if (!order) return null;

  const step = STEPS.indexOf(order.status);
  const next = step >= 0 && step < STEPS.length - 1 ? STEPS[step + 1] : null;
  const needsRider = next === 'out_for_delivery' && !order.rider_id;
  // An online order isn't real until it's paid; the server refuses to move it, so don't offer the step.
  const awaitingPayment = order.payment_status === 'pending';
  const fail = (e: Error) => toast('error', e.message);
  const a = addr(order);
  // Same rule as refund_order_item_tx: item refunds are for delivered, paid orders (COD is paid on delivery).
  const refundable = order.status === 'delivered' && order.payment_status === 'paid';
  const itemName = new Map((items.data ?? []).map((i) => [i.id, i.name]));

  return (
    <>
      <SidePanel open title={`Order ${order.public_id}`} onClose={onClose} footer={
        next && canEdit ? (
          <>
            <StackItem size="fill">
              <Button variant="primary" width="100%" label={NEXT_LABEL[next]} icon={<Icon icon={CheckIcon} />} isLoading={advance.isPending} isDisabled={(needsRider && !rider) || awaitingPayment}
                tooltip={awaitingPayment ? 'Waiting for the customer’s payment' : undefined}
                onClick={() => advance.mutate({ orderId: order.id, riderId: rider || undefined }, { onSuccess: (r) => { toast('success', `${r.public_id} is now ${LABEL[r.status].toLowerCase()}.`); setRider(''); }, onError: fail })} />
            </StackItem>
            <Button variant="destructive" label="Cancel order" onClick={() => setConfirmCancel(true)} />
          </>
        ) : undefined
      }>
        <VStack gap={2}>
          {/* The long number customers read from the app's order summary. */}
          <Text type="label">{`No. ${order.order_number}`}</Text>
          <Text type="supporting">{`Placed ${when(order.placed_at)} · ${order.payment_method.toUpperCase()} (${order.status === 'cancelled' && order.payment_status === 'cod_due' ? 'no payment was taken' : order.payment_status}) · ${itemCount(order)} ${itemCount(order) === 1 ? 'item' : 'items'}`}</Text>
          {order.status === 'cancelled'
            ? <Banner status="error" title={order.cancel_reason || 'This order was cancelled.'} />
            : (
              <Stepper activeStep={Math.max(step, 0)} label="Order progress" density="compact">
                {STEPS.map((s, i) => <Step key={s} step={i} label={LABEL[s]} />)}
              </Stepper>
            )}

          <Card variant="muted" padding={1.5}>
            <VStack gap={0.5}>
              <Text type="label">{`${a.name ?? DASH}${a.phone ? ` · ${a.phone}` : ''}`}</Text>
              <Text type="supporting">{[a.line1, a.line2, a.city, a.pincode].filter(Boolean).join(', ') || DASH}</Text>
            </VStack>
          </Card>

          <VStack as="section" aria-label="Items" gap={1}>
            {items.isPending ? (
              <VStack gap={1}>{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>
            ) : items.error ? <Banner status="error" title="Could not load the items. Close and reopen this order." /> : (
              <List density="compact" edge="flush">
                {items.data.map((i) => (
                  <ListItem key={i.id} label={`${i.name} · ${i.qty} ${i.unit}`} endContent={<Text weight="bold" hasTabularNumbers>{inr(i.price_paise * i.qty)}</Text>} />
                ))}
              </List>
            )}
          </VStack>
          {!!refunds.data?.length && (
            <VStack as="section" aria-label="Item refunds" gap={0.5}>
              <Text type="label">Item refunds</Text>
              <List density="compact" edge="flush">
                {refunds.data.map((r) => (
                  <ListItem key={r.id} label={`${itemName.get(r.order_item_id) ?? 'Item'} × ${r.qty} · ${inr(r.amount_paise)}`}
                    description={`${r.destination === 'wallet' ? 'To wallet' : 'To original payment'} · ${when(r.created_at)} · ${r.reason}`}
                    endContent={<StatusBadge tone={REFUND_STATUS[r.status]?.[1] ?? 'neutral'}>{REFUND_STATUS[r.status]?.[0] ?? r.status}</StatusBadge>} />
                ))}
              </List>
            </VStack>
          )}
          <Divider />
          <VStack as="section" aria-label="Bill" gap={0.5}>
            <Line label="Subtotal" v={order.subtotal_paise} />
            {order.discount_paise > 0 && <Line label={`Discount${order.coupon_code ? ` (${order.coupon_code})` : ''}`} v={-order.discount_paise} />}
            <Line label="Delivery" v={order.delivery_paise} />
            <Line label="Platform fee" v={order.handling_paise} />
            {order.rain_paise > 0 && <Line label="Rain fee" v={order.rain_paise} />}
            <HStack hAlign="between" paddingBlockStart={0.5}>
              <Text type="large" weight="semibold">Total</Text>
              <Text type="large" weight="semibold" hasTabularNumbers>{inr(order.total_paise)}</Text>
            </HStack>
            {order.wallet_paise > 0 && <Line label="Paid from wallet" v={-order.wallet_paise} />}
            {order.wallet_paise > 0 && <Line label="Paid by customer" v={order.total_paise - order.wallet_paise} />}
          </VStack>
          <Text type="supporting">{`Slot: ${order.slot_label}, ${order.slot_date}`}</Text>

          {needsRider ? (
            <Selector label="Assign rider" placeholder="Choose a rider" description="Pick a rider before sending this order out." value={rider} onChange={setRider}
              options={(riders.data ?? []).map((r) => ({ value: r.id, label: `${r.name}${r.vehicle ? `, ${r.vehicle}` : ''}` }))} />
          ) : order.rider_id && <Text>Rider: <Text weight="bold">{riderName ?? DASH}</Text></Text>}

          <HStack gap={1} wrap="wrap">
            {a.phone
              ? <Button variant="secondary" size="sm" icon={<Icon icon={PhoneIcon} />} label="Call customer" href={`tel:${a.phone}`} />
              : <Button variant="secondary" size="sm" icon={<Icon icon={PhoneIcon} />} label="Call customer" isDisabled />}
            {canRefund && (
              <Button variant="secondary" size="sm" label="Refund item" onClick={() => setRefundOpen(true)}
                isDisabled={!refundable || !items.data || !refunds.data} tooltip={refundable ? undefined : 'Items can be refunded once the order is delivered and paid'} />
            )}
          </HStack>
        </VStack>
      </SidePanel>
      {refundOpen && items.data && refunds.data && (
        <RefundItemDialog order={order} items={items.data} refunds={refunds.data} onClose={() => setRefundOpen(false)} />
      )}
      <AlertDialog isOpen={confirmCancel} onOpenChange={(o) => { if (!o) setConfirmCancel(false); }} title={`Cancel ${order.public_id}?`}
        description="The customer is notified and any online payment is refunded." actionLabel="Cancel order" cancelLabel="Keep order" isActionLoading={cancel.isPending}
        onAction={() => cancel.mutate({ orderId: order.id, reason: 'Cancelled by FreshKart' }, {
          onSuccess: () => { setConfirmCancel(false); toast('success', `${order.public_id} was cancelled.`); },
          onError: (e) => { setConfirmCancel(false); fail(e); },
        })} />
    </>
  );
}

const Line = ({ label, v }: { label: string; v: number }) => (
  <HStack hAlign="between"><Text color="secondary">{label}</Text><Text hasTabularNumbers>{v < 0 ? `-${inr(-v)}` : inr(v)}</Text></HStack>
);
