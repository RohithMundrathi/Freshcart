'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { inr, when } from '@/lib/format';
import { Button, Chip, EmptyState, Skeleton, Switch } from '@/ui/fk';
import { DataTable } from '@/ui/admin/DataTable';
import { DisabledField } from '@/ui/admin/DisabledField';
import { FilterBar } from '@/ui/admin/FilterBar';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { CUSTOMER_LIMIT, SEGMENT_TEXT, useCustomers, type Customer, type Segment } from '../queries';

const SEGMENTS: Segment[] = ['New', 'Repeat', 'VIP', 'At risk'];
const TONE: Record<Segment, Tone> = { New: 'info', Repeat: 'success', VIP: 'warning', 'At risk': 'danger' };
const initials = (c: Customer) => (c.name || c.email || '?').split(/[\s@]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

const Avatar = ({ c, big }: { c: Customer; big?: boolean }) => (
  <span className={`fk-avatar ${big ? 'size-s6 text-title' : 'size-s4 text-caption'}`}>{initials(c)}</span>
);

const columns: ColumnDef<Customer, any>[] = [
  { id: 'name', header: 'Customer', accessorFn: (c) => c.name ?? '', cell: ({ row: { original: c } }) => (
    <span className="flex items-center gap-s1-5"><Avatar c={c} /><span><b className="block">{c.name || 'No name'}</b><span className="text-caption text-ink-muted">{c.phone || c.email || '–'}</span></span></span>
  ) },
  { accessorKey: 'orders', header: 'Orders', cell: (c) => <span className="tabular-nums">{c.getValue()}</span> },
  { accessorKey: 'spent', header: 'Lifetime value', cell: (c) => <b className="tabular-nums">{inr(c.getValue())}</b> },
  { accessorKey: 'last', header: 'Last order', cell: (c) => (c.getValue() ? when(c.getValue()) : '–') },
  { id: 'wallet', header: 'Wallet', enableSorting: false, cell: () => <span title={NOT_CONNECTED}>–</span> },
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
  const subtitle = data ? `${data.total.toLocaleString('en-IN')} customers · ${recent} ordered in the last 30 days · ${repeat === null ? '–' : `${repeat}%`} repeat rate` : undefined;

  if (error) return <><PageHeader title="Customers" /><EmptyState art="basket" icon="alert" title="We could not load customers" message="Check your connection and try again." action="Try again" onAction={() => refetch()} /></>;

  return (
    <>
      <PageHeader title="Customers" subtitle={subtitle}>
        <span title={NOT_CONNECTED}><Button variant="secondary" size="sm" icon="download" disabled>Export</Button></span>
      </PageHeader>
      <div className="flex flex-col gap-s2">
        <FilterBar search={q} onSearch={setQ} placeholder="Search name, phone or email">
          <Chip active={!seg} onClick={() => setSeg(null)} count={isPending ? undefined : ` · ${all.length}`}>All</Chip>
          {SEGMENTS.map((s) => <Chip key={s} active={seg === s} onClick={() => setSeg(seg === s ? null : s)} count={isPending ? undefined : ` · ${all.filter((c) => c.segment === s).length}`}>{s}</Chip>)}
        </FilterBar>
        <p className="text-caption text-ink-muted">
          {SEGMENT_TEXT}
          {data?.capped && ` Showing the newest ${CUSTOMER_LIMIT} of ${data.total.toLocaleString('en-IN')} customers; counts and segments cover these only.`}
          {data?.ordersCapped && ' Order history is capped at 1,000 orders, so very active customers may be undercounted.'}
        </p>
        <div className="flex flex-wrap items-start gap-s2">
          <div className="min-w-0 flex-[999_1_520px]">
            <DataTable columns={columns} data={rows} getRowId={(c) => c.user_id} loading={isPending} onRowClick={(c) => setSel(c.user_id)}
              emptyTitle={all.length ? 'No customers match' : 'No customers yet'} emptyMessage={all.length ? 'Try a different search or segment.' : 'Customers appear here after they sign up.'} />
          </div>
          <aside aria-label="Customer details" className="flex min-w-0 flex-1 basis-[340px] flex-col gap-s2 rounded-lg border border-border bg-surface p-s3 shadow-sm">
            {isPending ? <Skeleton variant="card" /> : !picked ? (
              <p className="text-body-sm text-ink-muted">Select a customer to see their orders.</p>
            ) : (
              <>
                <div className="flex items-center gap-s1-5">
                  <Avatar c={picked} big />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-title">{picked.name || 'No name'}</h2>
                    <span className="text-caption text-ink-muted">Customer since {new Date(picked.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}{picked.email && ` · ${picked.email}`}</span>
                    {picked.phone && <div className="text-caption text-ink-muted">{picked.phone}</div>}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-s1">
                  {([[picked.orders, 'orders'], [picked.orders ? inr(picked.avg) : '–', 'avg order'], [picked.refunds, 'refunds']] as const).map(([v, l]) => (
                    <div key={l} className="rounded-md bg-surface-sunken p-s1-5 text-center"><div className="text-price tabular-nums">{v}</div><div className="text-caption text-ink-muted">{l}</div></div>
                  ))}
                </div>
                <div>
                  <b className="text-body-sm">Recent orders</b>
                  {picked.recent.length === 0 ? <p className="text-body-sm text-ink-muted">No orders yet.</p> : (
                    <ul className="mt-s0-5 divide-y divide-border text-body-sm">
                      {picked.recent.map((o) => (
                        <li key={o.id} className="flex items-center justify-between gap-s1 py-s1">
                          <span><b>{o.public_id}</b><span className="block text-caption text-ink-muted">{when(o.placed_at)} · {o.status.replace(/_/g, ' ')}</span></span>
                          <span className="tabular-nums">{inr(o.total_paise)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex flex-col gap-s1 border-t border-border pt-s1-5">
                  <DisabledField label="Add store credit" prefix="₹" value="" />
                  <NotConnectedNote what="Store credit" />
                </div>
                <div className="flex items-center justify-between gap-s1-5" title={NOT_CONNECTED}>
                  <span><b className="block text-label">Block ordering</b><span className="text-caption text-ink-muted">For fraud or abuse only.</span></span>
                  <span inert className="opacity-60"><Switch checked={false} onChange={() => {}} label="Block ordering" /></span>
                </div>
                <NotConnectedNote what="Blocking an account" />
                <Link href="/orders" className="fk-btn fk-btn--secondary fk-btn--sm no-underline">View all orders</Link>
              </>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
