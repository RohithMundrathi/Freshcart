'use client';
import { useCan } from '@/ui/admin/RoleProvider';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { inr } from '@/lib/format';
import { Button, Chip, ProduceArt, Switch, TextField } from '@/ui/fk';
import { DataTable } from '@/ui/admin/DataTable';
import { FilterBar } from '@/ui/admin/FilterBar';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { SidePanel } from '@/ui/admin/SidePanel';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { LOW_STOCK } from '@/features/dashboard/queries';
import { useCategories, useProducts, type ProductRow } from '../queries';

const catLabels = (p: ProductRow) => p.product_categories.map((c) => c.categories?.label).filter(Boolean) as string[];
const UNITS = ['bunch', 'kg', '500 g', '250 g', 'piece', 'dozen'];
const TAGS = ['Organic', 'Fresh', 'Best seller', 'New arrival', 'Today’s deal'];
const fieldCls = 'h-control-h w-full rounded-md border border-border-strong bg-surface px-s1-5 text-body text-ink';

const columns: ColumnDef<ProductRow, any>[] = [
  {
    accessorKey: 'name', header: 'Product',
    cell: ({ row: { original: p } }) => (
      <span className="flex items-center gap-s1-5">
        <ProduceArt art={p.art ?? 'basket'} tint={p.tint ?? 'neutral'} size={40} />
        <span><b className="block">{p.name}</b><span className="text-caption text-ink-muted">{p.origin ? `${p.origin} · ` : ''}per {p.unit}</span></span>
      </span>
    ),
  },
  { id: 'category', header: 'Category', accessorFn: (p) => catLabels(p).join(', ') || '–' },
  {
    accessorKey: 'price_paise', header: 'Price',
    cell: ({ row: { original: p } }) => (
      <span className="whitespace-nowrap"><b className="tabular-nums">{inr(p.price_paise)}</b> {p.mrp_paise > p.price_paise && <s className="text-caption text-ink-subtle">{inr(p.mrp_paise)}</s>}</span>
    ),
  },
  {
    accessorKey: 'stock', header: 'Stock',
    cell: ({ row: { original: p } }) => p.stock === 0 ? <StatusBadge tone="danger">Out of stock</StatusBadge>
      : p.stock < LOW_STOCK ? <StatusBadge tone="warning">{`${p.stock} ${p.unit}`}</StatusBadge> : <span className="tabular-nums">{p.stock} {p.unit}</span>,
  },
  {
    id: 'badges', header: 'Badges', enableSorting: false,
    cell: ({ row: { original: p } }) => <span className="flex flex-wrap gap-s0-5">{p.organic && <StatusBadge tone="success">Organic</StatusBadge>}{p.fresh && <StatusBadge tone="info">Fresh</StatusBadge>}{!p.organic && !p.fresh && '–'}</span>,
  },
  { accessorKey: 'is_active', header: 'Status', cell: (c) => <StatusBadge tone={c.getValue() ? 'success' : 'neutral'}>{c.getValue() ? 'Live' : 'Hidden'}</StatusBadge> },
];

export function ProductsView() {
  const { data, isPending, error, refetch } = useProducts();
  const cats = useCategories();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');
  const [form, setForm] = useState(false);
  const canEdit = useCan('products');

  const rows = useMemo(() => (data ?? []).filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase()) && (cat === 'all' || p.product_categories.some((c) => c.category_id === cat))), [data, search, cat]);
  const live = data?.filter((p) => p.is_active).length ?? 0;

  return (
    <>
      <PageHeader title="Products" subtitle={data ? `${live} live · ${data.length - live} hidden` : undefined}>
        <span title={NOT_CONNECTED}><Button variant="secondary" size="sm" icon="download" disabled>Bulk import CSV</Button></span>
        {canEdit && <Button size="sm" icon="plus" onClick={() => setForm(true)}>Add product</Button>}
      </PageHeader>
      <div className="mb-s2 flex flex-col gap-s1">
        <FilterBar search={search} onSearch={setSearch} placeholder="Search products" />
        {cats.data && cats.data.length > 0 && (
          <div className="flex flex-wrap gap-s1" role="group" aria-label="Filter by category">
            <Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>
            {cats.data.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</Chip>)}
          </div>
        )}
      </div>
      <DataTable columns={columns} data={rows} getRowId={(p) => p.id} loading={isPending} error={error ? 'Check your connection and try again.' : null}
        onRetry={() => refetch()} emptyTitle="No products found" emptyMessage="Try a different search or category." />
      {form && <ProductForm categories={cats.data ?? []} onClose={() => setForm(false)} />}
    </>
  );
}

/** Rendered to the design; no Edge Function writes products yet, so nothing here can be saved. */
function ProductForm({ categories, onClose }: { categories: { id: string; label: string }[]; onClose: () => void }) {
  const [v, setV] = useState({ name: '', category: '', unit: 'kg', price: '', mrp: '', stock: '', reorder: '', origin: '', description: '' });
  const [tags, setTags] = useState<string[]>([]);
  const [live, setLive] = useState(true);
  const set = (k: keyof typeof v) => (x: string) => setV((s) => ({ ...s, [k]: x }));
  const price = Number(v.price), mrp = Number(v.mrp);
  const off = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <SidePanel open title="Add product" onClose={onClose} footer={
      <div className="flex w-full flex-col gap-s1">
        <div className="flex gap-s1-5">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <span className="flex flex-1" title={NOT_CONNECTED}><Button block icon="check" disabled>{live ? 'Save & publish' : 'Save draft'}</Button></span>
        </div>
        <NotConnectedNote what="Saving products is" />
      </div>
    }>
      <div className="flex flex-col gap-s1-5">
        <div className="grid aspect-video place-items-center rounded-lg border border-dashed border-border-strong bg-tile-green text-body-sm text-ink-muted">Product photo</div>
        <TextField label="Product name" value={v.name} onChange={set('name')} placeholder="e.g. Baby spinach" />
        <div className="grid grid-cols-2 gap-s1-5">
          <label className="flex flex-col gap-s0-5 text-label">Category
            <select className={fieldCls} value={v.category} onChange={(e) => set('category')(e.target.value)}><option value="">Choose</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
          <label className="flex flex-col gap-s0-5 text-label">Sold per
            <select className={fieldCls} value={v.unit} onChange={(e) => set('unit')(e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
          <TextField label="Selling price" prefix={'₹'} inputMode="decimal" value={v.price} onChange={set('price')} />
          <TextField label="MRP" prefix={'₹'} inputMode="decimal" value={v.mrp} onChange={set('mrp')} />
          <TextField label="Opening stock" inputMode="numeric" value={v.stock} onChange={set('stock')} />
          <TextField label="Reorder at" inputMode="numeric" value={v.reorder} onChange={set('reorder')} />
        </div>
        {off > 0 && <p className="text-caption font-semibold text-brand-ink">Customers see {off}% off on the product card.</p>}
        <TextField label="Farm origin" value={v.origin} onChange={set('origin')} placeholder="e.g. Pune, Maharashtra" />
        <label className="flex flex-col gap-s0-5 text-label">Description
          <textarea rows={3} value={v.description} onChange={(e) => set('description')(e.target.value)} placeholder="What makes it fresh, how to store it"
            className="w-full resize-y rounded-md border border-border-strong bg-surface p-s1-5 text-body text-ink" /></label>
        <div className="flex flex-col gap-s1">
          <span className="text-label">Badges and placement</span>
          <div className="flex flex-wrap gap-s1">
            {TAGS.map((t) => <Chip key={t} soft active={tags.includes(t)} onClick={() => setTags((s) => s.includes(t) ? s.filter((x) => x !== t) : [...s, t])}>{t}</Chip>)}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-border py-s1">
          <span><b className="block text-body">Visible in app</b><span className="text-caption text-ink-muted">Off saves it as a draft</span></span>
          <Switch checked={live} onChange={setLive} label="Visible in app" />
        </div>
      </div>
    </SidePanel>
  );
}
