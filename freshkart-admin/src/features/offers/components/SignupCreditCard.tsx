'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { CheckIcon, GiftIcon } from '@heroicons/react/24/outline';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { useToast } from '@/ui/admin/Providers';
import { useCan } from '@/ui/admin/RoleProvider';
import { useSetSignupCredit } from '../mutations';
import { useSignupCredit } from '../queries';
import { CardTitle } from '@/ui/admin/CardTitle';

const MAX_RUPEES = 1000; // same limit as the update-signup-credit Edge Function and the database check
const schema = z.object({
  rupees: z.coerce.number({ error: 'Enter an amount in rupees.' }).int('Enter whole rupees.').min(0, 'The amount can’t be below ₹0.').max(MAX_RUPEES, `The amount can be at most ${inr(MAX_RUPEES * 100)}.`),
});
type Values = z.infer<typeof schema>;
const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);

/** Wallet credit every new customer gets once, when they sign up. 0 turns it off. */
export function SignupCreditCard() {
  const q = useSignupCredit();
  return (
    <Card>
      <VStack gap={1.5}>
        <CardTitle icon={GiftIcon} description="Added to a new customer’s wallet once, when they sign up. Set 0 to turn it off. Existing customers are not credited.">Signup credit</CardTitle>
        {q.error ? <Banner status="error" title="The signup credit did not load. Reload the page to try again." />
          : q.isPending ? <Skeleton height={80} />
          : <CreditForm key={q.data} paise={q.data} />}
      </VStack>
    </Card>
  );
}

function CreditForm({ paise }: { paise: number }) {
  const toast = useToast();
  const save = useSetSignupCredit();
  const canEdit = useCan('offers');
  const { control, handleSubmit, formState: { errors, isDirty } } = useForm<z.input<typeof schema>, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: { rupees: paise / 100 },
  });
  const submit = handleSubmit((v) => save.mutate(v.rupees * 100, {
    onSuccess: (r) => toast('success', r.signup_credit_paise ? `New customers now get ${inr(r.signup_credit_paise)} on signup.` : 'Signup credit is off.'),
    onError: (e) => toast('error', e.message),
  }));
  return (
    // Astryx has no Form component: the native <form> owns submit (same as the inventory adjust panel).
    <form onSubmit={submit} noValidate aria-label="Signup credit">
      <VStack gap={1.5}>
        <Controller name="rupees" control={control} render={({ field }) => (
          <TextInput label="Amount (₹)" inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)} isDisabled={!canEdit}
            description={`From ₹0 to ${inr(MAX_RUPEES * 100)}. Currently ${paise ? inr(paise) : 'off'}.`} status={fieldError(errors.rupees?.message)} />
        )} />
        <Button type="submit" variant="primary" icon={<Icon icon={CheckIcon} />} label="Save" isDisabled={!canEdit || !isDirty} isLoading={save.isPending} />
      </VStack>
    </form>
  );
}
