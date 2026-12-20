'use client';
import type { ColumnDef } from '@tanstack/react-table';
import { inr } from '@/lib/format';
import { Button, Switch, Tabs } from '@/ui/fk';
import { DataTable } from '@/ui/admin/DataTable';
import { DisabledField } from '@/ui/admin/DisabledField';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useCoupons, type CouponRow } from '../queries';

// pct values are percent, flat values are paise, delivery coupons carry no value.
const offer = (c: CouponRow) => {
  const base = c.type === 'pct' ? `${c.value}% off${c.cap_paise ? `, up to ${inr(c.cap_paise)}` : ''}` : c.type === 'flat' ? `${inr(c.value)} off` : 'Free delivery';
  return c.first_order_only ? `${base}, first order` : base;
};
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const ends = (c: CouponRow) => (c.starts_at && new Date(c.starts_at) > new Date() ? `Starts ${day(c.starts_at)}` : c.expires_at ? day(c.expires_at) : 'No end');
const used = (c: CouponRow) => `${c.used}${c.max_uses ? ` / ${c.max_uses}` : ''}${c.per_user_limit ? ` · ${c.per_user_limit} per user` : ''}`;

const columns: ColumnDef<CouponRow, any>[] = [
  { accessorKey: 'code', header: 'Code', cell: (c) => <b className="tracking-wide">{c.getValue()}</b> },
  { id: 'offer', header: 'Offer', accessorFn: offer },
  { accessorKey: 'min_paise', header: 'Min order', cell: (c) => <span className="tabular-nums">{inr(c.getValue())}</span> },
  { accessorKey: 'used', header: 'Used', cell: (c) => <span className="tabular-nums">{used(c.row.original)}</span> },
  { id: 'ends', header: 'Ends', accessorFn: ends },
  { accessorKey: 'active', header: 'Live', cell: (c) => (
    <span inert className="opacity-60" title={NOT_CONNECTED}><Switch checked={c.getValue()} onChange={() => {}} label={`${c.row.original.code} live`} /></span>
  ) },
];

export function OffersView() {
  const { data, isPending, error, refetch } = useCoupons();
  return (
    <>
      <PageHeader title="Offers & coupons" subtitle={data ? `${data.redemptions.toLocaleString('en-IN')} redemptions across ${data.coupons.length} coupons` : undefined} />
      <div className="flex flex-wrap items-start gap-s2">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-s2">
          <section>
            <h2 className="mb-s1 text-subtitle">Coupons</h2>
            <DataTable columns={columns} data={data?.coupons ?? []} getRowId={(c) => c.code} loading={isPending} error={error ? 'Check your connection and try again.' : null}
              onRetry={() => refetch()} emptyTitle="No coupons yet" emptyMessage="Coupons will show up here once they exist." />
            <p className="mt-s1 text-caption text-ink-muted">Used counts redemptions on orders that were not cancelled.</p>
          </section>
          <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
            <h2 className="text-subtitle">Home banner</h2>
            <div className="grid gap-s1-5 sm:grid-cols-2"><DisabledField label="Headline" value="" /><DisabledField label="Offer line" value="" /></div>
            <NotConnectedNote what="The home banner" />
          </section>
        </div>
        <aside aria-label="Create coupon" className="flex min-w-0 flex-1 basis-[340px] flex-col gap-s2 rounded-lg border border-border bg-surface p-s3 shadow-sm">
          <h2 className="text-title">Create coupon</h2>
          <DisabledField label="Code" value="" />
          <span inert className="opacity-60" title={NOT_CONNECTED}>
            <Tabs tabs={[{ value: 'pct', label: '% off' }, { value: 'flat', label: 'Flat ₹ off' }, { value: 'delivery', label: 'Free delivery' }]} value="pct" onChange={() => {}} />
          </span>
          <div className="grid grid-cols-2 gap-s1-5">
            <DisabledField label="Percent off" value="" />
            <DisabledField label="Max discount" prefix="₹" value="" />
            <DisabledField label="Min order" prefix="₹" value="" />
            <DisabledField label="Uses per customer" value="" />
            <DisabledField label="Starts" type="date" value="" />
            <DisabledField label="Ends" type="date" value="" />
          </div>
          <span title={NOT_CONNECTED}><Button block icon="check" disabled>Create coupon</Button></span>
          <NotConnectedNote what="Creating, editing and pausing coupons" />
        </aside>
      </div>
    </>
  );
}
