'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { CheckIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { InputGroup, InputGroupText } from '@astryxdesign/core/InputGroup';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { useToast } from '@/ui/admin/Providers';
import { SidePanel } from '@/ui/admin/SidePanel';
import { useCouponAction, type CouponFields } from '../mutations';
import type { CouponRow } from '../queries';

// Mirrors the admin-coupons Edge Function (COUPON_LIMITS); the server re-checks all of it.
const LIMITS = { pctMax: 90, flatMaxRupees: 1000, capMaxRupees: 1000, minMaxRupees: 10_000 } as const;
const TYPES = [['pct', '% off'], ['flat', 'Flat ₹ off'], ['delivery', 'Free delivery']] as const;
type CouponType = CouponFields['type'];

const whole = (s: string) => /^\d+$/.test(s.trim());
const num = (s: string) => Number(s.trim());
const blank = (s: string) => s.trim() === '';

const schema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 letters or digits, no spaces.'),
  title: z.string().trim().min(2, 'Enter a title.').max(40, 'Keep the title under 40 characters.'),
  detail: z.string().trim().min(2, 'Enter the detail line.').max(120, 'Keep the detail under 120 characters.'),
  type: z.enum(['pct', 'flat', 'delivery']),
  value: z.string(),
  cap: z.string(),
  min: z.string(),
  max_uses: z.string(),
  per_user_limit: z.string(),
  first_order_only: z.boolean(),
  starts: z.string(),
  ends: z.string(),
  active: z.boolean(),
}).superRefine((v, ctx) => {
  const bad = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (v.type === 'pct' && (!whole(v.value) || num(v.value) < 1 || num(v.value) > LIMITS.pctMax)) bad('value', `Enter a whole percent from 1 to ${LIMITS.pctMax}.`);
  if (v.type === 'flat' && (!whole(v.value) || num(v.value) < 1 || num(v.value) > LIMITS.flatMaxRupees)) bad('value', `Enter whole rupees from ₹1 to ₹${LIMITS.flatMaxRupees.toLocaleString('en-IN')}.`);
  if (v.type === 'pct' && !blank(v.cap) && (!whole(v.cap) || num(v.cap) < 1 || num(v.cap) > LIMITS.capMaxRupees)) bad('cap', 'Enter whole rupees from ₹1 to ₹1,000, or leave it empty for no cap.');
  if (!whole(v.min) || num(v.min) > LIMITS.minMaxRupees) bad('min', 'Enter whole rupees from ₹0 to ₹10,000.');
  for (const k of ['max_uses', 'per_user_limit'] as const) if (!blank(v[k]) && (!whole(v[k]) || num(v[k]) < 1)) bad(k, 'Enter 1 or more, or leave it empty for no limit.');
  if (v.starts && v.ends && v.ends < v.starts) bad('ends', 'The end date must be on or after the start date.');
});
type Values = z.infer<typeof schema>;
const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);

// Dates are whole IST days: a coupon starts at 00:00 on its start date and ends at 23:59:59 on its end date.
const istDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** The text the customer's coupon card shows (headline and terms), from the form values. */
export function cardText(c: { code: string; type: CouponType; value: number; cap_paise: number | null; min_paise: number }) {
  const code = c.code || 'CODE';
  const headline = c.type === 'pct' ? `${c.value}% OFF` : c.type === 'flat' ? `${inr(c.value)} OFF` : 'FREE DELIVERY';
  const get = c.type === 'pct' ? `${c.value}% off` : c.type === 'flat' ? `${inr(c.value)} off` : 'free delivery';
  const above = c.min_paise > 0 ? ` on orders above ${inr(c.min_paise)}` : '';
  const cap = c.type === 'pct' && c.cap_paise ? ` Maximum discount: ${inr(c.cap_paise)}` : '';
  return { headline, terms: `Use code ${code} & get ${get}${above}.${cap}` };
}

const toFields = (v: Values): CouponFields => ({
  code: v.code, title: v.title, detail: v.detail, type: v.type,
  value: v.type === 'pct' ? num(v.value) : v.type === 'flat' ? num(v.value) * 100 : 0,
  cap_paise: v.type === 'pct' && !blank(v.cap) ? num(v.cap) * 100 : null,
  min_paise: num(v.min) * 100,
  max_uses: blank(v.max_uses) ? null : num(v.max_uses),
  per_user_limit: blank(v.per_user_limit) ? null : num(v.per_user_limit),
  first_order_only: v.first_order_only,
  starts_at: v.starts ? `${v.starts}T00:00:00+05:30` : null,
  expires_at: v.ends ? `${v.ends}T23:59:59+05:30` : null,
  active: v.active,
});

const fromRow = (c: CouponRow | null): Values => ({
  code: c?.code ?? '', title: c?.title ?? '', detail: c?.detail ?? '', type: (c?.type as CouponType) ?? 'pct',
  value: c ? String(c.type === 'flat' ? c.value / 100 : c.type === 'pct' ? c.value : '') : '',
  cap: c?.cap_paise ? String(c.cap_paise / 100) : '',
  min: c ? String(c.min_paise / 100) : '0',
  max_uses: c?.max_uses ? String(c.max_uses) : '', per_user_limit: c?.per_user_limit ? String(c.per_user_limit) : '',
  first_order_only: c?.first_order_only ?? false,
  starts: c?.starts_at ? istDay(c.starts_at) : '', ends: c?.expires_at ? istDay(c.expires_at) : '',
  active: c?.active ?? true,
});

const Rupees = ({ label, value, onChange, error, description }: { label: string; value: string; onChange: (v: string) => void; error?: string; description?: string }) => (
  <InputGroup label={label} description={description} status={fieldError(error)}>
    <InputGroupText>₹</InputGroupText>
    <TextInput label={label} isLabelHidden inputMode="numeric" value={value} onChange={(x) => onChange(x)} />
  </InputGroup>
);

/** New coupon (coupon = null) or edit one. The code can't change once created. */
export function CouponForm({ coupon, onClose }: { coupon: CouponRow | null; onClose: () => void }) {
  const toast = useToast();
  const save = useCouponAction();
  const isNew = !coupon;
  const { control, handleSubmit, watch, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: fromRow(coupon) });
  const v = watch();
  const preview = cardText({
    code: v.code.trim().toUpperCase(), type: v.type,
    value: whole(v.value) ? (v.type === 'flat' ? num(v.value) * 100 : num(v.value)) : 0,
    cap_paise: whole(v.cap) ? num(v.cap) * 100 : null, min_paise: whole(v.min) ? num(v.min) * 100 : 0,
  });
  const submit = handleSubmit((vals) => {
    if (save.isPending) return;
    save.mutate({ action: 'upsert', is_new: isNew, ...toFields(vals) }, {
      onSuccess: (r) => { toast('success', isNew ? `${r.code} created${r.active ? ' and live' : ', paused'}.` : `${r.code} saved.`); onClose(); },
      onError: (e) => toast('error', e.message),
    });
  });

  return (
    <SidePanel open title={isNew ? 'New coupon' : `Edit ${coupon.code}`} onClose={onClose} footer={
      <HStack gap={1.5} width="100%">
        <Button variant="secondary" label="Cancel" onClick={onClose} />
        <Button type="submit" form="coupon-form" variant="primary" width="100%" icon={<Icon icon={CheckIcon} />} label={isNew ? 'Create coupon' : 'Save changes'} isLoading={save.isPending} />
      </HStack>
    }>
      {/* Astryx has no Form component: the native <form> owns submit; the footer button points at it by id. */}
      <form id="coupon-form" onSubmit={submit} noValidate aria-label={isNew ? 'New coupon' : `Edit ${coupon.code}`}>
        <VStack gap={1.5}>
          <Card variant="green" aria-label="Customer card preview">
            <VStack gap={0.5}>
              <Heading level={3}>{preview.headline}</Heading>
              <Text weight="bold">{v.code.trim().toUpperCase() || 'CODE'}</Text>
              {Number(v.min) > 0 && <Text type="supporting">Below {inr(num(v.min) * 100)}: “Add ₹… more to avail this offer”</Text>}
              <Text>{preview.terms}</Text>
            </VStack>
          </Card>
          <Controller name="code" control={control} render={({ field }) => (
            <TextInput label="Code" value={field.value} onChange={(x) => field.onChange(x.toUpperCase())} isReadOnly={!isNew} placeholder="e.g. FRESH20"
              description={isNew ? 'Letters and digits only. It can’t be changed later.' : 'The code can’t be changed. Pause it and create a new one instead.'} status={fieldError(errors.code?.message)} />
          )} />
          <Controller name="type" control={control} render={({ field }) => (
            <Selector label="Coupon type" value={field.value} onChange={field.onChange} options={TYPES.map(([value, label]) => ({ value, label }))} />
          )} />
          <Grid columns={{ minWidth: 160, max: 2 }} gap={1.5}>
            {v.type === 'pct' && <Controller name="value" control={control} render={({ field }) => (
              <InputGroup label="Percent off" status={fieldError(errors.value?.message)}>
                <TextInput label="Percent off" isLabelHidden inputMode="numeric" value={field.value} onChange={(x) => field.onChange(x)} />
                <InputGroupText>%</InputGroupText>
              </InputGroup>
            )} />}
            {v.type === 'pct' && <Controller name="cap" control={control} render={({ field }) => (
              <Rupees label="Max discount" value={field.value} onChange={field.onChange} error={errors.cap?.message} description="Empty means no cap" />
            )} />}
            {v.type === 'flat' && <Controller name="value" control={control} render={({ field }) => (
              <Rupees label="Amount off" value={field.value} onChange={field.onChange} error={errors.value?.message} />
            )} />}
            <Controller name="min" control={control} render={({ field }) => (
              <Rupees label="Min order" value={field.value} onChange={field.onChange} error={errors.min?.message} description="0 means any order" />
            )} />
          </Grid>
          <Controller name="title" control={control} render={({ field }) => (
            <TextInput label="Title" value={field.value} onChange={(x) => field.onChange(x)} placeholder="e.g. 20% off up to ₹100" status={fieldError(errors.title?.message)} />
          )} />
          <Controller name="detail" control={control} render={({ field }) => (
            <TextInput label="Detail" value={field.value} onChange={(x) => field.onChange(x)} placeholder="e.g. On orders above ₹199" status={fieldError(errors.detail?.message)} />
          )} />
          <Grid columns={{ minWidth: 160, max: 2 }} gap={1.5}>
            <Controller name="max_uses" control={control} render={({ field }) => (
              <TextInput label="Total uses" inputMode="numeric" value={field.value} onChange={(x) => field.onChange(x)} description="Empty means no limit" status={fieldError(errors.max_uses?.message)} />
            )} />
            <Controller name="per_user_limit" control={control} render={({ field }) => (
              <TextInput label="Uses per customer" inputMode="numeric" value={field.value} onChange={(x) => field.onChange(x)} description="Empty means no limit" status={fieldError(errors.per_user_limit?.message)} />
            )} />
            <Controller name="starts" control={control} render={({ field }) => (
              <DateInput label="Starts" value={(field.value || undefined) as ISODateString | undefined} onChange={(x) => field.onChange(x ?? '')} hasClear isOptional status={fieldError(errors.starts?.message)} />
            )} />
            <Controller name="ends" control={control} render={({ field }) => (
              <DateInput label="Ends" value={(field.value || undefined) as ISODateString | undefined} onChange={(x) => field.onChange(x ?? '')} hasClear isOptional description="Last day it works (IST)" status={fieldError(errors.ends?.message)} />
            )} />
          </Grid>
          <Controller name="first_order_only" control={control} render={({ field }) => (
            <Switch label="First order only" value={field.value} onChange={(x) => field.onChange(x)} labelPosition="start" labelSpacing="spread" />
          )} />
          <Controller name="active" control={control} render={({ field }) => (
            <Switch label="Live" description="Off saves it paused; customers don’t see it" value={field.value} onChange={(x) => field.onChange(x)} labelPosition="start" labelSpacing="spread" />
          )} />
        </VStack>
      </form>
    </SidePanel>
  );
}
