'use client';
import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Card } from '@astryxdesign/core/Card';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowDownTrayIcon, ChartBarIcon, CubeIcon, CurrencyRupeeIcon, ExclamationTriangleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { inr } from '@/lib/format';
import { BarChart } from '@/ui/admin/BarChart';
import { KpiTile } from '@/ui/admin/KpiTile';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { ORDER_CAP, RANGES, useReport, type RangeValue } from '../queries';
import { CardTitle } from '@/ui/admin/CardTitle';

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
    <VStack gap={3}>
      <PageHeader title="Reports" subtitle={`${current.label} · figures include GST and exclude cancelled orders`}>
        <HStack gap={1.5} vAlign="center" wrap="wrap">
          <SegmentedControl label="Report range" value={range} onChange={(v) => setRange(v as RangeValue)}>
            {RANGES.map((r) => <SegmentedControlItem key={r.value} value={r.value} label={r.label} />)}
          </SegmentedControl>
          <Button variant="secondary" size="sm" label="CSV" icon={<Icon icon={ArrowDownTrayIcon} />} isDisabled tooltip={NOT_CONNECTED} />
        </HStack>
      </PageHeader>

      {error ? (
        <Card><EmptyState icon={<Icon icon={ExclamationTriangleIcon} color="warning" />} title="We could not load the report" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => refetch()} />} /></Card>
      ) : (
        <VStack gap={3}>
          {data?.capped && <Banner status="warning" title={`Showing the latest ${ORDER_CAP.toLocaleString('en-IN')} orders in this range. Pick a shorter range for exact totals.`} />}
          <Grid columns={{ minWidth: 150, max: 4 }} gap={2}>
            <KpiTile loading={isPending} icon={CurrencyRupeeIcon} label="Revenue" value={inr(data?.revenue ?? 0)} hint="Cancelled orders excluded" />
            <KpiTile loading={isPending} icon={CubeIcon} label="Orders" value={String(data?.orders ?? 0)} hint={range === '1' ? 'Today so far' : `Last ${current.label.toLowerCase()}`} />
            <KpiTile loading={isPending} icon={ChartBarIcon} label="Average order value" value={data?.aov == null ? '–' : inr(data.aov)} />
            <KpiTile loading={isPending} icon={XCircleIcon} tone={data?.cancelled ? 'warning' : 'neutral'} label="Cancelled" value={data?.total ? `${((data.cancelled / data.total) * 100).toFixed(1)}%` : '–'} hint={data ? `${data.cancelled} of ${data.total} orders` : undefined} />
          </Grid>

          <Card>
            <VStack gap={2}>
              <CardTitle icon={ChartBarIcon}>{chartTitle}</CardTitle>
              {isPending ? <Skeleton height={160} />
                : !data.orders ? <EmptyState title="No orders in this range" description="Pick a longer range to see revenue." />
                : <BarChart label={chartTitle} data={data.buckets} format={inr} />}
            </VStack>
          </Card>

          <Grid columns={{ minWidth: 320, max: 2 }} gap={2}>
            <Card>
              <VStack gap={1.5}>
                <Heading level={2}>Sales by category</Heading>
                {isPending ? <VStack gap={1}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>
                  : !data.categories.length ? <EmptyState title="No category sales in this range" description="Sales by category show here once orders come in." />
                  : data.categories.map((c) => (
                    <ProgressBar key={c.name} label={c.name} value={c.value} max={topCat} hasValueLabel formatValueLabel={(v) => inr(v)} />
                  ))}
                <Text type="supporting">Line items at order prices. A product in several categories counts in each.</Text>
              </VStack>
            </Card>

            <Card>
              <VStack gap={1.5}>
                <Heading level={2}>Scheduled reports</Heading>
                {SCHEDULES.map(([title, detail]) => (
                  <Switch key={title} label={title} description={detail} value={false} isDisabled disabledMessage={NOT_CONNECTED}
                    labelPosition="start" labelSpacing="spread" width="100%" />
                ))}
                <NotConnectedNote what="Scheduled reports" />
              </VStack>
            </Card>
          </Grid>
        </VStack>
      )}
    </VStack>
  );
}
