'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { VStack } from '@astryxdesign/core/VStack';
import { ExclamationTriangleIcon, PaperAirplaneIcon } from '@heroicons/react/20/solid';
import { inr, when } from '@/lib/format';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { useCan } from '@/ui/admin/RoleProvider';
import { Link } from '@astryxdesign/core/Link';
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
const HEADS = ['Customer', 'Order', 'Last message', 'Status'];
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
  const [selId, setSelId] = useState<string | null>(null);
  const q = useSupportThreads(filter);
  const rows = q.data ?? [];
  // The open conversation is read from the unfiltered list (same cache when the filter is All), so it stays open and its
  // status stays current after a reply moves it out of the filter (e.g. Waiting → Open).
  const all = useSupportThreads('all');
  const sel = selId ? rows.find((t) => t.id === selId) ?? all.data?.find((t) => t.id === selId) ?? null : null;

  return (
    <VStack gap={2}>
      <PageHeader title="Support" subtitle="Customer chats. The bot answers order, refund and wallet questions; anything else waits here for a person." />
      <SegmentedControl label="Filter by status" value={filter} onChange={(v) => setFilter(v as ThreadStatus | 'all')}>
        {FILTERS.map((f) => <SegmentedControlItem key={f.id} value={f.id} label={f.label} />)}
      </SegmentedControl>
      <HStack gap={2} wrap="wrap" vAlign="start">
        <StackItem size="fill">
          <Card padding={0}>
            {q.isPending ? (
              <VStack gap={1.5} padding={2}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>
            ) : q.error ? (
              <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load conversations" description="Check your connection and try again." actions={<Button label="Try again" onClick={() => q.refetch()} />} />
            ) : rows.length === 0 ? (
              <EmptyState title="No conversations" description={filter === 'waiting' ? 'Nobody is waiting for a person right now.' : 'No conversations match this filter.'} />
            ) : (
              <Table hasHover>
                <TableHeader><TableRow>{HEADS.map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}</TableRow></TableHeader>
                <TableBody>
                  {rows.map((t) => {
                    const [label, tone] = STATUS[t.status] ?? [t.status, 'neutral'];
                    return (
                      <TableRow key={t.id} aria-selected={t.id === selId}>
                        <TableCell>
                          <VStack gap={0}>
                            {/* A Link wraps long names on a 360px screen; a Button would cut them off with an ellipsis. */}
                            <Link onClick={() => setSelId(t.id)} aria-current={t.id === selId ? 'true' : undefined}>
                              <Text weight={t.id === selId ? 'semibold' : undefined}>{who(t)}</Text>
                            </Link>
                            <Text type="supporting">{t.customer?.phone ?? DASH}</Text>
                          </VStack>
                        </TableCell>
                        <TableCell>{t.orders?.public_id ?? DASH}</TableCell>
                        <TableCell>
                          <VStack gap={0}>
                            <Text maxLines={1}>{t.last ? t.last.body : DASH}</Text>
                            <Text type="supporting">{`${t.last ? SENDER[t.last.sender] ?? t.last.sender : ''} · ${when(t.last_message_at)}${t.unread_by_staff ? ` · ${t.unread_by_staff} new` : ''}`}</Text>
                          </VStack>
                        </TableCell>
                        <TableCell>
                          <VStack gap={0.5} hAlign="start">
                            <StatusBadge tone={tone}>{label}</StatusBadge>
                            {t.status === 'waiting' && <Text type="supporting" hasTabularNumbers>{`for ${waitingFor(t)}`}</Text>}
                          </VStack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </StackItem>
        {sel && <Conversation key={sel.id} thread={sel} onClose={() => setSelId(null)} />}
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
  const { control, handleSubmit, reset, formState: { errors } } = useForm<{ body: string }>({ resolver: zodResolver(replySchema), defaultValues: { body: '' } });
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
              <EmptyState icon={<Icon icon={ExclamationTriangleIcon} />} title="We could not load this conversation" description="Check your connection and try again." actions={<Button label="Try again" onClick={() => c.refetch()} />} />
            ) : (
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
            )}
            <Divider />
            {closed ? (
              <Text type="supporting">This conversation is closed. The customer’s next message starts a new one.</Text>
            ) : (
              <form onSubmit={send} noValidate aria-label="Reply">
                <VStack gap={1.5}>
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
                  <Text weight="bold">{o.public_id}</Text>
                  <Text>{`${ORDER_STATUS[o.status] ?? o.status} · ${payLabel(o.status, o.payment_status)}`}</Text>
                </HStack>
                {o.order_items.map((i, n) => <Text key={n} type="supporting">{`${i.name} × ${i.qty} · ${inr(i.price_paise * i.qty)}`}</Text>)}
                <HStack hAlign="between">
                  <Text>{`Total · ${o.payment_method.toUpperCase()}`}</Text>
                  <Text weight="bold" hasTabularNumbers>{inr(o.total_paise)}</Text>
                </HStack>
                {o.wallet_paise ? <Text type="supporting">{`${inr(o.wallet_paise)} paid from the wallet`}</Text> : null}
                <Button variant="secondary" href={`/orders?q=${encodeURIComponent(o.public_id)}&open=${o.id}`} label="Open in Orders" />
              </VStack>
            )}
          </VStack>
        </Card>
      </VStack>
    </StackItem>
  );
}
