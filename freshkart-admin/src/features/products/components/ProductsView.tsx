'use client';
import { useCan } from '@/ui/admin/RoleProvider';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { ArrowDownTrayIcon, CheckIcon, CurrencyRupeeIcon, DocumentTextIcon, InformationCircleIcon, PhotoIcon, PlusIcon, Squares2X2Icon, TagIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { InputGroup, InputGroupText } from '@astryxdesign/core/InputGroup';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { ProduceArt } from '@/ui/admin/ProduceArt';
import { DataTable } from '@/ui/admin/DataTable';
import { FilterBar } from '@/ui/admin/FilterBar';
import { FormSection } from '@/ui/admin/FormSection';
import { NOT_CONNECTED } from '@/ui/admin/NotConnected';
import { useToast } from '@/ui/admin/Providers';
import { PageHeader } from '@/ui/admin/PageHeader';
import { SidePanel } from '@/ui/admin/SidePanel';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { LOW_STOCK } from '@/features/dashboard/queries';
import { useProductAction } from '../mutations';
import { useCategories, useProducts, type ProductRow } from '../queries';

const catLabels = (p: ProductRow) => p.product_categories.map((c) => c.categories?.label).filter(Boolean) as string[];
// What the mobile app can draw and sell (ArtName, Tint, Unit in the app's src/models/types.ts); the admin-products Edge Function checks the same lists.
const ARTS = ['tomato', 'potato', 'onion', 'carrot', 'cucumber', 'spinach', 'chilli', 'cauliflower', 'capsicum', 'broccoli',
  'apple', 'banana', 'lemon', 'beetroot', 'coriander', 'basket', 'organic', 'essentials'] as const;
const TINTS = ['neutral', 'red', 'orange', 'green', 'cream'] as const;
const UNITS = [{ value: 'kg', label: 'kg' }, { value: '500g', label: '500 g' }, { value: '250g', label: '250 g' }, { value: 'piece', label: 'piece' },
  { value: 'bunch', label: 'bunch' }, { value: 'dozen', label: 'dozen' }];
const TAGS = [['organic', 'Organic'], ['fresh', 'Fresh'], ['bestseller', 'Best seller'], ['arrival', 'New arrival'], ['deal', 'Today’s deal']] as const;

const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);
const rupees = (what: string) => z.string().trim().min(1, `Enter the ${what}.`)
  .pipe(z.coerce.number<string>({ error: `Enter the ${what} in rupees.` }).int(`Enter the ${what} in whole rupees.`).positive(`The ${what} must be above ₹0.`));
// Mirrors the admin-products Edge Function; the server re-checks all of it.
const productSchema = z.object({
  name: z.string().trim().min(2, 'The name needs at least 2 characters.').max(60, 'Keep the name under 60 characters.')
    .regex(/[a-zA-Z0-9]/, 'Use letters or numbers in the name.'),
  category_id: z.string().min(1, 'Choose a category.'),
  unit: z.enum(UNITS.map((u) => u.value) as [string, ...string[]], { error: 'Choose how it is sold.' }),
  price: rupees('price'),
  mrp: rupees('MRP'),
  stock: z.string().trim().min(1, 'Enter the opening stock.')
    .pipe(z.coerce.number<string>({ error: 'Enter the opening stock.' }).int('Enter whole units.').min(0, 'Stock can’t be below 0.').max(100_000, 'That’s more stock than we can hold.')),
  art: z.enum(ARTS, { error: 'Choose a picture from the list.' }),
  tint: z.enum(TINTS),
  origin: z.string().trim().max(80, 'Keep the farm origin under 80 characters.'),
  description: z.string().trim().max(500, 'Keep the description under 500 characters.'),
  tags: z.array(z.string()),
  is_active: z.boolean(),
  variant_group: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{0,40}$/, 'Use up to 40 lowercase letters, digits or dashes.'),
  pack_label: z.string().trim().max(20, 'Keep the pack size under 20 characters.'),
}).refine((v) => v.price <= v.mrp, { path: ['price'], message: 'The price can’t be above the MRP.' });
type ProductValues = z.infer<typeof productSchema>;
type RowAction = { kind: 'hide' | 'delete'; p: ProductRow };

const baseColumns: ColumnDef<ProductRow, any>[] = [
  {
    accessorKey: 'name', header: 'Product',
    cell: ({ row: { original: p } }) => (
      <HStack gap={1.5} vAlign="center">
        <ProduceArt art={p.art ?? 'basket'} tint={p.tint ?? 'neutral'} size={40} />
        <StackItem size="fill">
          <VStack gap={0}>
            <Text weight="bold" maxLines={1}>{p.name}</Text>
            <Text type="supporting" maxLines={1}>{p.origin ? `${p.origin} · ` : ''}per {p.unit}</Text>
          </VStack>
        </StackItem>
      </HStack>
    ),
  },
  { id: 'category', header: 'Category', accessorFn: (p) => catLabels(p).join(', ') || '–' },
  {
    accessorKey: 'price_paise', header: 'Price',
    cell: ({ row: { original: p } }) => (
      <HStack gap={0.5} vAlign="center">
        <Text weight="bold" hasTabularNumbers textWrap="nowrap">{inr(p.price_paise)}</Text>
        {p.mrp_paise > p.price_paise && <Text type="supporting" hasStrikethrough textWrap="nowrap">{inr(p.mrp_paise)}</Text>}
      </HStack>
    ),
  },
  {
    accessorKey: 'stock', header: 'Stock',
    cell: ({ row: { original: p } }) => p.stock === 0 ? <StatusBadge tone="danger">Out of stock</StatusBadge>
      : p.stock < LOW_STOCK ? <StatusBadge tone="warning">{`${p.stock} ${p.unit}`}</StatusBadge> : <Text hasTabularNumbers>{p.stock} {p.unit}</Text>,
  },
  {
    id: 'badges', header: 'Badges', enableSorting: false,
    cell: ({ row: { original: p } }) => (
      <HStack gap={0.5} wrap="wrap">{p.organic && <StatusBadge tone="success">Organic</StatusBadge>}{p.fresh && <StatusBadge tone="info">Fresh</StatusBadge>}{!p.organic && !p.fresh && '–'}</HStack>
    ),
  },
  { accessorKey: 'is_active', header: 'Status', cell: (c) => <StatusBadge tone={c.getValue() ? 'success' : 'neutral'}>{c.getValue() ? 'Live' : 'Hidden'}</StatusBadge> },
];

export function ProductsView() {
  const { data, isPending, error, refetch } = useProducts();
  const cats = useCategories();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');
  const [form, setForm] = useState(false);
  const [confirm, setConfirm] = useState<RowAction | null>(null);
  const canEdit = useCan('products');
  const toast = useToast();
  const act = useProductAction();

  const restore = (p: ProductRow) => act.mutate({ action: 'set_active', product_id: p.id, is_active: true }, {
    onSuccess: () => toast('success', `${p.name} is back in the app.`), onError: (e) => toast('error', e.message),
  });
  const columns = useMemo<ColumnDef<ProductRow, any>[]>(() => !canEdit ? baseColumns : [...baseColumns, {
    id: 'actions', header: '', enableSorting: false,
    cell: ({ row: { original: p } }) => (
      <MoreMenu label={`Actions for ${p.name}`} size="sm" alignment="end" items={[
        p.is_active
          ? { label: 'Hide from app', onClick: () => setConfirm({ kind: 'hide', p }) }
          : { label: 'Restore to app', onClick: () => restore(p) },
        { type: 'divider' },
        { label: 'Delete permanently', variant: 'destructive', onClick: () => setConfirm({ kind: 'delete', p }) },
      ]} />
    ),
  }], [canEdit]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => (data ?? []).filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase()) && (cat === 'all' || p.product_categories.some((c) => c.category_id === cat))), [data, search, cat]);
  const live = data?.filter((p) => p.is_active).length ?? 0;

  return (
    <VStack gap={3}>
      <PageHeader title="Products" subtitle={data ? `${live} live · ${data.length - live} hidden` : 'Prices, stock and what customers see in the app'}
        filters={
          <VStack gap={1}>
            <FilterBar search={search} onSearch={setSearch} placeholder="Search products" />
            {cats.data && cats.data.length > 0 && (
              <HStack gap={1} wrap="wrap" role="group" aria-label="Filter by category">
                <ToggleButton size="sm" label="All" isPressed={cat === 'all'} onPressedChange={() => setCat('all')}>All</ToggleButton>
                {cats.data.map((c) => <ToggleButton key={c.id} size="sm" label={c.label} isPressed={cat === c.id} onPressedChange={() => setCat(c.id)}>{c.label}</ToggleButton>)}
              </HStack>
            )}
          </VStack>
        }>
        <HStack gap={1} wrap="wrap">
          <Button variant="secondary" icon={<Icon icon={ArrowDownTrayIcon} />} label="Bulk import CSV" isDisabled tooltip={NOT_CONNECTED} />
          {canEdit && <Button variant="primary" icon={<Icon icon={PlusIcon} />} label="Add product" onClick={() => setForm(true)} />}
        </HStack>
      </PageHeader>
      <DataTable label="Products" minColumns={9} columns={columns} data={rows} getRowId={(p) => p.id} loading={isPending} error={error ? 'Check your connection and try again.' : null}
        onRetry={() => refetch()} emptyTitle="No products found" emptyMessage="Try a different search or category." />
      {form && <ProductForm categories={cats.data ?? []} onClose={() => setForm(false)} />}
      <AlertDialog isOpen={confirm?.kind === 'hide'} onOpenChange={(o) => { if (!o) setConfirm(null); }} title={`Hide ${confirm?.p.name ?? 'product'}?`}
        description="Customers won't see it; past orders are kept. You can restore it any time." actionLabel="Hide product" isActionLoading={act.isPending}
        onAction={() => confirm && act.mutate({ action: 'set_active', product_id: confirm.p.id, is_active: false }, {
          onSuccess: () => { toast('success', `${confirm.p.name} is hidden from the app.`); setConfirm(null); },
          onError: (e) => { toast('error', e.message); setConfirm(null); },
        })} />
      <AlertDialog isOpen={confirm?.kind === 'delete'} onOpenChange={(o) => { if (!o) setConfirm(null); }} title={`Delete ${confirm?.p.name ?? 'product'} permanently?`}
        description="This can't be undone. It is removed from carts and wishlists too. Products with orders or reviews can only be hidden."
        actionLabel="Delete product" isActionLoading={act.isPending}
        onAction={() => confirm && act.mutate({ action: 'delete', product_id: confirm.p.id }, {
          onSuccess: () => { toast('success', `${confirm.p.name} was deleted.`); setConfirm(null); },
          onError: (e) => { toast('error', e.message); setConfirm(null); },
        })} />
    </VStack>
  );
}


const RupeeInput = ({ label, value, onChange, error }: { label: string; value: string; onChange: (v: string) => void; error?: string }) => (
  <InputGroup label={label} status={fieldError(error)}>
    <InputGroupText>₹</InputGroupText>
    <TextInput label={label} isLabelHidden inputMode="numeric" value={value} onChange={(x) => onChange(x)} />
  </InputGroup>
);

/** Adds a product through the admin-products Edge Function, which re-checks every rule below. */
function ProductForm({ categories, onClose }: { categories: { id: string; label: string }[]; onClose: () => void }) {
  const toast = useToast();
  const save = useProductAction();
  const { control, handleSubmit, watch, formState: { errors } } = useForm<z.input<typeof productSchema>, unknown, ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: { name: '', category_id: '', unit: 'kg', price: '', mrp: '', stock: '', art: 'basket', tint: 'neutral', origin: '', description: '', tags: [], is_active: true, variant_group: '', pack_label: '' },
  });
  const [price, mrp, art, tint, live] = watch(['price', 'mrp', 'art', 'tint', 'is_active']).map(String) as string[];
  const off = Number(mrp) > Number(price) && Number(price) > 0 ? Math.round(((Number(mrp) - Number(price)) / Number(mrp)) * 100) : 0;
  const submit = handleSubmit((v) => {
    if (save.isPending) return;
    save.mutate({
      action: 'create', name: v.name, category_id: v.category_id, unit: v.unit, price_paise: v.price * 100, mrp_paise: v.mrp * 100, stock: v.stock,
      art: v.art, tint: v.tint, origin: v.origin || undefined, description: v.description || undefined,
      organic: v.tags.includes('organic'), fresh: v.tags.includes('fresh'), tags: v.tags.filter((t) => t !== 'organic' && t !== 'fresh'), is_active: v.is_active,
      variant_group: v.variant_group || undefined, pack_label: v.pack_label || undefined,
    }, {
      onSuccess: (r) => { toast('success', r.is_active ? `${r.name} is live in the app.` : `${r.name} saved as hidden.`); onClose(); },
      onError: (e) => toast('error', e.message),
    });
  });

  return (
    <SidePanel open isForm width={600} icon={TagIcon} title="Add product" subtitle="It shows in the app as soon as you publish it." onClose={onClose} footer={
      <HStack gap={1.5} width="100%" vAlign="center" wrap="wrap">
        <StackItem size="fill">
          <Controller name="is_active" control={control} render={({ field }) => (
            <Switch label={field.value ? 'Visible in app' : 'Hidden'} description={field.value ? 'Customers can buy it' : 'Restore it from the list later'} value={field.value} onChange={(x) => field.onChange(x)} />
          )} />
        </StackItem>
        <Button variant="secondary" label="Cancel" onClick={onClose} />
        <Button type="submit" form="add-product" variant="primary" icon={<Icon icon={CheckIcon} />} label={live === 'true' ? 'Save & publish' : 'Save as hidden'} isLoading={save.isPending} />
      </HStack>
    }>
      {/* Astryx has no Form component: the native <form> owns submit; the footer button points at it by id. */}
      <form id="add-product" onSubmit={submit} noValidate aria-label="Add product">
        <VStack gap={4}>
          <FormSection title="Picture" description="Photos are added in Supabase Storage for now; this drawing shows until then." icon={PhotoIcon}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Card variant="green" elevation="low"><Center minHeight={128}><ProduceArt art={art} tint={tint} size={96} label="Product picture" /></Center></Card>
              <StackItem size="fill">
                <VStack gap={1.5}>
                  <Controller name="art" control={control} render={({ field }) => (
                    <Selector label="Drawing" value={field.value} onChange={field.onChange} hasSearch status={fieldError(errors.art?.message)}
                      options={ARTS.map((a) => ({ value: a, label: a[0].toUpperCase() + a.slice(1), icon: <ProduceArt art={a} tint={tint} size={24} /> }))} />
                  )} />
                  <Controller name="tint" control={control} render={({ field }) => (
                    <Selector label="Tile colour" value={field.value} onChange={field.onChange} options={TINTS.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))} />
                  )} />
                </VStack>
              </StackItem>
            </HStack>
          </FormSection>

          <FormSection title="Basics" description="How customers find it." icon={InformationCircleIcon}>
            <Controller name="name" control={control} render={({ field }) => (
              <TextInput label="Product name" value={field.value} onChange={(x) => field.onChange(x)} placeholder="e.g. Baby spinach" status={fieldError(errors.name?.message)} />
            )} />
            <Grid columns={{ minWidth: 180, max: 2 }} gap={1.5}>
              <Controller name="category_id" control={control} render={({ field }) => (
                <Selector label="Category" placeholder="Choose" value={field.value} onChange={field.onChange} status={fieldError(errors.category_id?.message)}
                  options={categories.map((c) => ({ value: c.id, label: c.label }))} />
              )} />
              <Controller name="unit" control={control} render={({ field }) => (
                <Selector label="Sold per" value={field.value} onChange={field.onChange} options={UNITS} status={fieldError(errors.unit?.message)} />
              )} />
            </Grid>
          </FormSection>

          <FormSection title="Price and stock" description="Whole rupees. MRP above the price shows a discount badge." icon={CurrencyRupeeIcon}>
            <Grid columns={{ minWidth: 180, max: 2 }} gap={1.5}>
              <Controller name="price" control={control} render={({ field }) => (
                <RupeeInput label="Selling price" value={String(field.value ?? '')} onChange={field.onChange} error={errors.price?.message} />
              )} />
              <Controller name="mrp" control={control} render={({ field }) => (
                <RupeeInput label="MRP" value={String(field.value ?? '')} onChange={field.onChange} error={errors.mrp?.message} />
              )} />
              <Controller name="stock" control={control} render={({ field }) => (
                <TextInput label="Opening stock" inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} status={fieldError(errors.stock?.message)} />
              )} />
              <TextInput label="Reorder at" inputMode="numeric" value="" isDisabled disabledMessage={NOT_CONNECTED} />
            </Grid>
            {off > 0 && <Card variant="green" padding={1.5}><Text weight="semibold">{`Customers see ${off}% off on the product card.`}</Text></Card>}
          </FormSection>

          <FormSection title="Pack sizes" description="Products with the same pack group show as sizes of one item in the cart." icon={Squares2X2Icon}>
            <Grid columns={{ minWidth: 180, max: 2 }} gap={1.5}>
              <Controller name="variant_group" control={control} render={({ field }) => (
                <TextInput label="Pack group" isOptional value={field.value ?? ''} onChange={(x) => field.onChange(x)} placeholder="e.g. tomato" status={fieldError(errors.variant_group?.message)} />
              )} />
              <Controller name="pack_label" control={control} render={({ field }) => (
                <TextInput label="Pack size" isOptional value={field.value ?? ''} onChange={(x) => field.onChange(x)} placeholder="e.g. 5 kg" status={fieldError(errors.pack_label?.message)} />
              )} />
            </Grid>
          </FormSection>

          <FormSection title="Details" description="Shown on the product page." icon={DocumentTextIcon}>
            <Controller name="origin" control={control} render={({ field }) => (
              <TextInput label="Farm origin" isOptional value={field.value ?? ''} onChange={(x) => field.onChange(x)} placeholder="e.g. Pune, Maharashtra" status={fieldError(errors.origin?.message)} />
            )} />
            <Controller name="description" control={control} render={({ field }) => (
              <TextArea label="Description" isOptional rows={3} value={field.value ?? ''} onChange={(x) => field.onChange(x)} placeholder="What makes it fresh, how to store it" status={fieldError(errors.description?.message)} />
            )} />
            <Controller name="tags" control={control} render={({ field }) => (
              <VStack gap={1}>
                <Text type="label">Badges and placement</Text>
                <HStack gap={1} wrap="wrap">
                  {TAGS.map(([t, label]) => (
                    <ToggleButton key={t} size="sm" label={label} isPressed={field.value.includes(t)}
                      onPressedChange={() => field.onChange(field.value.includes(t) ? field.value.filter((x) => x !== t) : [...field.value, t])}>{label}</ToggleButton>
                  ))}
                </HStack>
              </VStack>
            )} />
          </FormSection>
        </VStack>
      </form>
    </SidePanel>
  );
}
