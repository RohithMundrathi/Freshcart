'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useCan } from '@/ui/admin/RoleProvider';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { inr, when } from '@/lib/format';
import { Button, ConfirmDialog, OrderTimeline, Skeleton, Tabs } from '@/ui/fk';
import { DataTable } from '@/ui/admin/DataTable';
import { FilterBar } from '@/ui/admin/FilterBar';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { SidePanel } from '@/ui/admin/SidePanel';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useAdvanceOrder, useCancelOrder } from '../mutations';
import { ORDER_STATUSES, useOrderItems, useOrders, useRiders, type OrderRow } from '../queries';

const LABEL: Record<string, string> = { placed: 'Placed', confirmed: 'Confirmed', packed: 'Packed', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
const NEXT_LABEL: Record<string, string> = { confirmed: 'Confirm order', packed: 'Mark packed', out_for_delivery: 'Hand to rider', delivered: 'Mark delivered' };
const TONE: Record<string, Tone> = { placed: 'warning', confirmed: 'warning', packed: 'warning', out_for_delivery: 'info', delivered: 'success', cancelled: 'danger' };
const STEPS = ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered'];
const DASH = '–';
const DAY = 86_400_000;
const DATES = [{ value: 'all', label: 'All dates' }, { value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' }, { value: '7d', label: 'Last 7 days' }];
const selectCls = 'h-touch-min rounded-md border border-border-strong bg-surface px-s1 text-body-sm text-ink';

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

export function OrdersView() {
  useRealtimeInvalidate('orders', [['orders']]);
  const orders = useOrders();
  const riders = useRiders();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [date, setDate] = useState('all');
  const [slot, setSlot] = useState('all');
  const [pay, setPay] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);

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
  const rows = useMemo(() => all.filter((o) => {
    const a = addr(o);
    return (status === 'all' || o.status === status) && inDate(o.placed_at, date) && (slot === 'all' || o.slot_label === slot) && (pay === 'all' || o.payment_method === pay)
      && (!q || o.public_id.toLowerCase().includes(q) || (a.name ?? '').toLowerCase().includes(q) || (a.phone ?? '').includes(q));
  }), [all, status, date, slot, pay, q]);

  const columns = useMemo<ColumnDef<OrderRow, any>[]>(() => [
    { accessorKey: 'public_id', header: 'Order', cell: (c) => <b className="whitespace-nowrap text-brand">{c.getValue()}</b> },
    { id: 'customer', header: 'Customer', accessorFn: (o) => addr(o).name ?? DASH, cell: ({ row: { original: o } }) => (
      <span><span className="block font-semibold">{addr(o).name ?? DASH}</span><span className="text-caption text-ink-muted">{addr(o).city ?? ''}</span></span>) },
    { id: 'items', header: 'Items', accessorFn: itemCount, cell: (c) => <span className="tabular-nums">{c.getValue()}</span> },
    { id: 'slot', header: 'Slot', accessorFn: (o) => o.slot_label, cell: ({ row: { original: o } }) => (
      <span><span className="block">{o.slot_label}</span><span className="text-caption text-ink-muted">{o.slot_date}</span></span>) },
    { accessorKey: 'total_paise', header: 'Total', cell: (c) => <b className="tabular-nums">{inr(c.getValue())}</b> },
    { accessorKey: 'payment_method', header: 'Payment', cell: (c) => <span className="uppercase">{c.getValue()}</span> },
    { accessorKey: 'status', header: 'Status', cell: (c) => <StatusBadge tone={TONE[c.getValue()] ?? 'neutral'}>{LABEL[c.getValue()] ?? c.getValue()}</StatusBadge> },
    { id: 'rider', header: 'Rider', accessorFn: (o) => (o.rider_id ? riderName.get(o.rider_id) ?? DASH : 'Unassigned'), cell: (c) => <span className="text-body-sm">{c.getValue()}</span> },
  ], [riderName]);

  const open = all.find((o) => o.id === openId) ?? null;
  const tabs = [{ value: 'all', label: 'All', count: counts.all }, ...ORDER_STATUSES.map((s) => ({ value: s, label: LABEL[s], count: counts[s] ?? 0 }))];

  return (
    <>
      <PageHeader title="Orders" subtitle={orders.data ? `${rows.length} of ${all.length} recent orders` : undefined}>
        <Button variant="secondary" size="sm" icon="download" disabled>Export CSV</Button>
        <Button variant="secondary" size="sm" icon="receipt" disabled>Print packing slips</Button>
      </PageHeader>
      <p className="-mt-s2 mb-s2" title={NOT_CONNECTED}><NotConnectedNote what="Export and packing slips are" /></p>

      <div className="mb-s2 flex flex-col gap-s1-5">
        <div className="overflow-x-auto"><div className="inline-flex min-w-max"><Tabs tabs={tabs} value={status} onChange={setStatus} /></div></div>
        <FilterBar search={search} onSearch={setSearch} placeholder="Search order, customer or phone">
          <label className="flex items-center gap-s0-5 text-caption text-ink-muted">Date
            <select className={selectCls} value={date} onChange={(e) => setDate(e.target.value)}>{DATES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select></label>
          <label className="flex items-center gap-s0-5 text-caption text-ink-muted">Slot
            <select className={selectCls} value={slot} onChange={(e) => setSlot(e.target.value)}><option value="all">All slots</option>{slots.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="flex items-center gap-s0-5 text-caption text-ink-muted">Payment
            <select className={selectCls} value={pay} onChange={(e) => setPay(e.target.value)}><option value="all">All</option>{payments.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}</select></label>
        </FilterBar>
      </div>

      <DataTable columns={columns} data={rows} getRowId={(o) => o.id} loading={orders.isPending}
        error={orders.error ? 'Check your connection and try again.' : null} onRetry={() => orders.refetch()}
        emptyTitle="No orders match" emptyMessage="Try another status, date or search." onRowClick={(o) => setOpenId(o.id)} />
      <OrderPanel order={open} riderName={open?.rider_id ? riderName.get(open.rider_id) : undefined} onClose={() => setOpenId(null)} />
    </>
  );
}

function OrderPanel({ order, riderName, onClose }: { order: OrderRow | null; riderName?: string; onClose: () => void }) {
  const toast = useToast();
  const canEdit = useCan('orders');
  const items = useOrderItems(order?.id ?? null);
  const riders = useRiders();
  const advance = useAdvanceOrder();
  const cancel = useCancelOrder();
  const [rider, setRider] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  if (!order) return null;

  const step = STEPS.indexOf(order.status);
  const next = step >= 0 && step < STEPS.length - 1 ? STEPS[step + 1] : null;
  const needsRider = next === 'out_for_delivery' && !order.rider_id;
  const fail = (e: Error) => toast('error', e.message);
  const a = addr(order);

  return (
    <>
      <SidePanel open title={`Order ${order.public_id}`} onClose={onClose} footer={
        next && canEdit ? (
          <div className="flex w-full flex-wrap gap-s1">
            <Button block loading={advance.isPending} disabled={needsRider && !rider} icon="check"
              onClick={() => advance.mutate({ orderId: order.id, riderId: rider || undefined }, { onSuccess: (r) => { toast('success', `${r.public_id} is now ${LABEL[r.status].toLowerCase()}.`); setRider(''); }, onError: fail })}>
              {NEXT_LABEL[next]}
            </Button>
            <Button variant="danger" onClick={() => setConfirmCancel(true)}>Cancel order</Button>
          </div>
        ) : undefined
      }>
        <div className="flex flex-col gap-s2">
          <p className="text-caption text-ink-muted">Placed {when(order.placed_at)} · {order.payment_method.toUpperCase()} ({order.payment_status}) · {itemCount(order)} items</p>
          {order.status === 'cancelled'
            ? <p className="text-body-sm text-error-ink">{order.cancel_reason || 'This order was cancelled.'}</p>
            : <OrderTimeline steps={STEPS.map((s) => LABEL[s])} current={Math.max(step, 0)} horizontal />}

          <div className="rounded-md bg-surface-sunken p-s1-5">
            <div className="text-label">{a.name ?? DASH}{a.phone ? ` · ${a.phone}` : ''}</div>
            <div className="text-body-sm text-ink-muted">{[a.line1, a.line2, a.city, a.pincode].filter(Boolean).join(', ') || DASH}</div>
          </div>

          <section aria-label="Items" className="flex flex-col gap-s1">
            {items.isPending ? <Skeleton variant="line" count={3} /> : items.error ? <p className="text-body-sm text-error-ink">Could not load the items. Close and reopen this order.</p> : (
              <ul className="m-0 flex list-none flex-col gap-s1 p-0">
                {items.data.map((i) => (
                  <li key={i.id} className="flex justify-between text-body-sm"><span>{i.name} · {i.qty} {i.unit}</span><b className="tabular-nums">{inr(i.price_paise * i.qty)}</b></li>
                ))}
              </ul>
            )}
          </section>
          <section aria-label="Bill" className="flex flex-col gap-s0-5 border-t border-border pt-s1-5 text-body-sm">
            <Line label="Subtotal" v={order.subtotal_paise} />
            {order.discount_paise > 0 && <Line label={`Discount${order.coupon_code ? ` (${order.coupon_code})` : ''}`} v={-order.discount_paise} />}
            <Line label="Delivery" v={order.delivery_paise} />
            <Line label="Handling" v={order.handling_paise} />
            {order.rain_paise > 0 && <Line label="Rain fee" v={order.rain_paise} />}
            <div className="mt-s0-5 flex justify-between text-subtitle"><span>Total</span><span className="tabular-nums">{inr(order.total_paise)}</span></div>
          </section>
          <p className="text-body-sm text-ink-muted">Slot: {order.slot_label}, {order.slot_date}</p>

          {needsRider ? (
            <label className="flex flex-col gap-s0-5 text-label">
              Assign rider
              <select value={rider} onChange={(e) => setRider(e.target.value)} className="h-control-h rounded-md border border-border-strong bg-surface px-s1-5 text-body">
                <option value="">Choose a rider</option>
                {riders.data?.map((r) => <option key={r.id} value={r.id}>{r.name}{r.vehicle ? `, ${r.vehicle}` : ''}</option>)}
              </select>
              <span className="text-caption text-ink-muted">Pick a rider before sending this order out.</span>
            </label>
          ) : order.rider_id && <p className="text-body-sm">Rider: <b>{riderName ?? DASH}</b></p>}

          <div className="flex flex-wrap gap-s1">
            {a.phone ? <a href={`tel:${a.phone}`} className="fk-btn fk-btn--secondary fk-btn--sm no-underline"><span>Call customer</span></a> : <Button variant="secondary" size="sm" icon="phone" disabled>Call customer</Button>}
            <span title={NOT_CONNECTED}><Button variant="secondary" size="sm" disabled>Refund item</Button></span>
          </div>
          <NotConnectedNote what="Refunds are" />
        </div>
      </SidePanel>
      <ConfirmDialog open={confirmCancel} tone="danger" title={`Cancel ${order.public_id}?`} message="The customer is notified and any online payment is refunded."
        confirmLabel="Cancel order" cancelLabel="Keep order" loading={cancel.isPending} onCancel={() => setConfirmCancel(false)}
        onConfirm={() => cancel.mutate({ orderId: order.id, reason: 'Cancelled by FreshKart' }, {
          onSuccess: (r) => { setConfirmCancel(false); toast('success', `${r.public_id} was cancelled.`); },
          onError: (e) => { setConfirmCancel(false); fail(e); },
        })} />
    </>
  );
}

const Line = ({ label, v }: { label: string; v: number }) => (
  <div className="flex justify-between"><span className="text-ink-muted">{label}</span><span className="tabular-nums">{v < 0 ? `-${inr(-v)}` : inr(v)}</span></div>
);
