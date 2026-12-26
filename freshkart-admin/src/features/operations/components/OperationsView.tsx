'use client';
import NextLink from 'next/link';
import { useMemo } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useRiders } from '@/features/orders/queries';
import { KpiTile } from '@/ui/admin/KpiTile';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { ROW_CAP, STUCK_MIN, WINDOW_DAYS, useOperations } from '../queries';

const STATUS: Record<string, string> = { placed: 'New, not accepted', confirmed: 'Accepted, not packed', packed: 'Packed, no rider', out_for_delivery: 'Out for delivery' };
const age = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);

/** Where today's operation is stuck, and how delivery is going: what an operations lead checks first thing and all day. */
export function OperationsView() {
  useRealtimeInvalidate('orders', [['operations']]);
  const { data, isPending, error, refetch } = useOperations();
  const riders = useRiders();
  const name = useMemo(() => new Map((riders.data ?? []).map((r) => [r.id, r.name])), [riders.data]);
  const maxReason = Math.max(1, ...(data?.reasons ?? []).map((r) => r.value));
  const maxSlot = Math.max(1, ...(data?.slotsToday ?? []).map((r) => r.value));

  return (
    <VStack gap={3}>
      <PageHeader title="Operations health" subtitle="Live trouble spots, plus the last 7 days of delivery performance">
        <Button as={NextLink} href="/orders" variant="secondary" size="sm" label="Open orders" />
      </PageHeader>
      {error ? <EmptyState title="We could not load operations" description="Check your connection and try again." actions={<Button label="Try again" onClick={() => refetch()} />} /> : (
        <>
          {data?.capped && <Banner status="warning" title={`Showing the latest ${ROW_CAP.toLocaleString('en-IN')} orders of the last ${WINDOW_DAYS} days. Figures may be incomplete.`} />}
          <Grid columns={{ minWidth: 200, max: 4 }} gap={2}>
            <KpiTile loading={isPending} label="Needs attention" value={String(data?.attention.length ?? 0)} hint="Orders waiting too long" />
            <KpiTile loading={isPending} label="Delivered today" value={`${data?.deliveredToday ?? 0} of ${data?.ordersToday ?? 0}`} hint="Orders placed today" />
            <KpiTile loading={isPending} label="Average delivery time" value={data?.avgMinToday == null ? '–' : age(data.avgMinToday)} hint="Placed to delivered, today. Includes the wait for a booked slot." />
            <KpiTile loading={isPending} label="Cancelled today" value={data?.cancelRateToday == null ? '–' : `${data.cancelRateToday}%`} hint="Of orders placed today" />
          </Grid>

          <Card>
            <VStack gap={1.5}>
              <Heading level={2}>Needs attention now</Heading>
              <Text type="supporting">{`Waiting longer than: ${Object.entries(STUCK_MIN).map(([s, m]) => `${STATUS[s].toLowerCase()} ${m} min`).join(' · ')}`}</Text>
              {isPending ? <Skeleton height={64} /> : data.attention.length === 0 ? <Text type="supporting">Nothing is stuck. Every open order is moving.</Text> : (
                <List hasDividers edge="flush">
                  {data.attention.map((o) => (
                    <ListItem key={o.id} label={`${o.public_id} · ${STATUS[o.status]}`} description={`${inr(o.total_paise)} · placed ${age(o.waiting)} ago`}
                      endContent={<HStack gap={1} vAlign="center"><StatusBadge tone={o.waiting >= STUCK_MIN[o.status] * 2 ? 'danger' : 'warning'}>{age(o.waiting)}</StatusBadge><Link as={NextLink} href="/orders" type="label">Open</Link></HStack>} />
                  ))}
                </List>
              )}
            </VStack>
          </Card>

          <Grid columns={{ minWidth: 320, max: 2 }} gap={2}>
            <Card>
              <VStack gap={1.5}>
                <Heading level={2}>Rider performance, last 7 days</Heading>
                {isPending ? <Skeleton height={96} /> : data.riders.length === 0 ? <Text type="supporting">No completed deliveries with a rider yet.</Text> : (
                  <List hasDividers edge="flush">
                    {data.riders.map((r) => (
                      <ListItem key={r.id} label={name.get(r.id) ?? 'Rider'} description={r.avgMin == null ? undefined : `Average ${age(r.avgMin)} from order to door`}
                        endContent={<Text hasTabularNumbers weight="semibold">{`${r.delivered} delivered`}</Text>} />
                    ))}
                  </List>
                )}
              </VStack>
            </Card>
            <Card>
              <VStack gap={1.5}>
                <Heading level={2}>Today by slot</Heading>
                {isPending ? <Skeleton height={96} /> : data.slotsToday.length === 0 ? <Text type="supporting">No orders today.</Text>
                  : data.slotsToday.map((s) => <ProgressBar key={s.label} label={s.label} value={s.value} max={maxSlot} hasValueLabel formatValueLabel={(v) => String(v)} />)}
              </VStack>
            </Card>
            <Card>
              <VStack gap={1.5}>
                <Heading level={2}>Why orders are cancelled</Heading>
                {isPending ? <Skeleton height={96} /> : data.reasons.length === 0 ? <Text type="supporting">No cancellations in the last 7 days.</Text>
                  : data.reasons.map((r) => <ProgressBar key={r.label} label={r.label} value={r.value} max={maxReason} variant="error" hasValueLabel formatValueLabel={(v) => String(v)} />)}
              </VStack>
            </Card>
          </Grid>
        </>
      )}
    </VStack>
  );
}
