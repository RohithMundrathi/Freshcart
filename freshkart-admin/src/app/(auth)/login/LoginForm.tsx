'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { roleFromClaims } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/browser';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { Button, Icon, Skeleton, TextField } from '@/ui/fk';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
type Values = z.infer<typeof schema>;
const codeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.');

const NETWORK = 'We could not reach the server. Try again in a moment.';
const down = (status?: number) => !!status && status >= 500;

type Step = 'checking' | 'credentials' | 'verify' | 'enroll';
type Enroll = { qr: string; secret: string };

/**
 * Password or magic link, then a mandatory authenticator code (TOTP): staff who have no factor yet set one up
 * here, everyone else verifies. Nobody reaches the app below aal2; the middleware and server layouts enforce it too.
 * `proceed` is the single place that decides the next step, so a magic-link return or a page reload resumes correctly.
 */
export function LoginForm({ next, linkError }: { next: string; linkError?: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('checking');
  const [error, setError] = useState<string | null>(linkError ? 'That sign-in link is invalid or has expired. Request a new one.' : null);
  const [info, setInfo] = useState<string | null>(null);
  const [factorId, setFactorId] = useState('');
  const [enroll, setEnroll] = useState<Enroll | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const { control, handleSubmit, getValues, trigger, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const go = (to: string) => { router.replace(to); router.refresh(); };

  const proceed = async () => {
    const auth = createClient().auth;
    const claims = (await auth.getClaims()).data?.claims as Record<string, any> | undefined;
    if (!claims) return setStep('credentials');
    if (!roleFromClaims(claims)) return go('/staff-only');
    if (claims.aal === 'aal2') return go(next);

    const factors = await auth.mfa.listFactors();
    if (factors.error) { setError(NETWORK); return setStep('credentials'); }
    const verified = factors.data.totp[0];
    if (verified) { setFactorId(verified.id); return setStep('verify'); }

    // First sign-in: clear any half-finished setup, then start a fresh one.
    for (const f of factors.data.all.filter((x) => x.factor_type === 'totp' && x.status === 'unverified')) await auth.mfa.unenroll({ factorId: f.id });
    const made = await auth.mfa.enroll({ factorType: 'totp', friendlyName: 'FreshKart Admin' });
    if (made.error) { setError(NETWORK); return setStep('credentials'); }
    setFactorId(made.data.id);
    setEnroll({ qr: made.data.totp.qr_code, secret: made.data.totp.secret });
    setStep('enroll');
  };

  useEffect(() => { proceed(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = handleSubmit(async (v) => {
    setError(null); setInfo(null);
    const { error: e } = await createClient().auth.signInWithPassword(v);
    if (e) return setError(down(e.status) ? NETWORK : 'Email or password is wrong. Check both and try again.');
    await proceed();
  });

  const sendLink = async () => {
    setError(null); setInfo(null);
    if (!(await trigger('email'))) return;
    setBusy(true);
    const { error: e } = await createClient().auth.signInWithOtp({
      email: getValues('email').trim(),
      // Staff accounts are created by an admin: a sign-in link must never create one.
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setBusy(false);
    if (e?.status === 429) return setError('Too many requests. Wait a minute and try again.');
    if (e && down(e.status)) return setError(NETWORK);
    // Same answer whether or not the address is a staff member, so this cannot be used to look people up.
    setInfo('Check your email. If that address belongs to a staff member, a sign-in link is on its way.');
  };

  const verify = async () => {
    if (busy) return;
    const ok = codeSchema.safeParse(code);
    if (!ok.success) return setCodeError(ok.error.issues[0].message);
    setCodeError(undefined); setBusy(true);
    const { error: e } = await createClient().auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    if (e) { setCode(''); return setCodeError(down(e.status) ? NETWORK : 'That code is wrong or has expired. Enter the current code.'); }
    go(next);
  };

  const restart = async () => {
    await createClient().auth.signOut();
    setStep('credentials'); setEnroll(null); setCode(''); setCodeError(undefined); setError(null); setInfo(null);
  };

  const heading = step === 'enroll' ? 'Set up two-step sign-in' : step === 'verify' ? 'Two-step verification' : 'Sign in';
  const sub = step === 'enroll' ? 'Scan the code with an authenticator app, then enter the 6-digit code it shows.'
    : step === 'verify' ? 'Enter the 6-digit code from your authenticator app.' : 'Use your FreshKart work account.';

  return (
    <div className="flex w-full max-w-sm flex-col gap-s2">
      <div>
        <h2 className="text-title-lg">{heading}</h2>
        <p className="mt-s0-5 text-body text-ink-muted">{sub}</p>
      </div>

      {step === 'checking' && <Skeleton variant="line" count={3} />}

      {(step === 'verify' || step === 'enroll') && (
        <div className="flex flex-col gap-s1-5">
          {enroll && step === 'enroll' && (
            <div className="flex flex-col items-center gap-s1 rounded-lg border border-border bg-surface p-s2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enroll.qr} alt="QR code for your authenticator app" width={176} height={176} className="rounded-md bg-surface" />
              <p className="text-caption text-ink-muted">Cannot scan it? Enter this key instead:</p>
              <code className="break-all text-center text-body-sm font-semibold">{enroll.secret}</code>
            </div>
          )}
          <TextField label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" autoFocus
            value={code} onChange={(v: string) => !busy && setCode(v.replace(/\D/g, ''))} onEnter={verify} error={codeError} />
          <Button block size="lg" loading={busy} onClick={verify}>{step === 'enroll' ? 'Turn on and sign in' : 'Verify and sign in'}</Button>
          <button type="button" className="fk-link self-center" onClick={restart}>Use a different account</button>
        </div>
      )}

      {step === 'credentials' && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-s1-5">
          <Controller name="email" control={control} render={({ field }) => (
            <TextField label="Work email" type="email" autoComplete="username" inputMode="email" value={field.value} onChange={field.onChange} error={errors.email?.message} />
          )} />
          <Controller name="password" control={control} render={({ field }) => (
            <TextField label="Password" type="password" autoComplete="current-password" value={field.value} onChange={field.onChange} error={errors.password?.message} />
          )} />
          {error && <p role="alert" className="text-body-sm text-error-ink">{error}</p>}
          {info && <p role="status" className="rounded-md bg-brand-subtle p-s1-5 text-body-sm text-brand-ink">{info}</p>}
          <Button type="submit" block size="lg" loading={isSubmitting}>Continue</Button>
          <Button variant="secondary" block size="lg" loading={busy} onClick={sendLink}>Email me a sign-in link</Button>
          {/* A reset needs its own "choose a new password" page and an allow-listed redirect, which do not exist yet. */}
          <Button variant="ghost" block disabled title={NOT_CONNECTED}>Forgot password</Button>
          <NotConnectedNote what="Password reset" />
        </form>
      )}
      {error && step !== 'credentials' && <p role="alert" className="text-body-sm text-error-ink">{error}</p>}
      <p className="mt-s1 flex items-center gap-s0-5 text-caption text-ink-muted"><Icon name="lock" size={14} />For FreshKart staff only. Sign-ins are logged.</p>
    </div>
  );
}
