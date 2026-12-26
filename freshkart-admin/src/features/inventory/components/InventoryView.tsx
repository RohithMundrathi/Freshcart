'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { AdjustmentsHorizontalIcon, ArchiveBoxIcon, CheckIcon, CubeIcon, CurrencyRupeeIcon, ExclamationCircleIcon, ExclamationTriangleIcon, MinusIcon, PlusIcon, TagIcon, XMarkIcon } from '@heroicons/react/24/outline';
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
import { TableScroll } from '@/ui/admin/DataTable';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useUpdateProduct } from '../mutations';
import { useStock, type StockRow } from '../queries';
import { CardTitle } from '@/ui/admin/CardTitle';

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
  const { control, handleSubmit, watch, setValue, formState: { errors } } = useForm<z.input<typeof adjustSchema>, unknown, AdjustValues>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { stock: p.stock, price: p.price_paise / 100, mrp: p.mrp_paise / 100 },
  });
  const submit = handleSubmit((v) => save.mutate(
    { product_id: p.id, stock: v.stock, price_paise: v.price * 100, mrp_paise: v.mrp * 100 },
    { onSuccess: (r) => toast('success', `${r.name} saved: ${r.stock} ${p.unit} at ${inr(r.price_paise ?? 0)}.`), onError: (e) => toast('error', e.message) },
  ));
  // Live preview of the change while typing; invalid input shows no preview (the field shows the error).
  const typed = Number(watch('stock'));
  const next = Number.isInteger(typed) && typed >= 0 ? typed : null;
  const diff = next === null ? 0 : next - p.stock;
  const bump = (n: number) => setValue('stock', Math.max(0, (next ?? p.stock) + n), { shouldValidate: true });
  const [nowLabel, nowTone] = level(p);
  const [nextLabel, nextTone] = next === null ? [nowLabel, nowTone] : level({ ...p, stock: next });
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
                <HStack gap={1} vAlign="center" wrap="wrap">
                  <StatusBadge tone={nowTone}>{nowLabel}</StatusBadge>
                  <Text type="supporting">{`${p.stock} ${p.unit} on hand · ${inr(p.price_paise)}`}</Text>
                </HStack>
              </VStack>
            </StackItem>
            <Button variant="ghost" size="sm" icon={<Icon icon={XMarkIcon} />} isIconOnly label="Close" onClick={onClose} />
          </HStack>
          <Card variant="green" padding={1.5}>
            <VStack gap={1.5}>
              <HStack gap={1} vAlign="end">
                <Button variant="secondary" isIconOnly icon={<Icon icon={MinusIcon} />} label={`Remove 1 ${p.unit}`} isDisabled={(next ?? p.stock) <= 0} onClick={() => bump(-1)} />
                <StackItem size="fill">
                  <Controller name="stock" control={control} render={({ field }) => (
                    <TextInput label={`Units on hand (${p.unit})`} startIcon={ArchiveBoxIcon} inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} status={fieldError(errors.stock?.message)} />
                  )} />
                </StackItem>
                <Button variant="secondary" isIconOnly icon={<Icon icon={PlusIcon} />} label={`Add 1 ${p.unit}`} onClick={() => bump(1)} />
              </HStack>
              <HStack gap={1} wrap="wrap" aria-label="Quick add">
                {[5, 10, 25, 50].map((n) => <Button key={n} variant="secondary" size="sm" icon={<Icon icon={PlusIcon} />} label={String(n)} onClick={() => bump(n)} />)}
              </HStack>
              <HStack gap={1} vAlign="center" wrap="wrap" aria-live="polite">
                <Text type="supporting">After saving:</Text>
                <Text weight="bold" hasTabularNumbers>{`${next ?? p.stock} ${p.unit}`}</Text>
                {diff !== 0 && <StatusBadge tone={diff > 0 ? 'success' : 'danger'}>{diff > 0 ? `+${diff}` : String(diff)}</StatusBadge>}
                <StatusBadge tone={nextTone}>{nextLabel}</StatusBadge>
              </HStack>
            </VStack>
          </Card>
          <Grid columns={2} gap={1.5}>
            <Controller name="price" control={control} render={({ field }) => (
              <TextInput label="Price (₹)" startIcon={TagIcon} inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} status={fieldError(errors.price?.message)} />
            )} />
            <Controller name="mrp" control={control} render={({ field }) => (
              <TextInput label="MRP (₹)" startIcon={CurrencyRupeeIcon} inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} status={fieldError(errors.mrp?.message)} />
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

  const stats: [string, string, string, typeof CubeIcon, 'accent' | 'warning' | 'error' | 'neutral'][] = [
    ['Stock value', q.data ? inr(value) : '–', `${all.length} products at selling price`, CurrencyRupeeIcon, 'accent'],
    ['Low stock', q.data ? String(low) : '–', `below ${LOW_STOCK} units`, ExclamationCircleIcon, low ? 'warning' : 'neutral'],
    ['Out of stock', q.data ? String(out) : '–', 'active products at zero', CubeIcon, out ? 'error' : 'neutral'],
  ];

  return (
    <VStack gap={3}>
      <PageHeader title="Inventory & stock" subtitle="Units on hand from the product catalogue. Reserved stock, reorder levels and wastage are not recorded yet." />
      <Grid columns={{ minWidth: 150, repeat: 'fit' }} gap={2} aria-label="Stock summary">
        {stats.map(([l, n, h, icon, tone]) => <KpiTile key={l} loading={q.isPending} icon={icon} tone={tone} label={l} value={n} hint={h} />)}
      </Grid>
      <HStack gap={2} wrap="wrap" vAlign="start">
        <StackItem size="fill"><Card padding={0}>
          <VStack gap={0}>
            <HStack gap={1} padding={2} vAlign="center" hAlign="between" wrap="wrap">
              <CardTitle icon={ArchiveBoxIcon}>Stock levels</CardTitle>
              <SegmentedControl label="Filter stock" value={filter} onChange={(v) => setFilter(v as Filter)}>
                <SegmentedControlItem value="all" label="All" />
                <SegmentedControlItem value="low" label="Low and out" />
                <SegmentedControlItem value="ok" label="Healthy" />
              </SegmentedControl>
            </HStack>
            {q.isPending ? (
              <VStack gap={1.5} padding={2}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={20} index={i} />)}</VStack>
            ) : q.error ? (
              <EmptyState icon={<Icon icon={ExclamationTriangleIcon} color="warning" />} title="We could not load stock" description="Check your connection and try again."
                actions={<Button variant="primary" label="Try again" onClick={() => q.refetch()} />} />
            ) : rows.length === 0 ? (
              <EmptyState title="No products" description="No product matches this filter." />
            ) : (
              <TableScroll columns={6} label="Stock levels">
              <Table>
                <TableHeader>
                  <TableRow>{['Product', 'On hand', 'Level', ''].map((h, i) => <TableHeaderCell key={i} scope="col">{h}</TableHeaderCell>)}</TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => {
                    const [l, t] = level(p);
                    return (
                      <TableRow key={p.id}>
                        <TableHeaderCell scope="row">
                          <HStack gap={1.5} vAlign="center"><ProduceArt art={p.art ?? ''} tint={p.tint ?? 'neutral'} size={32} /><StackItem size="fill"><VStack gap={0}><Text weight="bold" maxLines={1}>{p.name}</Text>{!p.is_active && <Text type="supporting">Hidden from the app</Text>}</VStack></StackItem></HStack>
                        </TableHeaderCell>
                        <TableCell><Text hasTabularNumbers textWrap="nowrap">{p.stock} {p.unit}</Text></TableCell>
                        <TableCell><StatusBadge tone={t}>{l}</StatusBadge></TableCell>
                        <TableCell><Button variant="secondary" size="sm" icon={<Icon icon={AdjustmentsHorizontalIcon} />} label="Adjust" aria-pressed={p.id === adjId} onClick={() => setAdjId(p.id)} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              </TableScroll>
            )}
          </VStack>
        </Card></StackItem>
        <StackItem><VStack gap={2} width={360} maxWidth="100%">
          {adj && <AdjustPanel key={adj.id} p={adj} onClose={() => setAdjId(null)} />}
          <Card>
            <VStack gap={1.5}>
              <Heading level={2}>Stock movements</Heading>
              <EmptyState title="No movements recorded" description="Restocks, wastage and corrections are not logged by the backend yet." />
            </VStack>
          </Card>
        </VStack></StackItem>
      </HStack>
    </VStack>
  );
}
