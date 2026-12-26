'use client';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { PlusIcon } from '@heroicons/react/24/outline';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { DataTable } from '@/ui/admin/DataTable';
import { DisabledField } from '@/ui/admin/DisabledField';
import { NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { useCan } from '@/ui/admin/RoleProvider';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useCouponAction } from '../mutations';
import { couponStatus, useCoupons, type CouponRow, type CouponStatus } from '../queries';
import { CouponForm } from './CouponForm';
import { SignupCreditCard } from './SignupCreditCard';
import { MegaphoneIcon, ReceiptPercentIcon, TicketIcon } from '@heroicons/react/24/outline';
import { KpiTile } from '@/ui/admin/KpiTile';
import { CardTitle } from '@/ui/admin/CardTitle';

// pct values are percent, flat values are paise, delivery coupons carry no value.
const offer = (c: CouponRow) => {
  const base = c.type === 'pct' ? `${c.value}% off${c.cap_paise ? `, up to ${inr(c.cap_paise)}` : ''}` : c.type === 'flat' ? `${inr(c.value)} off` : 'Free delivery';
  return c.first_order_only ? `${base}, first order` : base;
};
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const ends = (c: CouponRow) => (c.starts_at && new Date(c.starts_at) > new Date() ? `Starts ${day(c.starts_at)}` : c.expires_at ? `Ends ${day(c.expires_at)}` : 'No end date');
const used = (c: CouponRow) => `${c.used} / ${c.max_uses ?? 'no limit'}${c.per_user_limit ? ` · ${c.per_user_limit} per customer` : ''}`;

// Three columns plus actions so the table fits a 360px phone; each cell stacks its details.
const baseColumns: ColumnDef<CouponRow, any>[] = [
  { accessorKey: 'code', header: 'Coupon', cell: ({ row: { original: c } }) => (
    <VStack gap={0.5}><Text weight="bold" color="accent">{c.code}</Text><Text>{offer(c)}</Text><Text type="supporting">{c.min_paise ? `Min order ${inr(c.min_paise)}` : 'Any order'}</Text></VStack>
  ) },
  { accessorKey: 'used', header: 'Used', cell: (c) => <Text hasTabularNumbers>{used(c.row.original)}</Text> },
  { id: 'status', header: 'Status', accessorFn: (c) => couponStatus(c), cell: (c) => (
    <VStack gap={0.5} hAlign="start"><StatusBadge tone={TONE[c.getValue() as CouponStatus]}>{c.getValue()}</StatusBadge><Text type="supporting">{ends(c.row.original)}</Text></VStack>
  ) },
];
const TONE: Record<CouponStatus, Tone> = { Active: 'success', Paused: 'neutral', Scheduled: 'info', Expired: 'warning' };

export function OffersView() {
  const { data, isPending, error, refetch } = useCoupons();
  const canEdit = useCan('offers');
  const toast = useToast();
  const act = useCouponAction();
  const [form, setForm] = useState<{ coupon: CouponRow | null } | null>(null);
  const [pausing, setPausing] = useState<CouponRow | null>(null);
  const setActive = (c: CouponRow, active: boolean) => act.mutate({ action: 'set_active', code: c.code, active }, {
    onSuccess: () => { toast('success', active ? `${c.code} is live again.` : `${c.code} is paused. Customers can’t use it.`); setPausing(null); },
    onError: (e) => { toast('error', e.message); setPausing(null); },
  });
  const columns = useMemo<ColumnDef<CouponRow, any>[]>(() => !canEdit ? baseColumns : [...baseColumns, {
    id: 'actions', header: '', enableSorting: false,
    cell: ({ row: { original: c } }) => (
      <MoreMenu label={`Actions for ${c.code}`} size="sm" alignment="end" items={[
        { label: 'Edit', onClick: () => setForm({ coupon: c }) },
        c.active ? { label: 'Pause', onClick: () => setPausing(c) } : { label: 'Resume', onClick: () => setActive(c, true) },
      ]} />
    ),
  }], [canEdit]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <VStack gap={3}>
      <PageHeader title="Offers & coupons" subtitle="Coupons, new-customer credit and the home banner">
        {canEdit && <Button variant="primary" icon={<Icon icon={PlusIcon} />} label="New coupon" onClick={() => setForm({ coupon: null })} />}
      </PageHeader>
      <Grid columns={{ minWidth: 150, repeat: 'fit' }} gap={2} aria-label="Coupon summary">
        <KpiTile loading={isPending} icon={TicketIcon} label="Live coupons" value={data ? String(data.coupons.filter((c) => couponStatus(c) === 'Active').length) : '–'} hint={data ? `${data.coupons.length} in total` : undefined} />
        <KpiTile loading={isPending} icon={ReceiptPercentIcon} label="Redemptions" value={data ? data.redemptions.toLocaleString('en-IN') : '–'} hint="On orders that were not cancelled" />
      </Grid>
      <VStack gap={1} as="section">
        <CardTitle icon={TicketIcon} description="Create, edit and pause the codes customers apply at checkout.">Coupons</CardTitle>
        <DataTable label="Coupons" minColumns={6} columns={columns} data={data?.coupons ?? []} getRowId={(c) => c.code} loading={isPending} error={error ? 'Check your connection and try again.' : null}
          onRetry={() => refetch()} emptyTitle="No coupons yet" emptyMessage={canEdit ? 'Create one with New coupon.' : 'Coupons will show up here once they exist.'} />
        <Text type="supporting">Used counts redemptions on orders that were not cancelled. Paused coupons are hidden from customers; coupons can’t be deleted once created.</Text>
      </VStack>
      <Grid columns={{ minWidth: 340, max: 2 }} gap={2} align="start">
        <SignupCreditCard />
        <Card>
          <VStack gap={1.5}>
            <CardTitle icon={MegaphoneIcon} tone="neutral">Home banner</CardTitle>
            <Grid columns={{ minWidth: 200, max: 2 }} gap={1.5}><DisabledField label="Headline" value="" /><DisabledField label="Offer line" value="" /></Grid>
            <NotConnectedNote what="The home banner" />
          </VStack>
        </Card>
      </Grid>
      {form && <CouponForm key={form.coupon?.code ?? 'new'} coupon={form.coupon} onClose={() => setForm(null)} />}
      <AlertDialog isOpen={!!pausing} onOpenChange={(o) => { if (!o) setPausing(null); }} title={`Pause ${pausing?.code ?? 'coupon'}?`}
        description="Customers won’t see it and checkout will refuse it. Orders already placed keep their discount. You can resume it any time."
        actionLabel="Pause coupon" isActionLoading={act.isPending} onAction={() => pausing && setActive(pausing, false)} />
    </VStack>
  );
}
