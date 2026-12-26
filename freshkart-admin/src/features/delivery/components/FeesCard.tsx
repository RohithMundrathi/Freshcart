'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { BanknotesIcon, CheckIcon, CurrencyRupeeIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { useToast } from '@/ui/admin/Providers';
import { useSetFees, type Fees } from '../mutations';

// Same limits (in rupees) as the update-fees Edge Function.
const FIELDS = [
  { name: 'delivery', key: 'delivery_fee_paise', label: 'Delivery fee (₹)', max: 200, hint: 'Charged when the items total is below the free-delivery amount.' },
  { name: 'freeAbove', key: 'free_above_paise', label: 'Free delivery above (₹)', max: 5000, hint: 'Items total (before coupons) that makes delivery free. 0 makes it always free.' },
  { name: 'handling', key: 'handling_fee_paise', label: 'Platform fee (₹)', max: 100, hint: 'Added to every order. 0 turns it off.' },
  { name: 'rain', key: 'rain_fee_paise', label: 'Rain fee (₹)', max: 100, hint: 'Added only in rain mode. 0 turns it off.' },
] as const;
type Name = (typeof FIELDS)[number]['name'];

const rupees = (label: string, max: number) =>
  z.coerce.number({ error: `Enter the ${label}.` }).int('Enter whole rupees.').min(0, 'Can’t be below ₹0.').max(max, `At most ${inr(max * 100)}.`);
const schema = z.object(Object.fromEntries(FIELDS.map((f) => [f.name, rupees(f.label.replace(' (₹)', '').toLowerCase(), f.max)])) as Record<Name, ReturnType<typeof rupees>>);
type Values = z.infer<typeof schema>;
const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);

/** Delivery, free-delivery, handling and rain fees. New values apply to the next price check; placed orders keep theirs. */
export function FeesCard({ fees, canEdit }: { fees: Fees; canEdit: boolean }) {
  const toast = useToast();
  const save = useSetFees();
  const { control, handleSubmit, formState: { errors, isDirty } } = useForm<z.input<typeof schema>, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(FIELDS.map((f) => [f.name, fees[f.key] / 100])) as Values,
  });
  const submit = handleSubmit((v) => save.mutate(
    { delivery_fee_paise: v.delivery * 100, free_above_paise: v.freeAbove * 100, handling_fee_paise: v.handling * 100, rain_fee_paise: v.rain * 100 },
    { onSuccess: () => toast('success', 'Fees saved. Customers see them on their next price check.'), onError: (e) => toast('error', e.message) },
  ));
  return (
    <Card>
      {/* Astryx has no Form component: the native <form> owns submit (same as the signup credit card). */}
      <form onSubmit={submit} noValidate aria-label="Fees">
        <VStack gap={1.5}>
          <HStack gap={1} vAlign="center"><Icon icon={BanknotesIcon} /><Heading level={2}>Fees</Heading></HStack>
          <Text type="supporting">
            Now: {inr(fees.delivery_fee_paise)} delivery, free above {inr(fees.free_above_paise)}, {fees.handling_fee_paise ? `${inr(fees.handling_fee_paise)} platform fee` : 'no platform fee'}, {inr(fees.rain_fee_paise)} rain fee.
          </Text>
          <Grid columns={{ minWidth: 180, max: 2 }} gap={1.5}>
            {FIELDS.map((f) => (
              <Controller key={f.name} name={f.name} control={control} render={({ field }) => (
                <TextInput label={f.label} startIcon={CurrencyRupeeIcon} inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} isDisabled={!canEdit}
                  description={f.hint} status={fieldError(errors[f.name]?.message)} />
              )} />
            ))}
          </Grid>
          <Button type="submit" variant="primary" icon={<Icon icon={CheckIcon} />} label="Save fees" isDisabled={!canEdit || !isDirty} isLoading={save.isPending} />
        </VStack>
      </form>
    </Card>
  );
}
