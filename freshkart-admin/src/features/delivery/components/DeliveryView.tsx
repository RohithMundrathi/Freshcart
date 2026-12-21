'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useCan } from '@/ui/admin/RoleProvider';
import { useState, type ComponentProps } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { BoltIcon, CheckIcon, CloudIcon, ExclamationTriangleIcon, MoonIcon } from '@heroicons/react/24/outline';
import { DisabledField } from '@/ui/admin/DisabledField';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { useSetInstantDelivery, useSetServiceMode, type ServiceMode } from '../mutations';
import { FeesCard } from './FeesCard';
import { StoreHoursCard } from './StoreHoursCard';
import { useFees, useInstantDelivery, useServiceStatus, useSlotLoad, type InstantSettings } from '../queries';

type IconColor = ComponentProps<typeof Icon>['color'];
const MODES: { id: ServiceMode; title: string; body: string; icon: typeof CheckIcon; tone: IconColor }[] = [
  { id: 'normal', title: 'Normal', body: 'Same-day slots, standard fees and ETAs.', icon: CheckIcon, tone: 'success' },
  { id: 'rain', title: 'Rain mode', body: 'Adds the rain fee, longer ETAs and a banner in the app.', icon: CloudIcon, tone: 'info' },
  { id: 'closed', title: 'Closed', body: 'Stops new same-day orders and shows customers when you reopen.', icon: MoonIcon, tone: 'secondary' },
];

const SPEC = { fillingAt: 0.75 }; // design legend: open under 75%, filling 75 to 99%, full at 100%
const Cap = ({ booked, capacity }: { booked: number; capacity: number }) => {
  const r = capacity ? booked / capacity : 0;
  return <Badge variant={r >= 1 ? 'error' : r >= SPEC.fillingAt ? 'warning' : 'success'} label={`${booked}/${capacity}`} />;
};
const ErrorState = ({ title, onRetry }: { title: string; onRetry: () => void }) => (
  <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title={title} description="Check your connection and try again." actions={<Button label="Try again" onClick={onRetry} />} />
);

const minutes = (what: string) =>
  z.coerce.number({ error: `Enter the ${what} minutes.` }).int(`Enter the ${what} minutes as a whole number.`)
    .min(1, 'Use at least 1 minute.').max(120, 'Use 120 minutes or less.');
const instantSchema = z.object({ enabled: z.boolean(), min_minutes: minutes('minimum'), max_minutes: minutes('maximum') })
  .refine((v) => v.min_minutes <= v.max_minutes, { path: ['max_minutes'], message: 'The maximum can’t be below the minimum.' });
const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);

/** Instant delivery switch and promised window. Saved through the instant-delivery Edge Function. */
function InstantDeliveryCard({ current, canEdit }: { current: InstantSettings; canEdit: boolean }) {
  const toast = useToast();
  const save = useSetInstantDelivery();
  // Fields hold what was typed (strings); the schema turns them into numbers on submit.
  const { control, handleSubmit, formState: { errors, isDirty } } = useForm<z.input<typeof instantSchema>, unknown, InstantSettings>({
    resolver: zodResolver(instantSchema),
    defaultValues: current,
  });
  const submit = handleSubmit((v) => save.mutate(v, {
    onSuccess: (r) => toast('success', r.enabled ? `Instant delivery is on: ${r.min_minutes}–${r.max_minutes} min.` : 'Instant delivery is off.'),
    onError: (e) => toast('error', e.message),
  }));
  return (
    <Card>
      <form onSubmit={submit} noValidate aria-label="Instant delivery">
        <VStack gap={1.5}>
          <HStack gap={1} vAlign="center"><Icon icon={BoltIcon} /><Heading level={2}>Instant delivery</Heading></HStack>
          <Controller name="enabled" control={control} render={({ field }) => (
            <Switch label="Offer instant delivery" description="Shown first at checkout while the shop takes same-day orders" value={!!field.value}
              onChange={(on) => field.onChange(on)} isDisabled={!canEdit} labelPosition="start" labelSpacing="spread" width="100%" />
          )} />
          <Grid columns={2} gap={1.5}>
            <Controller name="min_minutes" control={control} render={({ field }) => (
              <TextInput label="Minimum (min)" inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)}
                isDisabled={!canEdit} status={fieldError(errors.min_minutes?.message)} />
            )} />
            <Controller name="max_minutes" control={control} render={({ field }) => (
              <TextInput label="Maximum (min)" inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)}
                isDisabled={!canEdit} status={fieldError(errors.max_minutes?.message)} />
            )} />
          </Grid>
          <Text type="supporting">Customers see this window on Home, at checkout and on their order. Between 1 and 120 minutes.</Text>
          <Button type="submit" variant="primary" width="100%" icon={<Icon icon={CheckIcon} />} label="Save instant delivery"
            isDisabled={!canEdit || !isDirty} isLoading={save.isPending} />
        </VStack>
      </form>
    </Card>
  );
}

export function DeliveryView() {
  useRealtimeInvalidate('service_status', [['service']]);
  useRealtimeInvalidate('orders', [['slot-load']]);
  const status = useServiceStatus();
  const fees = useFees();
  const instant = useInstantDelivery();
  const slots = useSlotLoad();
  const set = useSetServiceMode();
  const canEdit = useCan('offers');
  const toast = useToast();
  const [mode, setMode] = useState<ServiceMode | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  if (status.error) return <VStack gap={3}><PageHeader title="Delivery & service" /><ErrorState title="We could not load the service status" onRetry={() => status.refetch()} /></VStack>;
  const s = status.data;
  const current = s?.mode as ServiceMode | undefined;
  const picked = mode ?? current ?? 'normal';
  const text = message ?? s?.message ?? '';
  const dirty = !!s && (picked !== current || text !== (s.message ?? ''));
  const f = fees.data;

  return (
    <VStack gap={3}>
      <PageHeader title="Delivery & service" subtitle="Changes reach every customer's app within seconds">
        <Button variant="primary" size="sm" label="Save changes" icon={<Icon icon={CheckIcon} />} isDisabled={!dirty || !canEdit} isLoading={set.isPending}
          onClick={() => (picked === 'normal' ? save() : setConfirm(true))} />
      </PageHeader>

      {s && s.mode !== 'normal' && <Banner status={s.mode === 'rain' ? 'info' : 'warning'} title={s.mode === 'rain' ? 'Rain mode is on' : 'The shop is closed'} description={s.message ?? undefined} />}

      <Card>
        <VStack gap={2}>
          {status.isPending ? <Skeleton height={160} /> : (
            <RadioList label="Service mode" value={picked} onChange={(v) => setMode(v as ServiceMode)} isDisabled={!canEdit}>
              {MODES.map((m) => (
                <RadioListItem key={m.id} value={m.id} label={m.title} description={m.body} startContent={<Icon icon={m.icon} color={m.tone} size="lg" />} />
              ))}
            </RadioList>
          )}
          <TextInput label="Message to customers" value={text} onChange={(v) => setMessage(v.slice(0, 200))} description="Optional. Keep it short and practical." />
        </VStack>
      </Card>

      <Grid columns={{ minWidth: 340, max: 2 }} gap={2} align="start">
        <Card padding={0}>
          <VStack>
            <HStack gap={1} vAlign="center" hAlign="between" wrap="wrap" padding={2}>
              <Heading level={2}>Slot capacity · booked / max orders</Heading>
              <Text type="supporting">Counts orders not cancelled</Text>
            </HStack>
            {slots.error ? <ErrorState title="We could not load slots" onRetry={() => slots.refetch()} />
              : slots.isPending ? <VStack padding={2}><Skeleton height={16} /></VStack>
              : slots.data.slots.length === 0 ? <EmptyState title="No delivery slots yet" description="Slots will show up here once they exist." />
              : (
                <Table density="compact">
                  <TableHeader>
                    <TableRow><TableHeaderCell>Slot</TableHeaderCell>{slots.data.days.map((d) => <TableHeaderCell key={d.key}>{d.label}</TableHeaderCell>)}</TableRow>
                  </TableHeader>
                  <TableBody>
                    {slots.data.slots.map((sl) => (
                      <TableRow key={sl.id}>
                        <TableCell><Text weight="semibold" textWrap="nowrap">{sl.label}</Text></TableCell>
                        {slots.data.days.map((d) => <TableCell key={d.key}><Cap booked={slots.data.booked[`${sl.id}|${d.key}`] ?? 0} capacity={sl.capacity} /></TableCell>)}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            <HStack gap={2} vAlign="center" wrap="wrap" padding={2}>
              <Text type="supporting">Green: under 75%</Text><Text type="supporting">Yellow: 75 to 99%</Text><Text type="supporting">Red: full</Text>
              <NotConnectedNote what="Editing slots and capacity" />
            </HStack>
          </VStack>
        </Card>

        <VStack gap={2}>
          {instant.error ? <Card><ErrorState title="We could not load instant delivery" onRetry={() => instant.refetch()} /></Card>
            : instant.isPending ? <Card><Skeleton height={160} /></Card>
            : <InstantDeliveryCard key={JSON.stringify(instant.data)} current={instant.data} canEdit={canEdit} />}
          <Card>
            <VStack gap={1.5}>
              <HStack gap={1} vAlign="center"><Icon icon={CloudIcon} /><Heading level={2}>Rain mode settings</Heading></HStack>
              <Grid columns={{ minWidth: 140, max: 2 }} gap={1.5}>
                <DisabledField label="ETA shown" value={s?.rain_eta ?? ''} />
                <DisabledField label="Area affected" value={s?.rain_area ?? ''} />
                <DisabledField label="Delay shown" value={s?.rain_delay ?? ''} />
              </Grid>
              <Switch label="Turn on from weather alerts" description="Switches rain mode on automatically" value={!!s?.auto_rain} isDisabled disabledMessage={NOT_CONNECTED}
                labelPosition="start" labelSpacing="spread" width="100%" />
              <NotConnectedNote what="Rain settings" />
            </VStack>
          </Card>
          {fees.error ? <Card><Banner status="error" title="Fees did not load. Reload the page to try again." /></Card>
            : !f ? <Card><Skeleton height={200} /></Card>
            : <FeesCard key={JSON.stringify(f)} fees={f} canEdit={canEdit} />}
          {s ? <StoreHoursCard key={`${s.opens_at}-${s.last_order_at}-${s.closes_at}`} hours={s} canEdit={canEdit} /> : <Card><Skeleton height={160} /></Card>}
        </VStack>
      </Grid>

      <AlertDialog isOpen={confirm} onOpenChange={(open) => !open && setConfirm(false)} title={`Switch to ${picked} mode?`} isActionLoading={set.isPending}
        description={picked === 'rain' ? 'Customers are notified and a rain fee is added to every bill.' : 'New orders for today are blocked and customers see the reopening time.'}
        actionLabel="Switch mode" actionVariant="primary" onAction={save} />
    </VStack>
  );

  function save() {
    set.mutate({ mode: picked, message: text.trim() || undefined }, {
      onSuccess: () => { setConfirm(false); setMode(null); setMessage(null); toast('success', `Service mode is now ${picked}.`); },
      onError: (e) => { setConfirm(false); toast('error', e.message); },
    });
  }
}
