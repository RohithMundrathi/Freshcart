'use client';
import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { BarChart } from '@/ui/admin/BarChart';
import { KpiTile } from '@/ui/admin/KpiTile';
import { PageHeader } from '@/ui/admin/PageHeader';
import { ORDER_CAP, RANGES, useInsights, type RangeValue } from '../queries';

const Bars = ({ title, rows, format = String, empty }: { title: string; rows?: { label: string; value: number }[]; format?: (n: number) => string; empty: string }) => {
  const max = Math.max(1, ...(rows ?? []).map((r) => r.value));
  return (
    <Card>
      <VStack gap={1.5}>
        <Heading level={2}>{title}</Heading>
        {!rows ? <Skeleton height={120} /> : rows.length === 0 ? <Text type="supporting">{empty}</Text>
          : rows.map((r) => <ProgressBar key={r.label} label={r.label} value={r.value} max={max} hasValueLabel formatValueLabel={(v) => format(v)} />)}
      </VStack>
    </Card>
  );
};

/** Which products sell, when customers order, how they pay and which slots fill: the numbers behind buying and staffing decisions. */
export function InsightsView() {
  const [range, setRange] = useState<RangeValue>('30');
  const { data, isPending, error, refetch } = useInsights(range);
  const label = RANGES.find((r) => r.value === range)!.label;

  return (
    <VStack gap={3}>
      <PageHeader title="Sales insights" subtitle={`Last ${label} · cancelled orders excluded`}>
        <SegmentedControl label="Insights range" value={range} onChange={(v) => setRange(v as RangeValue)}>
          {RANGES.map((r) => <SegmentedControlItem key={r.value} value={r.value} label={r.label} />)}
        </SegmentedControl>
      </PageHeader>
      {error ? <EmptyState title="We could not load the insights" description="Check your connection and try again." actions={<Button label="Try again" onClick={() => refetch()} />} /> : (
        <>
          {data?.capped && <Banner status="warning" title={`Showing the latest ${ORDER_CAP.toLocaleString('en-IN')} orders in this range. Pick a shorter range for exact figures.`} />}
          <Grid columns={{ minWidth: 200, max: 4 }} gap={2}>
            <KpiTile loading={isPending} label="Orders" value={String(data?.orders ?? 0)} hint={`Last ${label}`} />
            <KpiTile loading={isPending} label="Average order value" value={data?.aov == null ? '–' : inr(data.aov)} hint={data?.itemsPerOrder == null ? undefined : `${data.itemsPerOrder.toFixed(1)} items per order`} />
            <KpiTile loading={isPending} label="Busiest hour" value={data?.peakHour ?? '–'} hint="Most orders placed" />
            <KpiTile loading={isPending} label="Busiest day" value={data?.peakDay ?? '–'} hint="Most orders placed" />
          </Grid>
          <Grid columns={{ minWidth: 320, max: 2 }} gap={2}>
            <Card><VStack gap={2}><Heading level={2}>Orders by hour</Heading>{isPending ? <Skeleton height={240} /> : <BarChart label="Orders by hour of day" data={data.hours} />}</VStack></Card>
            <Card><VStack gap={2}><Heading level={2}>Orders by day of week</Heading>{isPending ? <Skeleton height={240} /> : <BarChart label="Orders by day of week" data={data.days} />}</VStack></Card>
          </Grid>
          <Grid columns={{ minWidth: 320, max: 2 }} gap={2}>
            <Bars title="Best sellers by revenue" rows={data?.byRevenue} format={inr} empty="No sales in this range." />
            <Bars title="Best sellers by units" rows={data?.byUnits} empty="No sales in this range." />
            <Bars title="How customers pay" rows={data?.payments} empty="No orders in this range." />
            <Bars title="Most booked slots" rows={data?.slots} empty="No orders in this range." />
          </Grid>
        </>
      )}
    </VStack>
  );
}
