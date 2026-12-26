'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { LockClosedIcon } from '@heroicons/react/24/outline';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Code } from '@astryxdesign/core/Code';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { callFunction } from '@/lib/functions';
import { roleFromClaims } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/browser';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
type Values = z.infer<typeof schema>;
const codeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.');
const setupSchema = z.string().regex(/^\d{8}$/, 'Enter the 8-digit setup code.');

const NETWORK = 'We could not reach the server. Try again in a moment.';
const down = (status?: number) => !!status && status >= 500;
const fieldError = (message?: string) => (message ? { type: 'error' as const, message } : undefined);

type Step = 'checking' | 'credentials' | 'verify' | 'enroll' | 'approve';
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
    const meta = claims.app_metadata as Record<string, any> | undefined;
    const now = Date.now();
    const windowOpen = !!(meta?.mfa_enroll_from && now >= Date.parse(meta.mfa_enroll_from) && now <= Date.parse(meta.mfa_enroll_until));
    // A new authenticator counts only once its setup code is in (staff-enroll-confirm); until then the server refuses it.
    if (claims.aal === 'aal2') return windowOpen && !meta?.mfa_factor_id ? setStep('approve') : go(next);

    const factors = await auth.mfa.listFactors();
    if (factors.error) { setError(NETWORK); return setStep('credentials'); }
    const verified = factors.data.totp[0];
    if (verified) { setFactorId(verified.id); return setStep('verify'); }

    // Enrolment is invite-only: a super admin opens a window for this account and gives the person a setup code.
    if (!windowOpen) {
      await auth.signOut();
      setError('Two-step setup is by invitation. Ask a super admin to open it for your account, then sign in again.');
      return setStep('credentials');
    }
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
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/callback/?next=${encodeURIComponent(next)}` },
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
    setCode('');
    await proceed();
  };

  const approve = async () => {
    if (busy) return;
    const ok = setupSchema.safeParse(code);
    if (!ok.success) return setCodeError(ok.error.issues[0].message);
    setCodeError(undefined); setBusy(true);
    try {
      await callFunction('staff-enroll-confirm', { setup_code: code });
      // The approval is in app_metadata: get a token that carries it before entering the app.
      await createClient().auth.refreshSession();
      go(next);
    } catch (e) {
      setCode('');
      setCodeError(e instanceof Error ? e.message : NETWORK);
    } finally {
      setBusy(false);
    }
  };

  const restart = async () => {
    await createClient().auth.signOut();
    setStep('credentials'); setEnroll(null); setCode(''); setCodeError(undefined); setError(null); setInfo(null);
  };

  const heading = step === 'enroll' ? 'Set up two-step sign-in' : step === 'verify' ? 'Two-step verification' : step === 'approve' ? 'Enter your setup code' : 'Sign in';
  const sub = step === 'enroll' ? 'Scan the code with an authenticator app, then enter the 6-digit code it shows.'
    : step === 'verify' ? 'Enter the 6-digit code from your authenticator app.'
    : step === 'approve' ? 'Your admin gave you an 8-digit setup code. Enter it to finish turning on two-step sign-in.'
    : 'Use your FreshKart work account.';
  const errorBanner = error && <Banner status="error" title={error} role="alert" />;

  return (
    <VStack gap={2} width="100%" maxWidth={384}>
      <VStack gap={0.5}>
        <Heading level={2}>{heading}</Heading>
        <Text color="secondary">{sub}</Text>
      </VStack>

      {step === 'checking' && <VStack gap={1}>{[0, 1, 2].map((i) => <Skeleton key={i} height={20} index={i} />)}</VStack>}

      {(step === 'verify' || step === 'enroll') && (
        <VStack gap={1.5}>
          {enroll && step === 'enroll' && (
            <Card>
              <VStack gap={1} hAlign="center">
                {/* Astryx has no plain Image component (Thumbnail is a small file tile), and the QR must render at full size to scan. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={enroll.qr} alt="QR code for your authenticator app" width={176} height={176} />
                <Text type="supporting">Cannot scan it? Enter this key instead:</Text>
                <Text weight="semibold" justify="center" wordBreak="break-all"><Code size="inherit">{enroll.secret}</Code></Text>
              </VStack>
            </Card>
          )}
          <TextInput label="6-digit code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" hasAutoFocus
            value={code} onChange={(v) => { if (!busy) setCode(v.replace(/\D/g, '').slice(0, 6)); }} onEnter={verify} status={fieldError(codeError)} />
          <Button variant="primary" size="lg" width="100%" isLoading={busy} onClick={verify} label={step === 'enroll' ? 'Turn on and sign in' : 'Verify and sign in'} />
          <HStack hAlign="center"><Link onClick={restart}>Use a different account</Link></HStack>
        </VStack>
      )}

      {step === 'approve' && (
        <VStack gap={1.5}>
          <TextInput label="8-digit setup code" inputMode="numeric" autoComplete="off" placeholder="12345678" hasAutoFocus
            value={code} onChange={(v) => { if (!busy) setCode(v.replace(/\D/g, '').slice(0, 8)); }} onEnter={approve} status={fieldError(codeError)} />
          <Button variant="primary" size="lg" width="100%" isLoading={busy} onClick={approve} label="Finish setup and sign in" />
          <HStack hAlign="center"><Link onClick={restart}>Use a different account</Link></HStack>
        </VStack>
      )}

      {step === 'credentials' && (
        // Astryx has no Form component (FormLayout is layout only), so the native <form> owns submit.
        <form onSubmit={submit} noValidate>
          <VStack gap={1.5}>
            <Controller name="email" control={control} render={({ field }) => (
              <TextInput label="Work email" type="email" autoComplete="username" inputMode="email" value={field.value} onChange={(x) => field.onChange(x)} status={fieldError(errors.email?.message)} />
            )} />
            <Controller name="password" control={control} render={({ field }) => (
              <TextInput label="Password" type="password" autoComplete="current-password" value={field.value} onChange={(x) => field.onChange(x)} status={fieldError(errors.password?.message)} />
            )} />
            {errorBanner}
            {info && <Banner status="info" title={info} role="status" />}
            <Button type="submit" variant="primary" size="lg" width="100%" isLoading={isSubmitting} label="Continue" />
            <Button variant="secondary" size="lg" width="100%" isLoading={busy} onClick={sendLink} label="Email me a sign-in link" />
            {/* A reset needs its own "choose a new password" page and an allow-listed redirect, which do not exist yet. */}
            <Button variant="ghost" width="100%" isDisabled tooltip={NOT_CONNECTED} label="Forgot password" />
            <NotConnectedNote what="Password reset" />
          </VStack>
        </form>
      )}
      {step !== 'credentials' && errorBanner}
      <HStack gap={0.5} vAlign="center">
        <Icon icon={LockClosedIcon} size="xsm" color="secondary" />
        <Text type="supporting">For FreshKart staff only. Sign-ins are logged.</Text>
      </HStack>
    </VStack>
  );
}
