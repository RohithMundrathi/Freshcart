'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { CheckIcon, ExclamationTriangleIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { LOW_STOCK } from '@/features/dashboard/queries';
import { useToast } from '@/ui/admin/Providers';
import { ProduceArt } from '@/ui/admin/ProduceArt';
import { KpiTile } from '@/ui/admin/KpiTile';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useUpdateProduct } from '../mutations';
import { useStock, type StockRow } from '../queries';

const whole = (what: string) => z.coerce.number({ error: `Enter the ${what}.` }).int(`Enter the ${what} as a whole number.`);
const adjustSchema = z.object({
  stock: whole('units on hand').min(0, 'Stock can’t be below 0.'),
  price: whole('price').positive('The price must be above ₹0.'),
  mrp: whole('MRP').positive('The MRP must be above ₹0.'),
}).refine((v) => v.price <= v.mrp, { path: ['price'], message: 'The price can’t be above the MRP.' });
type AdjustValues = z.infer<typeof adjustSchema>;

const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);

/** Sets units on hand, selling price and MRP (whole rupees). Customers see it on their next catalogue load or cart check. */
function AdjustPanel({ p, onClose }: { p: StockRow; onClose: () => void }) {
  const toast = useToast();
  const save = useUpdateProduct();
  // Fields hold what was typed (strings); the schema turns them into numbers on submit.
  const { control, handleSubmit, formState: { errors } } = useForm<z.input<typeof adjustSchema>, unknown, AdjustValues>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { stock: p.stock, price: p.price_paise / 100, mrp: p.mrp_paise / 100 },
  });
  const submit = handleSubmit((v) => save.mutate(
    { product_id: p.id, stock: v.stock, price_paise: v.price * 100, mrp_paise: v.mrp * 100 },
    { onSuccess: (r) => toast('success', `${r.name} saved: ${r.stock} ${p.unit} at ${inr(r.price_paise ?? 0)}.`), onError: (e) => toast('error', e.message) },
  ));
  return (
    <Card>
      {/* Astryx has no Form component: FormLayout only arranges fields, so the native <form> owns submit. */}
      <form onSubmit={submit} noValidate aria-label={`Adjust ${p.name}`}>
        <VStack gap={1.5}>
          <HStack gap={1.5} vAlign="center">
            <ProduceArt art={p.art ?? ''} tint={p.tint ?? 'neutral'} size={48} />
            <StackItem size="fill">
              <VStack gap={0}>
                <Heading level={2}>Adjust {p.name}</Heading>
                <Text type="supporting">On hand {p.stock} {p.unit} · {inr(p.price_paise)}</Text>
              </VStack>
            </StackItem>
            <Button variant="ghost" size="sm" icon={<Icon icon={XMarkIcon} />} isIconOnly label="Close" onClick={onClose} />
          </HStack>
          <Controller name="stock" control={control} render={({ field }) => (
            <TextInput label={`Units on hand (${p.unit})`} inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} status={fieldError(errors.stock?.message)} />
          )} />
          <Grid columns={2} gap={1.5}>
            <Controller name="price" control={control} render={({ field }) => (
              <TextInput label="Price (₹)" inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} status={fieldError(errors.price?.message)} />
            )} />
            <Controller name="mrp" control={control} render={({ field }) => (
              <TextInput label="MRP (₹)" inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} status={fieldError(errors.mrp?.message)} />
            )} />
          </Grid>
          <Button type="submit" variant="primary" width="100%" icon={<Icon icon={CheckIcon} />} label="Save changes" isLoading={save.isPending} />
        </VStack>
      </form>
    </Card>
  );
}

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
    <VStack gap={2}>
      <PageHeader title="Inventory & stock" subtitle="Units on hand from the product catalogue. Reserved stock, reorder levels and wastage are not recorded yet." />
      <Grid columns={{ minWidth: 160, repeat: 'fit' }} gap={1.5} aria-label="Stock summary">
        {stats.map(([l, n, h]) => <KpiTile key={l} label={l} value={n} hint={h} />)}
      </Grid>
      <Grid columns={{ minWidth: 320, max: 2 }} gap={2} align="start">
        <Card padding={0}>
          <VStack gap={0}>
            <HStack gap={1} padding={2} vAlign="center" hAlign="between" wrap="wrap">
              <Heading level={2}>Stock levels</Heading>
              <SegmentedControl label="Filter stock" value={filter} onChange={(v) => setFilter(v as Filter)}>
                <SegmentedControlItem value="all" label="All" />
                <SegmentedControlItem value="low" label="Low and out" />
                <SegmentedControlItem value="ok" label="Healthy" />
              </SegmentedControl>
            </HStack>
            {q.isPending ? (
              <VStack gap={1.5} padding={2}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={20} index={i} />)}</VStack>
            ) : q.error ? (
              <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load stock" description="Check your connection and try again."
                actions={<Button label="Try again" onClick={() => q.refetch()} />} />
            ) : rows.length === 0 ? (
              <EmptyState title="No products" description="No product matches this filter." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>{['Product', 'On hand', 'Level', 'Listed', ''].map((h, i) => <TableHeaderCell key={i} scope="col">{h}</TableHeaderCell>)}</TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => {
                    const [l, t] = level(p);
                    return (
                      <TableRow key={p.id}>
                        <TableHeaderCell scope="row">
                          <HStack gap={1.5} vAlign="center"><ProduceArt art={p.art ?? ''} tint={p.tint ?? 'neutral'} size={36} /><Text weight="bold">{p.name}</Text></HStack>
                        </TableHeaderCell>
                        <TableCell><Text hasTabularNumbers textWrap="nowrap">{p.stock} {p.unit}</Text></TableCell>
                        <TableCell><StatusBadge tone={t}>{l}</StatusBadge></TableCell>
                        <TableCell>{p.is_active ? 'Yes' : 'Hidden'}</TableCell>
                        <TableCell><Button variant="ghost" size="sm" label="Adjust" onClick={() => setAdjId(p.id)} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </VStack>
        </Card>
        <VStack gap={2}>
          {adj && <AdjustPanel key={adj.id} p={adj} onClose={() => setAdjId(null)} />}
          <Card>
            <VStack gap={1.5}>
              <Heading level={2}>Stock movements</Heading>
              <EmptyState title="No movements recorded" description="Restocks, wastage and corrections are not logged by the backend yet." />
            </VStack>
          </Card>
        </VStack>
      </Grid>
    </VStack>
  );
}
