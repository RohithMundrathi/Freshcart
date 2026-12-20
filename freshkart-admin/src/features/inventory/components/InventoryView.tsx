'use client';
import { useState } from 'react';
import { inr } from '@/lib/format';
import { LOW_STOCK } from '@/features/dashboard/queries';
import { Button, Chip, EmptyState, ProduceArt, Skeleton } from '@/ui/fk';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useStock, type StockRow } from '../queries';

type Filter = 'all' | 'low' | 'ok';
const level = (p: StockRow): [string, Tone] => p.stock <= 0 ? ['Out', 'danger'] : p.stock < LOW_STOCK ? ['Low', 'warning'] : ['In stock', 'success'];

export function InventoryView() {
  const q = useStock();
  const [filter, setFilter] = useState<Filter>('all');
  const [adjId, setAdjId] = useState<string | null>(null);
  const all = q.data ?? [];
  const active = all.filter((p) => p.is_active);
  const out = active.filter((p) => p.stock <= 0).length;
  const low = active.filter((p) => p.stock > 0 && p.stock < LOW_STOCK).length;
  const value = all.reduce((s, p) => s + p.stock * p.price_paise, 0);
  const rows = all.filter((p) => filter === 'all' || (filter === 'low') === (p.stock < LOW_STOCK));
  const adj = all.find((p) => p.id === adjId) ?? null;

  const stats: [string, string, string][] = [
    ['Stock value', q.data ? inr(value) : '–', `${all.length} products at selling price`],
    ['Low stock', q.data ? String(low) : '–', `below ${LOW_STOCK} units`],
    ['Out of stock', q.data ? String(out) : '–', 'active products at zero'],
  ];

  return (
    <>
      <PageHeader title="Inventory & stock" subtitle="Units on hand from the product catalogue. Reserved stock, reorder levels and wastage are not recorded yet." />
      <section aria-label="Stock summary" className="mb-s2 grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-s1-5">
        {stats.map(([l, n, h]) => (
          <div key={l} className="rounded-lg border border-border bg-surface p-s2 shadow-sm">
            <div className="text-caption text-ink-muted">{l}</div>
            <div className="text-price-lg tabular-nums">{n}</div>
            <div className="text-caption text-ink-muted">{h}</div>
          </div>
        ))}
      </section>
      <div className="flex flex-wrap items-start gap-s2">
        <section className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-s1 p-s2">
            <h2 className="text-subtitle">Stock levels</h2>
            <div className="flex gap-s1" role="group" aria-label="Filter stock">
              <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All</Chip>
              <Chip active={filter === 'low'} onClick={() => setFilter('low')}>Low and out</Chip>
              <Chip active={filter === 'ok'} onClick={() => setFilter('ok')}>Healthy</Chip>
            </div>
          </div>
          {q.isPending ? (
            <div className="flex flex-col gap-s1-5 p-s2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} variant="line" />)}</div>
          ) : q.error ? (
            <EmptyState art="basket" icon="alert" title="We could not load stock" message="Check your connection and try again." action="Try again" onAction={() => q.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState art="basket" title="No products" message="No product matches this filter." />
          ) : (
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full min-w-[560px] border-collapse text-body-sm">
                <thead className="sticky top-0 bg-surface-sunken text-left text-label text-ink-muted">
                  <tr>{['Product', 'On hand', 'Level', 'Listed', ''].map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-s2 py-s1-5">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const [l, t] = level(p);
                    return (
                      <tr key={p.id} className="border-t border-border">
                        <th scope="row" className="px-s2 py-s1-5 text-left"><span className="flex items-center gap-s1-5"><ProduceArt art={p.art ?? ''} tint={p.tint ?? 'neutral'} size={36} /><b>{p.name}</b></span></th>
                        <td className="px-s2 py-s1-5 tabular-nums">{p.stock} {p.unit}</td>
                        <td className="px-s2 py-s1-5"><StatusBadge tone={t}>{l}</StatusBadge></td>
                        <td className="px-s2 py-s1-5">{p.is_active ? 'Yes' : 'Hidden'}</td>
                        <td className="px-s2 py-s1-5 text-right"><button type="button" onClick={() => setAdjId(p.id)} className="min-h-touch-min px-s0-5 font-semibold text-brand">Adjust</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-s2">
          {adj && (
            <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm" aria-label="Adjust stock">
              <div className="flex items-center gap-s1-5">
                <ProduceArt art={adj.art ?? ''} tint={adj.tint ?? 'neutral'} size={48} />
                <div className="flex-1"><h2 className="text-title">Adjust {adj.name}</h2><span className="text-caption text-ink-muted">On hand {adj.stock} {adj.unit}</span></div>
                <Button variant="ghost" size="sm" icon="x" ariaLabel="Close" onClick={() => setAdjId(null)} />
              </div>
              <fieldset disabled title={NOT_CONNECTED} className="m-0 flex flex-wrap gap-s1 border-0 p-0 opacity-[0.45]">{['Restock', 'Wastage', 'Count correction'].map((k) => <Chip key={k} active={k === 'Restock'}>{k}</Chip>)}</fieldset>
              <label className="flex flex-col gap-s0-5 text-label">Quantity
                <input disabled title={NOT_CONNECTED} className="h-control-h rounded-md border border-border-strong bg-surface-sunken px-s1-5 text-body text-ink-muted" />
              </label>
              <Button block icon="check" disabled title={NOT_CONNECTED}>Save adjustment</Button>
              <NotConnectedNote what="Stock adjustments" />
            </section>
          )}
          <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
            <h2 className="text-subtitle">Stock movements</h2>
            <EmptyState art="basket" title="No movements recorded" message="Restocks, wastage and corrections are not logged by the backend yet." />
          </section>
        </div>
      </div>
    </>
  );
}
