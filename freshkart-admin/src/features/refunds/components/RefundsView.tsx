'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useState } from 'react';
import { inr, when } from '@/lib/format';
import { Button, Chip, EmptyState, Skeleton } from '@/ui/fk';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useRefundOrders, type RefundOrder } from '../queries';

const TABS = [
  { id: 'pending', label: 'Refund pending', match: (o: RefundOrder) => o.payment_status === 'refund_pending' },
  { id: 'refunded', label: 'Refunded', match: (o: RefundOrder) => o.payment_status === 'refunded' },
  { id: 'cancelled', label: 'Cancelled', match: (o: RefundOrder) => o.status === 'cancelled' },
] as const;
const PAY: Record<string, [string, Tone]> = { refund_pending: ['Refund pending', 'warning'], refunded: ['Refunded', 'success'] };
const badge = (o: RefundOrder): [string, Tone] => PAY[o.payment_status] ?? [o.status === 'cancelled' ? 'Cancelled' : o.payment_status, 'neutral'];
const customer = (a: unknown) => (a && typeof a === 'object' && 'name' in a && typeof a.name === 'string' ? a.name : '–');

export function RefundsView() {
  useRealtimeInvalidate('orders', [['refund-orders']]);
  const q = useRefundOrders();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('pending');
  const [selId, setSelId] = useState<string | null>(null);
  const all = q.data ?? [];
  const rows = all.filter(TABS.find((t) => t.id === tab)!.match);
  const sel = rows.find((o) => o.id === selId) ?? null;

  return (
    <>
      <PageHeader title="Refunds & returns" subtitle="Cancelled orders and orders with a refund status. Customer refund requests are not recorded yet." />
      <section aria-label="Refund summary" className="mb-s2 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-s1-5">
        {TABS.map((t) => {
          const m = all.filter(t.match);
          return (
            <div key={t.id} className="rounded-lg border border-border bg-surface p-s2 shadow-sm">
              <div className="text-caption text-ink-muted">{t.label}</div>
              <div className="text-price-lg tabular-nums">{q.data ? m.length : '–'}</div>
              <div className="text-caption text-ink-muted">{q.data ? inr(m.reduce((s, o) => s + o.total_paise, 0)) : '–'}</div>
            </div>
          );
        })}
      </section>
      <div className="mb-s2 flex flex-wrap gap-s1" role="group" aria-label="Filter">
        {TABS.map((t) => <Chip key={t.id} active={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</Chip>)}
      </div>
      <div className="flex flex-wrap items-start gap-s2">
        <section className="min-w-0 flex-[999_1_520px] overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
          {q.isPending ? (
            <div className="flex flex-col gap-s1-5 p-s2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} variant="line" />)}</div>
          ) : q.error ? (
            <EmptyState art="basket" icon="alert" title="We could not load refunds" message="Check your connection and try again." action="Try again" onAction={() => q.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState art="basket" title="Nothing here" message="No orders match this queue." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-body-sm">
                <thead className="bg-surface-sunken text-left text-label text-ink-muted">
                  <tr>{['Order', 'Customer', 'Reason', 'Amount', 'Status', 'Placed'].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-s2 py-s1-5">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((o) => {
                    const [label, tone] = badge(o);
                    return (
                      <tr key={o.id} className={`border-t border-border ${o.id === selId ? 'bg-brand-subtle' : ''}`}>
                        <th scope="row" className="px-s2 py-s1-5 text-left">
                          <button type="button" onClick={() => setSelId(o.id)} className="min-h-touch-min font-semibold text-brand">{o.public_id}</button>
                        </th>
                        <td className="px-s2 py-s1-5">{customer(o.address)}</td>
                        <td className="px-s2 py-s1-5">{o.cancel_reason ?? '–'}</td>
                        <td className="px-s2 py-s1-5 font-bold tabular-nums">{inr(o.total_paise)}</td>
                        <td className="px-s2 py-s1-5"><StatusBadge tone={tone}>{label}</StatusBadge></td>
                        <td className="px-s2 py-s1-5">{when(o.placed_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {sel && (
          <aside aria-label="Review refund" className="flex min-w-0 flex-[1_1_360px] flex-col gap-s2 rounded-lg border border-border bg-surface p-s2 shadow-sm">
            <div className="flex items-start gap-s1">
              <div className="flex-1">
                <h2 className="text-title">{sel.public_id} · {customer(sel.address)}</h2>
                <span className="text-caption text-ink-muted">Placed {when(sel.placed_at)} · <span className="uppercase">{sel.payment_method}</span></span>
              </div>
              <StatusBadge tone={badge(sel)[1]}>{badge(sel)[0]}</StatusBadge>
            </div>
            <blockquote className="rounded-md bg-surface-sunken p-s1-5 text-body-sm">{sel.cancel_reason ? `“${sel.cancel_reason}”` : 'No reason recorded.'}</blockquote>
            <div className="flex items-baseline justify-between border-t border-border pt-s1"><span className="text-subtitle">Order total</span><span className="text-price-lg tabular-nums">{inr(sel.total_paise)}</span></div>
            <div className="flex gap-s1-5">
              <Button variant="destructive" disabled title={NOT_CONNECTED}>Reject</Button>
              <div className="flex flex-1"><Button block icon="check" disabled title={NOT_CONNECTED}>Approve refund</Button></div>
            </div>
            <NotConnectedNote what="Approving, rejecting and issuing refunds" />
          </aside>
        )}
      </div>
    </>
  );
}
