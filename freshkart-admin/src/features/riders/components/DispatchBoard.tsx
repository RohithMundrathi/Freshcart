'use client';
import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { TruckIcon } from '@heroicons/react/24/outline';
import { inr } from '@/lib/format';
import { useAdvanceOrder } from '@/features/orders/mutations';
import { useOrders, type OrderRow } from '@/features/orders/queries';
import { useToast } from '@/ui/admin/Providers';
import { useCan } from '@/ui/admin/RoleProvider';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { useRiderBoard, type RiderRow } from '../queries';

const LATE_MIN = 45; // shortcut: fixed threshold, move to the delivery settings when ops want to tune it
const minutes = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
const age = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
const who = (o: OrderRow) => (o.address && typeof o.address === 'object' && 'name' in o.address && typeof o.address.name === 'string' ? o.address.name : 'Customer');
const where = (o: OrderRow) => (o.address && typeof o.address === 'object' && 'line1' in o.address && typeof o.address.line1 === 'string' ? o.address.line1 : '');

const Note = ({ children }: { children: string }) => <VStack padding={2}><Text type="supporting">{children}</Text></VStack>;
const Lines = () => <VStack gap={1.5} padding={2}>{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>;

function PackedRow({ o, riders, canEdit }: { o: OrderRow; riders: RiderRow[]; canEdit: boolean }) {
  const advance = useAdvanceOrder();
  const toast = useToast();
  const free = riders.filter((r) => !r.now);
  const [pick, setPick] = useState('');
  const rider = pick || free[0]?.id || '';
  const m = minutes(o.placed_at);
  // Free partners first so the default choice is the one who can leave now.
  const options = [...free, ...riders.filter((r) => r.now)].map((r) => ({ value: r.id, label: `${r.name}${r.now ? ` · on ${r.now}` : ''}` }));

  return (
    <HStack gap={1.5} vAlign="center" wrap="wrap" padding={2}>
      <StackItem size="fill">
        <VStack gap={0}>
          <HStack gap={1} vAlign="center" wrap="wrap">
            <Text weight="bold">{o.public_id}</Text>
            {m >= LATE_MIN && <StatusBadge tone="warning">{`Waiting ${age(m)}`}</StatusBadge>}
          </HStack>
          <Text type="supporting">{[who(o), where(o), o.slot_label, inr(o.total_paise)].filter(Boolean).join(' · ')}</Text>
        </VStack>
      </StackItem>
      {canEdit && (
        <HStack gap={1} vAlign="center" wrap="wrap">
          <Selector label={`Rider for ${o.public_id}`} isLabelHidden size="sm" placeholder="Choose a rider" options={options} value={rider} onChange={setPick} width={200} />
          <Button variant="primary" size="sm" label="Hand to rider" icon={<Icon icon={TruckIcon} />} isDisabled={!rider} isLoading={advance.isPending}
            onClick={() => advance.mutate({ orderId: o.id, riderId: rider }, {
              onSuccess: (r) => toast('success', `${r.public_id} is out for delivery.`),
              onError: (e) => toast('error', e.message),
            })} />
        </HStack>
      )}
    </HStack>
  );
}

/** What dispatch needs at a glance: orders packed and waiting for a rider, and orders already on the road. */
export function DispatchBoard() {
  // Ages are computed at render, so re-render each minute to keep "waiting" and "since order" honest between refetches.
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  const orders = useOrders();
  const board = useRiderBoard();
  const canEdit = useCan('orders');
  const riders = board.data ?? [];
  const byId = new Map(riders.map((r) => [r.id, r.name]));
  // Online orders still awaiting payment can't move yet; the server refuses them, so they aren't offered here.
  const packed = (orders.data ?? []).filter((o) => o.status === 'packed' && o.payment_status !== 'pending').sort((a, b) => a.placed_at.localeCompare(b.placed_at));
  const out = (orders.data ?? []).filter((o) => o.status === 'out_for_delivery').sort((a, b) => a.placed_at.localeCompare(b.placed_at));
  const loading = orders.isPending || board.isPending;

  return (
    <Grid columns={{ minWidth: 340, max: 2 }} gap={2} align="start">
      <Card padding={0}>
        <VStack gap={0}>
          <HStack gap={1} padding={2} paddingBlockEnd={0} vAlign="center" hAlign="between">
            <Heading level={2}>Ready to dispatch</Heading>
            {!loading && <StatusBadge tone={packed.length ? 'warning' : 'neutral'}>{`${packed.length} waiting`}</StatusBadge>}
          </HStack>
          {loading ? <Lines /> : packed.length === 0
            ? <Note>No packed orders are waiting. Orders appear here once they are marked packed.</Note>
            : packed.map((o) => <PackedRow key={o.id} o={o} riders={riders} canEdit={canEdit} />)}
          {!loading && packed.length > 0 && riders.length === 0 && <Note>No delivery partners yet, so orders can’t be handed over.</Note>}
        </VStack>
      </Card>

      <Card padding={0}>
        <VStack gap={0}>
          <HStack gap={1} padding={2} paddingBlockEnd={0} vAlign="center" hAlign="between">
            <Heading level={2}>Out for delivery</Heading>
            {!loading && <StatusBadge tone="info">{`${out.length} on the road`}</StatusBadge>}
          </HStack>
          {loading ? <Lines /> : out.length === 0
            ? <Note>Nothing is on the road right now.</Note>
            : out.map((o) => {
              const m = minutes(o.placed_at);
              return (
                <VStack key={o.id} gap={0} padding={2}>
                  <HStack gap={1} vAlign="center" hAlign="between" wrap="wrap">
                    <Text weight="bold">{`${o.public_id} · ${o.rider_id ? byId.get(o.rider_id) ?? 'Rider' : 'No rider'}`}</Text>
                    <StatusBadge tone={m >= 90 ? 'danger' : 'neutral'}>{`${age(m)} since order`}</StatusBadge>
                  </HStack>
                  <Text type="supporting">{[who(o), where(o), inr(o.total_paise)].filter(Boolean).join(' · ')}</Text>
                </VStack>
              );
            })}
        </VStack>
      </Card>
    </Grid>
  );
}
