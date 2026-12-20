'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useState } from 'react';
import { Button, Chip, EmptyState, Skeleton } from '@/ui/fk';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { useRiderBoard, type RiderRow } from '../queries';

type Filter = 'all' | 'busy' | 'free';
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

export function RidersView() {
  useRealtimeInvalidate('orders', [['rider-board']]);
  const q = useRiderBoard();
  const [filter, setFilter] = useState<Filter>('all');
  const all = q.data ?? [];
  const busy = all.filter((r) => r.now).length;
  const rows = all.filter((r) => filter === 'all' || (filter === 'busy') === !!r.now);

  return (
    <>
      <PageHeader title="Delivery partners" subtitle={q.data ? `${all.length} partners · ${busy} on delivery now` : undefined}>
        <Button variant="primary" size="sm" icon="plus" disabled title={NOT_CONNECTED}>Add partner</Button>
      </PageHeader>
      <div className="mb-s2 flex flex-wrap gap-s1" role="group" aria-label="Filter partners">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All ({all.length})</Chip>
        <Chip active={filter === 'busy'} onClick={() => setFilter('busy')}>On delivery ({busy})</Chip>
        <Chip active={filter === 'free'} onClick={() => setFilter('free')}>Not on delivery ({all.length - busy})</Chip>
      </div>
      <div className="flex flex-wrap items-start gap-s2">
        <section className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
          {q.isPending ? (
            <div className="flex flex-col gap-s1-5 p-s2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} variant="line" />)}</div>
          ) : q.error ? (
            <EmptyState art="basket" icon="alert" title="We could not load delivery partners" message="Check your connection and try again." action="Try again" onAction={() => q.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState art="basket" title="No delivery partners" message={all.length ? 'No partner matches this filter.' : 'Partners will show up here once they are added.'} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-body-sm">
                <thead className="bg-surface-sunken text-left text-label text-ink-muted">
                  <tr>{['Partner', 'Status', 'Now', 'Today', 'Rating', 'Deliveries'].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-s2 py-s1-5">{h}</th>)}</tr>
                </thead>
                <tbody>{rows.map((r) => <Row key={r.id} r={r} />)}</tbody>
              </table>
            </div>
          )}
        </section>
        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-s2">
          <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm" aria-label="Add delivery partner">
            <h2 className="text-subtitle">Add delivery partner</h2>
            {['Full name', 'Mobile number', 'Vehicle', 'Vehicle number'].map((l) => (
              <label key={l} className="flex flex-col gap-s0-5 text-label">{l}
                <input disabled title={NOT_CONNECTED} className="h-control-h rounded-md border border-border-strong bg-surface-sunken px-s1-5 text-body text-ink-muted" />
              </label>
            ))}
            <Button block disabled title={NOT_CONNECTED}>Send invite</Button>
            <NotConnectedNote what="Adding delivery partners" />
          </section>
          <p className="text-caption text-ink-muted">On-time rate, cash held, earnings, shift status and licence checks are not recorded yet, so they are not shown.</p>
        </aside>
      </div>
    </>
  );
}

const Row = ({ r }: { r: RiderRow }) => (
  <tr className="border-t border-border">
    <th scope="row" className="px-s2 py-s1-5 text-left font-medium">
      <span className="flex items-center gap-s1-5">
        <span className="fk-avatar size-s4 text-caption">{initials(r.name)}</span>
        <span><b className="block">{r.name}</b><span className="text-caption text-ink-muted">{[r.vehicle, r.phone].filter(Boolean).join(' · ') || '–'}</span></span>
      </span>
    </th>
    <td className="px-s2 py-s1-5"><StatusBadge tone={r.now ? 'success' : 'neutral'}>{r.now ? 'On delivery' : 'Not on delivery'}</StatusBadge></td>
    <td className="px-s2 py-s1-5">{r.now ?? '–'}</td>
    <td className="px-s2 py-s1-5 tabular-nums">{r.today}</td>
    <td className="px-s2 py-s1-5 tabular-nums">{r.rating ? r.rating.toFixed(1) : '–'}</td>
    <td className="px-s2 py-s1-5 tabular-nums">{r.deliveries}</td>
  </tr>
);
