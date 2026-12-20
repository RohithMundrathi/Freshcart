'use client';
import { useState } from 'react';
import { inr } from '@/lib/format';
import { BarChart } from '@/ui/admin/BarChart';
import { KpiTile } from '@/ui/admin/KpiTile';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { Button, EmptyState, Skeleton, Switch, Tabs } from '@/ui/fk';
import { ORDER_CAP, RANGES, useReport, type RangeValue } from '../queries';

const SCHEDULES = [
  ['Daily summary', 'Emailed every night'],
  ['Weekly sales report', 'Emailed every Monday'],
  ['Low-stock digest', 'Emailed every morning'],
] as const;

export function ReportsView() {
  const [range, setRange] = useState<RangeValue>('30');
  const { data, isPending, error, refetch } = useReport(range);
  const current = RANGES.find((r) => r.value === range)!;
  const topCat = data?.categories[0]?.value || 1;
  const chartTitle = range === '1' ? 'Revenue by hour' : range === '90' ? 'Revenue by week' : 'Revenue by day';

  return (
    <>
      <PageHeader title="Reports" subtitle={`${current.label} · figures include GST and exclude cancelled orders`}>
        <Tabs tabs={RANGES.map((r) => ({ value: r.value, label: r.label }))} value={range} onChange={(v: RangeValue) => setRange(v)} />
        <Button variant="secondary" size="sm" icon="download" disabled title={NOT_CONNECTED}>CSV</Button>
      </PageHeader>

      {error ? (
        <EmptyState art="basket" icon="alert" title="We could not load the report" message="Check your connection and try again." action="Try again" onAction={() => refetch()} />
      ) : (
        <div className="flex flex-col gap-s3">
          {data?.capped && <p role="status" className="rounded-md bg-accent-subtle p-s1-5 text-body-sm text-accent-ink">Showing the latest {ORDER_CAP.toLocaleString('en-IN')} orders in this range. Pick a shorter range for exact totals.</p>}
          <div className="grid grid-cols-2 gap-s1-5 lg:grid-cols-4">
            <KpiTile loading={isPending} icon="rupee" label="Revenue" value={inr(data?.revenue ?? 0)} hint="Cancelled orders excluded" />
            <KpiTile loading={isPending} icon="receipt" label="Orders" value={String(data?.orders ?? 0)} hint={range === '1' ? 'Today so far' : `Last ${current.label.toLowerCase()}`} />
            <KpiTile loading={isPending} icon="bag" label="Average order value" value={data?.aov == null ? '–' : inr(data.aov)} />
            <KpiTile loading={isPending} icon="alert" label="Cancelled" value={data?.total ? `${((data.cancelled / data.total) * 100).toFixed(1)}%` : '–'} hint={data ? `${data.cancelled} of ${data.total} orders` : undefined} />
          </div>

          <section className="rounded-lg border border-border bg-surface p-s2 shadow-sm">
            <h2 className="mb-s2 text-subtitle">{chartTitle}</h2>
            {isPending ? <div className="h-40 rounded-md bg-surface-sunken" aria-busy="true" />
              : !data.orders ? <p className="py-s4 text-center text-body-sm text-ink-muted">No orders in this range.</p>
              : <BarChart label={chartTitle} data={data.buckets} format={inr} />}
          </section>

          <div className="grid gap-s2 lg:grid-cols-2">
            <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
              <h2 className="text-subtitle">Sales by category</h2>
              {isPending ? <Skeleton count={5} />
                : !data.categories.length ? <p className="py-s3 text-center text-body-sm text-ink-muted">No category sales in this range.</p>
                : data.categories.map((c) => (
                  <div key={c.name} className="flex items-center gap-s1-5" title={`${c.name}: ${inr(c.value)}`}>
                    <span className="w-28 shrink-0 truncate text-body-sm">{c.name}</span>
                    <span className="h-s1-5 flex-1 overflow-hidden rounded-full bg-surface-sunken"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (c.value / topCat) * 100)}%` }} /></span>
                    <b className="w-20 text-right text-body-sm tabular-nums">{inr(c.value)}</b>
                  </div>
                ))}
              <p className="text-caption text-ink-muted">Line items at order prices. A product in several categories counts in each.</p>
            </section>

            <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
              <h2 className="text-subtitle">Scheduled reports</h2>
              {SCHEDULES.map(([title, detail]) => (
                <div key={title} className="flex items-center gap-s1-5 opacity-60" title={NOT_CONNECTED}>
                  <span className="flex-1"><b className="block text-label">{title}</b><span className="text-caption text-ink-muted">{detail}</span></span>
                  <fieldset disabled className="m-0 border-0 p-0"><Switch checked={false} onChange={() => {}} label={title} /></fieldset>
                </div>
              ))}
              <NotConnectedNote what="Scheduled reports" />
            </section>
          </div>
        </div>
      )}
    </>
  );
}
