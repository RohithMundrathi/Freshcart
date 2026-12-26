'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { VStack } from '@astryxdesign/core/VStack';
import { ChatBubbleLeftRightIcon, ExclamationTriangleIcon, PaperAirplaneIcon } from '@heroicons/react/20/solid';
import { inr, when } from '@/lib/format';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { FilterBar } from '@/ui/admin/FilterBar';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { useCan } from '@/ui/admin/RoleProvider';
import { StatusBadge, type Tone } from '@/ui/admin/StatusBadge';
import { useSupportAction } from '../mutations';
import { useSupportConversation, useSupportThreads, type SupportThread, type ThreadStatus } from '../queries';

const FILTERS: { id: ThreadStatus | 'all'; label: string }[] = [
  { id: 'waiting', label: 'Waiting' }, { id: 'open', label: 'Open' }, { id: 'closed', label: 'Closed' }, { id: 'all', label: 'All' },
];
const STATUS: Record<string, [string, Tone]> = { waiting: ['Waiting', 'warning'], open: ['Open', 'info'], closed: ['Closed', 'neutral'] };
const SENDER: Record<string, string> = { user: 'Customer', bot: 'Bot', agent: 'FreshKart team' };
const ORDER_STATUS: Record<string, string> = {
  placed: 'Placed', confirmed: 'Confirmed', packed: 'Packed', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled',
};
const NO_PAYMENT = 'No payment was taken';
const PAYMENT: Record<string, string> = { refund_pending: 'Refund in progress', refunded: 'Refunded', paid: 'Paid', cod_due: 'Cash on delivery', failed: 'Payment failed', pending: 'Payment pending' };
/** A cancelled cash order stays 'cod_due' in the database, but nothing is due: the cash was never collected. */
const payLabel = (status: string, pay: string) => (status === 'cancelled' && pay === 'cod_due' ? NO_PAYMENT : PAYMENT[pay] ?? pay);
// Common answers staff send many times a day; they fill the reply box, staff can edit before sending.
const QUICK_REPLIES: { label: string; text: string }[] = [
  { label: 'Ask for photos', text: 'Sorry about that. Please share clear photos of the affected items so we can check and sort it out quickly.' },
  { label: 'Refund under review', text: 'Thanks for the details. Our team is reviewing your refund request and will update you here shortly.' },
  { label: 'Checking now', text: 'Thanks for waiting. I’m checking this for you right now and will reply in a few minutes.' },
  { label: 'Delivery update', text: 'Your order is on its way. You can follow the rider live from Track order in the app.' },
];
const DASH = '–';

/** "12 min" or "3 h" since the last customer activity, only while the thread waits for a person. */
const waitingFor = (t: SupportThread) => {
  if (t.status !== 'waiting') return DASH;
  const min = Math.max(0, Math.round((Date.now() - new Date(t.last_message_at).getTime()) / 60_000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h`;
};
const who = (t: SupportThread) => t.customer?.name || t.customer?.phone || 'Customer';

export function SupportView() {
  useRealtimeInvalidate('support_messages', [['support']]);
  useRealtimeInvalidate('support_threads', [['support']]);
  const [filter, setFilter] = useState<ThreadStatus | 'all'>('waiting');
  const [search, setSearch] = useState('');
  const [selId, setSelId] = useState<string | null>(null);
  const q = useSupportThreads(filter);
  // The open conversation is read from the unfiltered list (same cache when the filter is All), so it stays open and its
  // status stays current after a reply moves it out of the filter (e.g. Waiting → Open).
  const all = useSupportThreads('all');
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.data?.length ?? 0 };
    for (const t of all.data ?? []) c[t.status] = (c[t.status] ?? 0) + 1;
    return c;
  }, [all.data]);

  // Waiting: whoever has waited longest first. Otherwise newest first. Search by name, phone or order.
  const term = search.trim().toLowerCase();
  const list = useMemo(() => {
    const hit = (q.data ?? []).filter((t) => !term || who(t).toLowerCase().includes(term) || (t.customer?.phone ?? '').includes(term)
      || (t.orders?.public_id ?? '').toLowerCase().includes(term));
    const at = (t: SupportThread) => new Date(t.last_message_at).getTime();
    return hit.sort((a, b) => (filter === 'waiting' ? at(a) - at(b) : at(b) - at(a)));
  }, [q.data, term, filter]);
  const sel = selId ? list.find((t) => t.id === selId) ?? all.data?.find((t) => t.id === selId) ?? null : null;

  // Always have a conversation open while there are any, so staff can work straight down the queue.
  useEffect(() => { if (!selId && list.length) setSelId(list[0].id); }, [selId, list]);
  // After closing one, open the next in the list.
  const closeAndNext = (id: string) => {
    const i = list.findIndex((t) => t.id === id);
    const next = list.filter((t) => t.id !== id)[Math.max(0, i)] ?? null;
    setSelId(next?.id ?? null);
  };

  return (
    <VStack gap={2}>
      <PageHeader title="Support" subtitle="Customer chats. The bot answers order, refund and wallet questions; anything else waits here for a person." />
      <HStack gap={2} wrap="wrap" vAlign="start">
        <Card padding={1.5} width={380}>
          <VStack gap={1.5}>
            <SegmentedControl label="Filter by status" size="sm" layout="fill" value={filter} onChange={(v) => { setFilter(v as ThreadStatus | 'all'); setSelId(null); }}>
              {FILTERS.map((f) => <SegmentedControlItem key={f.id} value={f.id} label={`${f.label} ${counts[f.id] ?? 0}`} />)}
            </SegmentedControl>
            <FilterBar search={search} onSearch={setSearch} placeholder="Search name, phone or order" />
            {q.isPending ? (
              <VStack gap={1}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={56} index={i} />)}</VStack>
            ) : q.error ? (
              <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load conversations" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => q.refetch()} />} />
            ) : list.length === 0 ? (
              <EmptyState icon={<Icon icon={ChatBubbleLeftRightIcon} color="secondary" />} title="No conversations" description={term ? 'Nothing matches this search.' : filter === 'waiting' ? 'Nobody is waiting for a person right now.' : 'No conversations match this filter.'} />
            ) : (
              <ScrollableArea axis="block" label="Conversations" height="65dvh">
                <VStack as="ol" aria-label="Conversations" gap={1}>
                  {list.map((t) => {
                    const [label, tone] = STATUS[t.status] ?? [t.status, 'neutral'];
                    const active = t.id === sel?.id;
                    return (
                      <VStack as="li" key={t.id}>
                        <ClickableCard label={`Conversation with ${who(t)}`} padding={1.5} variant={active ? 'green' : 'default'} elevation={active ? 'med' : 'none'} onClick={() => setSelId(t.id)}>
                          <VStack gap={0.5}>
                            <HStack gap={1} justify="between" vAlign="center">
                              <Text weight="semibold" maxLines={1}>{who(t)}</Text>
                              {t.unread_by_staff ? <Badge variant="warning" label={`${t.unread_by_staff} new`} /> : <Text type="supporting">{when(t.last_message_at)}</Text>}
                            </HStack>
                            <Text type="supporting" maxLines={1}>{t.last ? `${SENDER[t.last.sender] ?? t.last.sender}: ${t.last.body}` : DASH}</Text>
                            <HStack gap={1} vAlign="center" wrap="wrap">
                              <StatusBadge tone={tone}>{label}</StatusBadge>
                              {t.status === 'waiting' && <Text type="supporting" hasTabularNumbers>{`waiting ${waitingFor(t)}`}</Text>}
                              {t.orders?.public_id && <Text type="supporting">{t.orders.public_id}</Text>}
                            </HStack>
                          </VStack>
                        </ClickableCard>
                      </VStack>
                    );
                  })}
                </VStack>
              </ScrollableArea>
            )}
          </VStack>
        </Card>
        {sel
          ? <Conversation key={sel.id} thread={sel} onClose={() => closeAndNext(sel.id)} />
          : <StackItem size="fill"><Card><EmptyState icon={<Icon icon={ChatBubbleLeftRightIcon} color="secondary" />} title="Pick a conversation" description="Choose a customer from the list to read and reply." /></Card></StackItem>}
      </HStack>
    </VStack>
  );
}

const replySchema = z.object({ body: z.string().trim().min(1, 'Type a reply.').max(2000, 'Keep the reply under 2,000 characters.') });

function Conversation({ thread, onClose }: { thread: SupportThread; onClose: () => void }) {
  const c = useSupportConversation(thread.id, thread.order_id);
  const act = useSupportAction();
  const toast = useToast();
  const canReply = useCan('support');
  const closed = thread.status === 'closed';
  const { control, handleSubmit, reset, setValue, formState: { errors } } = useForm<{ body: string }>({ resolver: zodResolver(replySchema), defaultValues: { body: '' } });
  const send = handleSubmit(({ body }) => {
    if (act.isPending) return;
    act.mutate({ action: 'reply', thread_id: thread.id, body }, { onSuccess: () => reset(), onError: (e) => toast('error', e.message) });
  });
  const run = (action: 'close' | 'assign', done: string) =>
    act.mutate({ action, thread_id: thread.id }, { onSuccess: () => { toast('success', done); if (action === 'close') onClose(); }, onError: (e) => toast('error', e.message) });
  const o = c.data?.order;
  const [label, tone] = STATUS[thread.status] ?? [thread.status, 'neutral'];

  return (
    <StackItem size="fill">
      <VStack as="section" aria-label={`Conversation with ${who(thread)}`} gap={2}>
        <Card>
          <VStack gap={2}>
            <HStack gap={1} wrap="wrap" vAlign="start" hAlign="between">
              <VStack gap={0.5}>
                <Heading level={2}>{who(thread)}</Heading>
                <Text type="supporting">{`${thread.customer?.phone ?? 'No phone'} · started ${when(thread.created_at)}`}</Text>
              </VStack>
              <StatusBadge tone={tone}>{label}</StatusBadge>
            </HStack>
            {c.isPending ? (
              <VStack gap={1}>{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={40} index={i} />)}</VStack>
            ) : c.error ? (
              <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load this conversation" description="Check your connection and try again." actions={<Button variant="primary" label="Try again" onClick={() => c.refetch()} />} />
            ) : (
              <ScrollableArea axis="block" label="Messages" height="45dvh">
              <VStack as="ol" aria-label="Messages" gap={1}>
                {c.data.messages.map((m) => (
                  <VStack as="li" key={m.id} hAlign={m.sender === 'user' ? 'start' : 'end'}>
                    <Card variant={m.sender === 'bot' ? 'muted' : m.sender === 'agent' ? 'green' : 'default'} padding={1.5} maxWidth="80%">
                      <VStack gap={0.5}>
                        <Text type="supporting">{`${SENDER[m.sender] ?? m.sender} · ${when(m.created_at)}`}</Text>
                        <Text>{m.body}</Text>
                      </VStack>
                    </Card>
                  </VStack>
                ))}
              </VStack>
              </ScrollableArea>
            )}
            <Divider />
            {closed ? (
              <Text type="supporting">This conversation is closed. The customer’s next message starts a new one.</Text>
            ) : (
              <form onSubmit={send} noValidate aria-label="Reply">
                <VStack gap={1.5}>
                  <HStack gap={1} wrap="wrap" aria-label="Quick replies">
                    {QUICK_REPLIES.map((r) => (
                      <Button key={r.label} variant="secondary" size="sm" label={r.label} isDisabled={!canReply}
                        onClick={() => setValue('body', r.text, { shouldValidate: true })} />
                    ))}
                  </HStack>
                  <Controller name="body" control={control} render={({ field }) => (
                    <TextArea label="Reply" value={field.value} onChange={(v) => field.onChange(v)} onBlur={field.onBlur} rows={3} maxLength={2000}
                      placeholder="Write to the customer. They get a notification." isDisabled={!canReply} disabledMessage="Your role can’t reply to customers."
                      status={errors.body?.message ? { type: 'error', message: errors.body.message } : undefined} />
                  )} />
                  <HStack gap={1} wrap="wrap" hAlign="end">
                    <Button variant="secondary" label="Assign to me" isDisabled={!canReply || act.isPending} onClick={() => run('assign', 'Assigned to you.')} />
                    <Button variant="destructive" label="Close conversation" isDisabled={!canReply || act.isPending} onClick={() => run('close', 'Conversation closed.')} />
                    <Button type="submit" variant="primary" icon={<Icon icon={PaperAirplaneIcon} />} label="Send reply" isDisabled={!canReply} isLoading={act.isPending} />
                  </HStack>
                </VStack>
              </form>
            )}
          </VStack>
        </Card>
        <Card>
          <VStack as="aside" aria-label="Order" gap={1.5}>
            <Heading level={3}>Order</Heading>
            {!thread.order_id ? (
              <Text type="supporting">No order attached to this conversation.</Text>
            ) : c.isPending ? (
              <Skeleton height={16} />
            ) : !o ? (
              <Text type="supporting">The attached order could not be found.</Text>
            ) : (
              <VStack gap={1}>
                <HStack hAlign="between" wrap="wrap" gap={1}>
                  <Text weight="bold" color="accent">{o.public_id}</Text>
                  <Text>{`${ORDER_STATUS[o.status] ?? o.status} · ${payLabel(o.status, o.payment_status)}`}</Text>
                </HStack>
                {o.order_items.map((i, n) => <Text key={n} type="supporting">{`${i.name} × ${i.qty} · ${inr(i.price_paise * i.qty)}`}</Text>)}
                <HStack hAlign="between">
                  <Text>{`Total · ${o.payment_method.toUpperCase()}`}</Text>
                  <Text weight="bold" hasTabularNumbers>{inr(o.total_paise)}</Text>
                </HStack>
                {o.wallet_paise ? <Text type="supporting">{`${inr(o.wallet_paise)} paid from the wallet`}</Text> : null}
                <Button variant="secondary" href={`/orders/?q=${encodeURIComponent(o.public_id)}&open=${o.id}`} label="Open in Orders" />
              </VStack>
            )}
          </VStack>
        </Card>
      </VStack>
    </StackItem>
  );
}
