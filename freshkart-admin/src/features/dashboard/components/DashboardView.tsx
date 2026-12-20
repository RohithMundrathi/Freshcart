'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useCan } from '@/ui/admin/RoleProvider';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { inr } from '@/lib/format';
import { useSetServiceMode, type ServiceMode } from '@/features/delivery/mutations';
import { useServiceStatus } from '@/features/delivery/queries';
import { ConfirmDialog, EmptyState, Icon, ServiceBanner, Skeleton } from '@/ui/fk';
import { BarChart } from '@/ui/admin/BarChart';
import { KpiTile } from '@/ui/admin/KpiTile';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { LOW_STOCK, useDashboard } from '../queries';

const MODES: { value: ServiceMode; label: string }[] = [{ value: 'normal', label: 'Normal' }, { value: 'rain', label: 'Rain mode' }, { value: 'closed', label: 'Closed' }];
const PIPELINE = [['placed', 'Placed'], ['confirmed', 'Confirmed'], ['packed', 'Packed'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered today'], ['cancelled', 'Cancelled']] as const;
const DASH = '–';

const Card = ({ title, link, children }: { title: string; link?: [string, string]; children: ReactNode }) => (
  <section className="min-w-0 rounded-lg border border-border bg-surface shadow-sm">
    <div className="flex items-center justify-between px-s2 py-s1-5">
      <h2 className="text-subtitle">{title}</h2>
      {link && <Link href={link[0]} className="text-label text-brand hover:text-brand-strong">{link[1]}</Link>}
    </div>
    {children}
  </section>
);

const Row = ({ children }: { children: ReactNode }) => (
  <li className="flex items-center justify-between gap-s1 border-t border-border px-s2 py-s1-5 text-body-sm">{children}</li>
);

export function DashboardView() {
  useRealtimeInvalidate('orders', [['dashboard']]);
  useRealtimeInvalidate('service_status', [['service']]);
  const { data, isPending, error, refetch } = useDashboard();
  const service = useServiceStatus();
  const set = useSetServiceMode();
  const toast = useToast();
  const canService = useCan('offers');
  const canAddProduct = useCan('products');
  const [pick, setPick] = useState<ServiceMode | null>(null);

  if (error) return <EmptyState art="basket" icon="alert" title="We could not load the dashboard" message="Check your connection and try again." action="Try again" onAction={() => refetch()} />;

  const mode = (service.data?.mode ?? 'normal') as ServiceMode;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const aov = data && data.today.orders > 0 ? inr(Math.round(data.today.revenue / data.today.orders)) : DASH;
  const max = Math.max(1, ...(data ? Object.values(data.pipeline) : [0]));
  const change = data?.change;

  return (
    <>
      <PageHeader title={greeting} subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
        <div role="radiogroup" aria-label="Store service mode" className="fk-tabs shrink-0">
          {MODES.map((m) => (
            <button key={m.value} type="button" role="radio" aria-checked={mode === m.value} aria-selected={mode === m.value}
              disabled={service.isPending || !canService} title={canService ? undefined : 'Your role cannot change the service mode'} onClick={() => m.value !== mode && setPick(m.value)} className="min-h-touch-min whitespace-nowrap px-s1-5">{m.label}</button>
          ))}
        </div>
        {canAddProduct && <Link href="/products" className="fk-btn fk-btn--primary fk-btn--sm no-underline"><Icon name="plus" size={18} />Add product</Link>}
      </PageHeader>

      <div className="flex flex-col gap-s3">
        {mode === 'rain' && <ServiceBanner mode="rain" title="Rain mode is live" message={service.data?.message ?? 'Customers see a rain fee and longer delivery times.'} animated={false} />}
        {mode === 'closed' && <ServiceBanner mode="closed" title="Store is closed to same-day orders" message={service.data?.message ?? 'Customers can only pre-order for another day.'} animated={false} />}

        <section aria-label="Today at a glance" className="grid grid-cols-2 gap-s1-5 lg:grid-cols-4">
          <KpiTile loading={isPending} icon="rupee" label="Revenue today" value={inr(data?.today.revenue ?? 0)} hint="Cancelled orders excluded" />
          <KpiTile loading={isPending} icon="package" label="Orders today" value={String(data?.today.orders ?? 0)} hint={`${data?.pipeline.out_for_delivery ?? 0} out for delivery`} />
          <KpiTile loading={isPending} icon="tag" label="Avg order value" value={aov} />
          <KpiTile loading={isPending} icon="grid" label="Low stock" value={`${data?.lowStock ?? 0} items`} hint={`Under ${LOW_STOCK} left`} />
        </section>

        <div className="flex flex-wrap gap-s2">
          <section className="min-w-0 flex-[2_1_320px] rounded-lg border border-border bg-surface p-s2 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-s1">
              <h2 className="text-subtitle">Revenue, last 14 days</h2>
              {data && <span className="text-body-sm text-ink-muted">{inr(data.total)} total · <b className="text-brand-ink">{change == null ? DASH : `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`}</b> vs previous 14 days</span>}
            </div>
            <div className="mt-s2">
              {isPending ? <Skeleton variant="card" />
                : data.total === 0 ? <p className="py-s4 text-center text-body-sm text-ink-muted">No orders in the last 14 days.</p>
                : <BarChart label="Revenue per day, last 14 days" data={data.days.map((d) => ({ label: d.label, value: d.revenue }))} format={inr} />}
            </div>
          </section>

          <section className="flex min-w-0 flex-[1_1_280px] flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
            <div className="flex items-baseline justify-between"><h2 className="text-subtitle">Live orders</h2><Link href="/orders" className="text-label text-brand hover:text-brand-strong">Open board</Link></div>
            {isPending ? <Skeleton variant="line" count={6} /> : PIPELINE.map(([key, label]) => (
              <div key={key} className="flex flex-col gap-s0-5">
                <span className="flex justify-between text-body-sm"><span>{label}</span><b className="tabular-nums">{data.pipeline[key]}</b></span>
                <span className="h-s1 overflow-hidden rounded-sm bg-surface-sunken">
                  <span className={`block h-full rounded-sm ${key === 'cancelled' ? 'bg-error' : 'bg-brand'}`} style={{ width: `${data.pipeline[key] ? Math.max(3, (data.pipeline[key] / max) * 100) : 0}%` }} />
                </span>
              </div>
            ))}
          </section>
        </div>

        <div className="flex flex-wrap gap-s2">
          <div className="min-w-0 flex-[1_1_360px]">
            <Card title="Low stock" link={['/inventory', 'Manage stock']}>
              {isPending ? <div className="p-s2"><Skeleton variant="line" count={3} /></div> : data.lowItems.length === 0
                ? <p className="p-s2 text-body-sm text-ink-muted">Nothing is running low.</p>
                : <ul className="m-0 list-none p-0">{data.lowItems.map((p) => (
                    <Row key={p.id}><b className="min-w-0 truncate">{p.name}</b><StatusBadge tone={p.stock === 0 ? 'danger' : 'warning'}>{`${p.stock} ${p.unit}`}</StatusBadge></Row>
                  ))}</ul>}
            </Card>
          </div>
          <div className="min-w-0 flex-[1_1_320px]">
            <Card title="Top sellers today" link={['/reports', 'Full report']}>
              {isPending ? <div className="p-s2"><Skeleton variant="line" count={3} /></div> : data.topSellers.length === 0
                ? <p className="p-s2 text-body-sm text-ink-muted">No sales yet today.</p>
                : <ul className="m-0 list-none p-0">{data.topSellers.map((s) => (
                    <Row key={s.name}><b className="min-w-0 flex-1 truncate">{s.name}</b><span className="tabular-nums text-ink-muted">{s.qty} sold</span><span className="tabular-nums">{inr(s.revenue)}</span></Row>
                  ))}</ul>}
            </Card>
          </div>
          <div className="min-w-0 flex-[1_1_280px]">
            <Card title="Riders" link={['/riders', 'View all']}>
              {isPending ? <div className="p-s2"><Skeleton variant="line" count={3} /></div> : data.riders.length === 0
                ? <p className="p-s2 text-body-sm text-ink-muted">No riders yet.</p>
                : <ul className="m-0 list-none p-0">{data.riders.map((r) => (
                    <li key={r.id} className="flex items-center gap-s1-5 border-t border-border px-s2 py-s1-5">
                      <span className="fk-avatar">{r.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
                      <span className="min-w-0 flex-1"><span className="block text-label">{r.name}</span><span className="text-caption text-ink-muted">{r.vehicle ?? DASH} · {r.deliveries} deliveries</span></span>
                    </li>
                  ))}</ul>}
            </Card>
          </div>
        </div>
      </div>

      <ConfirmDialog open={!!pick} title={`Switch to ${pick} mode?`} loading={set.isPending}
        message={pick === 'rain' ? 'Customers are notified and a rain fee is added to every bill.' : pick === 'closed' ? 'New orders for today are blocked and customers see the reopening time.' : 'The store takes same-day orders again.'}
        confirmLabel="Switch mode" cancelLabel="Keep current" onCancel={() => setPick(null)}
        onConfirm={() => pick && set.mutate({ mode: pick }, {
          onSuccess: () => { setPick(null); toast('success', `Service mode is now ${pick}.`); },
          onError: (e) => { setPick(null); toast('error', e.message); },
        })} />
    </>
  );
}
