'use client';
import { when } from '@/lib/format';
import { PERMISSIONS, ROLES, ROLE_LABEL, accessLabel } from '@/lib/rbac';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { PageHeader } from '@/ui/admin/PageHeader';
import { Button, EmptyState, Skeleton, Switch } from '@/ui/fk';
import { useSelf } from '../queries';

const th = 'whitespace-nowrap border-b border-border bg-surface-sunken px-s1-5 py-s1 text-left text-caption text-ink-muted';
const td = 'border-b border-border px-s1-5 py-s1 align-middle last:border-b-0';

export function TeamView() {
  const { data: me, isPending, error, refetch } = useSelf();

  return (
    <>
      <PageHeader title="Team & roles" subtitle="Each account carries one role, set server-side. This app cannot list or change them yet." />
      {error ? (
        <EmptyState art="basket" icon="alert" title="We could not load your account" message="Check your connection and try again." action="Try again" onAction={() => refetch()} />
      ) : (
        <div className="flex flex-wrap items-start gap-s2">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-s2">
            <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
              <h2 className="p-s2 text-subtitle">Staff</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-separate border-spacing-0 text-body-sm">
                  <thead><tr><th scope="col" className={th}>Person</th><th scope="col" className={th}>Role</th><th scope="col" className={th}>Last sign-in</th><th scope="col" className={th}>Two-step sign-in</th></tr></thead>
                  <tbody>
                    {isPending ? (
                      <tr><td colSpan={4} className={td}><Skeleton count={2} /></td></tr>
                    ) : (
                      <tr>
                        <th scope="row" className={`${td} text-left font-medium`}><b className="block">{me.email}</b><span className="text-caption text-ink-muted">You</span></th>
                        <td className={td}><span className="fk-badge fk-badge--sm fk-badge--deal">{me.role ? ROLE_LABEL[me.role] : '–'}</span></td>
                        <td className={td}>{me.lastSignIn ? when(me.lastSignIn) : '–'}</td>
                        <td className={me.twoStep ? td : `${td} font-semibold text-accent-ink`}>{me.twoStep ? 'On' : 'Not set up'}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="p-s2"><NotConnectedNote what="Listing other staff" /></div>
            </section>

            <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
              <h2 className="p-s2 text-subtitle">What each role can do</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-separate border-spacing-0 text-body-sm">
                  <thead><tr><th scope="col" className={th}>Permission</th>{ROLES.map((r) => <th key={r} scope="col" className={th}>{ROLE_LABEL[r]}</th>)}</tr></thead>
                  <tbody>
                    {PERMISSIONS.map((p) => (
                      <tr key={p.key}>
                        <th scope="row" className={`${td} text-left font-medium`}>{p.label}</th>
                        {ROLES.map((r) => { const c = accessLabel(p.access[r]); return <td key={r} className={c === '–' ? `${td} text-ink-muted` : `${td} font-semibold text-brand-ink`}>{c}</td>; })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-s2">
            <section aria-label="Invite staff" className="flex flex-col gap-s1-5 rounded-lg border border-border bg-surface p-s2 shadow-sm">
              <h2 className="text-title">Invite staff</h2>
              <label className="fk-field"><span className="fk-field__label">Work email</span><span className="fk-field__control"><input type="email" inputMode="email" disabled title={NOT_CONNECTED} placeholder="name@freshkart.in" /></span></label>
              <label className="fk-field"><span className="fk-field__label">Role</span>
                <select disabled title={NOT_CONNECTED} className="h-control-h w-full rounded-md border border-border-strong bg-surface px-s1-5 text-body text-ink disabled:opacity-60">{ROLES.map((r) => <option key={r}>{ROLE_LABEL[r]}</option>)}</select>
              </label>
              <div className="flex items-center justify-between gap-s1-5 opacity-60" title={NOT_CONNECTED}>
                <span><b className="block text-label">Require two-step sign-in</b><span className="text-caption text-ink-muted">Required for every role</span></span>
                <fieldset disabled className="m-0 border-0 p-0"><Switch checked={false} onChange={() => {}} label="Require two-step sign-in" /></fieldset>
              </div>
              <Button block icon="send" disabled title={NOT_CONNECTED}>Send invite</Button>
              <NotConnectedNote what="Inviting staff and changing roles" />
            </section>
            <section className="flex flex-col gap-s1 rounded-lg border border-border bg-surface p-s2 shadow-sm">
              <h2 className="text-subtitle">Audit log</h2>
              <p className="text-body-sm text-ink-muted">No audit log is recorded yet.</p>
              <NotConnectedNote what="The audit log" />
            </section>
          </div>
        </div>
      )}
    </>
  );
}
