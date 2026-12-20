'use client';
import { useRealtimeInvalidate } from '@/lib/realtime';
import { useCan } from '@/ui/admin/RoleProvider';
import { useState } from 'react';
import { inr } from '@/lib/format';
import { Button, ConfirmDialog, EmptyState, Icon, ServiceBanner, Skeleton, Switch, TextField } from '@/ui/fk';
import { DisabledField } from '@/ui/admin/DisabledField';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { useToast } from '@/ui/admin/Providers';
import { useSetServiceMode, type ServiceMode } from '../mutations';
import { useFees, useServiceStatus, useSlotLoad } from '../queries';

const MODES: { id: ServiceMode; title: string; body: string; icon: string; tone: string }[] = [
  { id: 'normal', title: 'Normal', body: 'Same-day slots, standard fees and ETAs.', icon: 'check', tone: 'bg-brand-subtle text-brand-ink' },
  { id: 'rain', title: 'Rain mode', body: 'Adds the rain fee, longer ETAs and a banner in the app.', icon: 'rain', tone: 'bg-rain-subtle text-rain-ink' },
  { id: 'closed', title: 'Closed', body: 'Stops new same-day orders and shows customers when you reopen.', icon: 'moon', tone: 'bg-surface-sunken text-ink' },
];

const SPEC = { fillingAt: 0.75 }; // design legend: open under 75%, filling 75 to 99%, full at 100%
const CAP = { ok: 'bg-brand-subtle text-brand-ink', mid: 'bg-accent-subtle text-accent-ink', full: 'bg-error-subtle text-error-ink' };
const Cap = ({ booked, capacity }: { booked: number; capacity: number }) => {
  const r = capacity ? booked / capacity : 0;
  return <span className={`inline-flex min-w-14 justify-center rounded-md px-s1 py-s0-5 text-caption tabular-nums ${r >= 1 ? CAP.full : r >= SPEC.fillingAt ? CAP.mid : CAP.ok}`}>{booked}/{capacity}</span>;
};
const hhmm = (t: string) => t.slice(0, 5);
const fee = (p?: number) => (p === undefined ? '–' : String(p / 100));

export function DeliveryView() {
  useRealtimeInvalidate('service_status', [['service']]);
  useRealtimeInvalidate('orders', [['slot-load']]);
  const status = useServiceStatus();
  const fees = useFees();
  const slots = useSlotLoad();
  const set = useSetServiceMode();
  const canEdit = useCan('offers');
  const toast = useToast();
  const [mode, setMode] = useState<ServiceMode | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  if (status.error) return <><PageHeader title="Delivery & service" /><EmptyState art="basket" icon="alert" title="We could not load the service status" message="Check your connection and try again." action="Try again" onAction={() => status.refetch()} /></>;
  const s = status.data;
  const current = s?.mode as ServiceMode | undefined;
  const picked = mode ?? current ?? 'normal';
  const text = message ?? s?.message ?? '';
  const dirty = !!s && (picked !== current || text !== (s.message ?? ''));
  const f = fees.data;

  return (
    <>
      <PageHeader title="Delivery & service" subtitle="Changes reach every customer's app within seconds">
        <Button size="sm" icon="check" disabled={!dirty || !canEdit} loading={set.isPending} onClick={() => (picked === 'normal' ? save() : setConfirm(true))}>Save changes</Button>
      </PageHeader>
      <div className="flex flex-col gap-s3">
        {s && s.mode !== 'normal' && <ServiceBanner mode={s.mode} title={s.mode === 'rain' ? 'Rain mode is on' : 'The shop is closed'} message={s.message ?? undefined} animated={false} />}

        <section aria-label="Service mode" role="radiogroup" className="grid gap-s1-5 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          {status.isPending ? <Skeleton variant="card" /> : MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={picked === m.id} disabled={!canEdit} onClick={() => setMode(m.id)}
              className={`flex min-h-touch-min items-start gap-s1-5 rounded-lg border bg-surface p-s2 text-left shadow-sm ${picked === m.id ? 'border-brand' : 'border-border'}`}>
              <span className={`grid size-s6 shrink-0 place-items-center rounded-md ${m.tone}`}><Icon name={m.icon} size={22} /></span>
              <span className="flex-1"><span className="block text-subtitle">{m.title}</span><span className="text-body-sm text-ink-muted">{m.body}</span></span>
              <span className={`mt-s0-5 size-s2 shrink-0 rounded-full border-2 ${picked === m.id ? 'border-brand bg-brand' : 'border-border-strong'}`} aria-hidden />
            </button>
          ))}
          <div className="sm:col-span-full"><TextField label="Message to customers" value={text} onChange={setMessage} maxLength={200} help="Optional. Keep it short and practical." /></div>
        </section>

        <div className="flex flex-wrap items-start gap-s2">
          <section className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-s1 p-s2">
              <h2 className="text-subtitle">Slot capacity · booked / max orders</h2>
              <span className="text-caption text-ink-muted">Counts orders not cancelled</span>
            </div>
            {slots.error ? <EmptyState art="basket" icon="alert" title="We could not load slots" message="Check your connection and try again." action="Try again" onAction={() => slots.refetch()} />
              : slots.isPending ? <div className="p-s2"><Skeleton variant="line" /></div>
              : slots.data.slots.length === 0 ? <EmptyState art="basket" title="No delivery slots yet" message="Slots will show up here once they exist." />
              : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-body-sm">
                    <thead className="bg-surface-sunken text-left text-label text-ink-muted">
                      <tr><th scope="col" className="px-s2 py-s1-5">Slot</th>{slots.data.days.map((d) => <th key={d.key} scope="col" className="whitespace-nowrap px-s1 py-s1-5">{d.label}</th>)}</tr>
                    </thead>
                    <tbody>
                      {slots.data.slots.map((sl) => (
                        <tr key={sl.id} className="border-t border-border">
                          <th scope="row" className="whitespace-nowrap px-s2 py-s1-5 text-left">{sl.label}</th>
                          {slots.data.days.map((d) => <td key={d.key} className="px-s1 py-s1"><Cap booked={slots.data.booked[`${sl.id}|${d.key}`] ?? 0} capacity={sl.capacity} /></td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            <div className="flex flex-wrap items-center gap-s2 border-t border-border p-s2 text-caption text-ink-muted">
              <span>Green: under 75%</span><span>Yellow: 75 to 99%</span><span>Red: full</span>
              <NotConnectedNote what="Editing slots and capacity" />
            </div>
          </section>

          <div className="flex min-w-0 flex-1 basis-[340px] flex-col gap-s2">
            <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
              <h2 className="flex items-center gap-s1 text-subtitle"><Icon name="rain" size={20} />Rain mode settings</h2>
              <div className="grid grid-cols-2 gap-s1-5">
                <DisabledField label="Rain fee" prefix="₹" value={fee(f?.rain_fee_paise)} />
                <DisabledField label="ETA shown" value={s?.rain_eta ?? ''} />
                <DisabledField label="Area affected" value={s?.rain_area ?? ''} />
                <DisabledField label="Delay shown" value={s?.rain_delay ?? ''} />
              </div>
              <div className="flex items-center justify-between gap-s1-5" title={NOT_CONNECTED}>
                <span><b className="block text-label">Turn on from weather alerts</b><span className="text-caption text-ink-muted">Switches rain mode on automatically</span></span>
                <span inert className="opacity-60"><Switch checked={!!s?.auto_rain} onChange={() => {}} label="Turn on rain mode from weather alerts" /></span>
              </div>
              <NotConnectedNote what="Rain settings" />
            </section>
            <section className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
              <h2 className="text-subtitle">Store hours & fees</h2>
              <div className="grid grid-cols-2 gap-s1-5">
                <DisabledField label="Opens" type="time" value={s ? hhmm(s.opens_at) : ''} />
                <DisabledField label="Closes" type="time" value={s ? hhmm(s.closes_at) : ''} />
                <DisabledField label="Last same-day order" type="time" value={s ? hhmm(s.last_order_at) : ''} />
                <DisabledField label="Delivery fee" prefix="₹" value={fee(f?.delivery_fee_paise)} />
                <DisabledField label="Free delivery above" prefix="₹" value={fee(f?.free_above_paise)} />
                <DisabledField label="Handling fee" prefix="₹" value={fee(f?.handling_fee_paise)} />
              </div>
              {fees.error && <p className="text-caption text-error-ink">Fees did not load. Reload the page to try again.</p>}
              {f && <p className="text-caption text-ink-muted">Customers pay {inr(f.delivery_fee_paise)} delivery, free above {inr(f.free_above_paise)}.</p>}
              <NotConnectedNote what="Hours and fees" />
            </section>
          </div>
        </div>
      </div>
      <ConfirmDialog open={confirm} title={`Switch to ${picked} mode?`} loading={set.isPending}
        message={picked === 'rain' ? 'Customers are notified and a rain fee is added to every bill.' : 'New orders for today are blocked and customers see the reopening time.'}
        confirmLabel="Switch mode" onCancel={() => setConfirm(false)} onConfirm={save} />
    </>
  );

  function save() {
    set.mutate({ mode: picked, message: text.trim() || undefined }, {
      onSuccess: () => { setConfirm(false); setMode(null); setMessage(null); toast('success', `Service mode is now ${picked}.`); },
      onError: (e) => { setConfirm(false); toast('error', e.message); },
    });
  }
}
