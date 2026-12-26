'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { BuildingStorefrontIcon, CheckIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { TimeInput, type TimeInputProps } from '@astryxdesign/core/TimeInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useToast } from '@/ui/admin/Providers';
import { useSetStoreHours, type StoreHours } from '../mutations';

// Same rules as the store-hours Edge Function: HH:MM, opens < last order ≤ closes, all within one day.
const time = (what: string) => z.string({ error: `Pick the ${what} time.` }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, `Pick the ${what} time.`);
const schema = z.object({ opens_at: time('opening'), last_order_at: time('last same-day order'), closes_at: time('closing') })
  .refine((b) => b.opens_at < b.last_order_at, { message: 'Must be after opening.', path: ['last_order_at'] })
  .refine((b) => b.last_order_at <= b.closes_at, { message: 'Can’t be after closing.', path: ['last_order_at'] });
type Values = z.infer<typeof schema>;
const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);
const hhmm = (t: string) => t.slice(0, 5);

const FIELDS = [
  { name: 'opens_at', label: 'Opens', hint: 'Same-day orders start.' },
  { name: 'last_order_at', label: 'Last same-day order', hint: 'Later orders go to the next day.' },
  { name: 'closes_at', label: 'Closes', hint: 'The store switches to closed.' },
] as const;

/** Opening, last same-day order and closing times (India time, one day; no overnight opening). */
export function StoreHoursCard({ hours, canEdit }: { hours: StoreHours; canEdit: boolean }) {
  const toast = useToast();
  const save = useSetStoreHours();
  const { control, handleSubmit, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { opens_at: hhmm(hours.opens_at), last_order_at: hhmm(hours.last_order_at), closes_at: hhmm(hours.closes_at) },
  });
  const submit = handleSubmit((v) => save.mutate(v, {
    onSuccess: () => toast('success', 'Store hours saved. Slots and checkout use them straight away.'),
    onError: (e) => toast('error', e.message),
  }));
  return (
    <Card>
      {/* Astryx has no Form component: the native <form> owns submit (same as the fees card). */}
      <form onSubmit={submit} noValidate aria-label="Store hours">
        <VStack gap={1.5}>
          <HStack gap={1} vAlign="center"><Icon icon={BuildingStorefrontIcon} /><Heading level={2}>Store hours</Heading></HStack>
          <Text type="supporting">India time. The store opens and closes on its own at these times.</Text>
          <Grid columns={{ minWidth: 160, max: 3 }} gap={1.5}>
            {FIELDS.map((f) => (
              <Controller key={f.name} name={f.name} control={control} render={({ field }) => (
                <TimeInput label={f.label} description={f.hint} hourFormat="24h" value={(field.value || undefined) as TimeInputProps['value']} onChange={(x) => field.onChange(x ? x.slice(0, 5) : '')}
                  isDisabled={!canEdit} status={fieldError(errors[f.name]?.message)} />
              )} />
            ))}
          </Grid>
          <Button type="submit" variant="primary" icon={<Icon icon={CheckIcon} />} label="Save store hours" isDisabled={!canEdit || !isDirty} isLoading={save.isPending} />
        </VStack>
      </form>
    </Card>
  );
}
