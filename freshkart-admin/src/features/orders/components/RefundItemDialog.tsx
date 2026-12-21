'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { inr } from '@/lib/format';
import { useToast } from '@/ui/admin/Providers';
import { useRefundItem } from '../mutations';
import type { ItemRefund, OrderRow } from '../queries';

type Item = { id: string; name: string; unit: string; qty: number; price_paise: number };

const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);
const schema = z.object({
  item: z.string().min(1, 'Choose an item.'),
  qty: z.coerce.number({ error: 'Enter a quantity.' }).int('Enter whole units.').min(1, 'Refund at least 1.'),
  reason: z.string().trim().min(1, 'Say why, e.g. “Missing from the bag”.').max(200, 'Keep the reason under 200 characters.'),
});
type Values = z.infer<typeof schema>;

/** Units of each line not yet refunded (failed refunds give their units back, as in refund_order_item_tx). */
export function remainingByItem(items: Item[], refunds: ItemRefund[]) {
  const done = new Map<string, number>();
  for (const r of refunds) if (r.status !== 'failed') done.set(r.order_item_id, (done.get(r.order_item_id) ?? 0) + r.qty);
  return new Map(items.map((i) => [i.id, i.qty - (done.get(i.id) ?? 0)]));
}

/**
 * Refund one item line of a delivered order through refund-item. The preview of where the money goes mirrors
 * refund_order_item_tx; the server decides and its answer is what the toast says.
 */
export function RefundItemDialog({ order, items, refunds, onClose }: { order: OrderRow; items: Item[]; refunds: ItemRefund[]; onClose: () => void }) {
  const toast = useToast();
  const refund = useRefundItem();
  const left = useMemo(() => remainingByItem(items, refunds), [items, refunds]);
  const open = items.filter((i) => (left.get(i.id) ?? 0) > 0);
  const { control, handleSubmit, watch, formState: { errors }, setError } = useForm<z.input<typeof schema>, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: { item: open.length === 1 ? open[0].id : '', qty: '1', reason: '' },
  });

  const [itemId, qtyText] = watch(['item', 'qty']).map(String);
  const item = items.find((i) => i.id === itemId);
  const qty = Number(qtyText);
  const amount = item && Number.isInteger(qty) && qty > 0 ? item.price_paise * qty : 0;
  const online = order.razorpay_payment_id ? order.total_paise - order.wallet_paise : 0;
  const onlineUsed = refunds.filter((r) => r.status !== 'failed' && r.destination === 'original').reduce((s, r) => s + r.amount_paise, 0);
  const toOriginal = amount > 0 && online - onlineUsed >= amount;

  const submit = handleSubmit((v) => {
    if (refund.isPending) return;
    const max = left.get(v.item) ?? 0;
    if (v.qty > max) return setError('qty', { message: `Only ${max} left to refund on this item.` });
    refund.mutate({ orderItemId: v.item, qty: v.qty, reason: v.reason }, {
      onSuccess: (r) => {
        toast('success', `${inr(r.amount_paise)} for ${r.item_name} ${r.destination === 'wallet' ? 'added to the customer’s wallet' : 'is going back to the original payment method'}.`);
        onClose();
      },
      onError: (e) => toast('error', e.message),
    });
  });

  return (
    <Dialog isOpen onOpenChange={(o) => { if (!o) onClose(); }} purpose="form" width={440}>
      <Layout
        header={<DialogHeader title={`Refund an item on ${order.public_id}`} subtitle="For an item that was missing or damaged." onOpenChange={(o) => { if (!o) onClose(); }} />}
        content={(
          <LayoutContent>
            {/* Astryx has no Form component: the native <form> owns submit; the footer button points at it by id. */}
            <form id="refund-item" onSubmit={submit} noValidate aria-label="Refund an item">
              <VStack gap={1.5}>
                <Controller name="item" control={control} render={({ field }) => (
                  <Selector label="Item" placeholder="Choose an item" value={field.value} onChange={field.onChange} status={fieldError(errors.item?.message)}
                    options={open.map((i) => ({ value: i.id, label: `${i.name} · ${inr(i.price_paise)} each · ${left.get(i.id)} of ${i.qty} left` }))} />
                )} />
                <Controller name="qty" control={control} render={({ field }) => (
                  <TextInput label="Quantity" inputMode="numeric" value={String(field.value ?? '')} onChange={(x) => field.onChange(x)}
                    description={item ? `1 to ${left.get(item.id)} ${item.unit}` : undefined} status={fieldError(errors.qty?.message)} />
                )} />
                <Controller name="reason" control={control} render={({ field }) => (
                  <TextArea label="Reason" rows={2} maxLength={200} value={field.value} onChange={(x) => field.onChange(x)}
                    placeholder="e.g. Tomatoes arrived crushed" status={fieldError(errors.reason?.message)} />
                )} />
                <Card variant="muted" padding={1.5}>
                  <VStack gap={0.5}>
                    <HStack hAlign="between">
                      <Text type="label">Refund</Text>
                      <Text weight="bold" hasTabularNumbers>{amount ? inr(amount) : '–'}</Text>
                    </HStack>
                    <Text type="supporting">{!amount ? 'Choose an item and quantity.'
                      : toOriginal ? 'Back to the original payment method; the customer sees it in 5–7 days.'
                      : 'To the customer’s FreshKart wallet, right away.'}</Text>
                  </VStack>
                </Card>
              </VStack>
            </form>
          </LayoutContent>
        )}
        footer={(
          <LayoutFooter hasDivider>
            <HStack gap={1.5} hAlign="end">
              <Button variant="secondary" label="Cancel" onClick={onClose} />
              <Button type="submit" form="refund-item" variant="primary" label="Refund" isLoading={refund.isPending} />
            </HStack>
          </LayoutFooter>
        )}
      />
    </Dialog>
  );
}
