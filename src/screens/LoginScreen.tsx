import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, api } from '../api/client';
import { Button } from '../components/Button';
import { GoogleButton } from '../components/GoogleButton';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { Logo } from '../components/Logo';
import { OtpInput } from '../components/OtpInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { Reveal } from '../components/Reveal';
import { TextField } from '../components/TextField';
import { Text } from '../components/Text';
import { TextLink } from '../components/TextLink';
import { ROUTES } from '../navigation/routes';
import { useToast, useUser } from '../state';
import { FONT_FAMILY, useTheme } from '../theme';

/** Login-only measurements from the reference LoginScreen (entry.jsx). */
const SPEC = {
  logoSize: 72,
  phoneLength: 10,
  /** Supabase phone OTPs are 6 digits (4 is not supported). */
  otpLength: 6,
  /** Seconds before "Resend OTP" appears; matches auth.sms.max_frequency in supabase/config.jsonc. */
  resendSeconds: 30,
  /** Gap above "Get OTP", and above "Verify & continue". */
  phoneButtonGap: 20,
  otpButtonGap: 24,
  /** Vertical space around the "or" divider. */
  dividerGap: 24,
} as const;

type Step = 'phone' | 'otp';
type Busy = 'otp' | 'verify' | 'google' | null;
type OtpRequest = { requestId: string; expiresIn: number };

const formatPhone = (p: string) => p.replace(/(\d{5})(\d{5})/, '$1 $2');

/**
 * Phone number → one-time password, or Google. Validation problems (bad number, wrong code) show next to the field;
 * network failures show a Toast. Signed in → Home.
 */
export default function LoginScreen() {
  const router = useRouter();
  const toast = useToast();
  const user = useUser();
  const { colors, space, size } = useTheme();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [err, setErr] = useState('');
  const [req, setReq] = useState<OtpRequest | null>(null);
  const [timer, setTimer] = useState(0);
  const mounted = useRef(true);
  const [keyboardUp, setKeyboardUp] = useState(false);

  // Set on every run, not only cleared on cleanup: effects re-run (Fast Refresh, Strict Mode) and the flag must come back.
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Resend countdown, one tick per second.
  useEffect(() => {
    if (timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  // The legal footer gives its space to the form while typing; it returns when the keyboard closes.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardUp(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const changeNumber = useCallback(() => { setStep('phone'); setOtp(''); setErr(''); }, []);

  // Android back on the code step returns to the number step instead of leaving the screen.
  useEffect(() => {
    if (step !== 'otp') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { changeNumber(); return true; });
    return () => sub.remove();
  }, [step, changeNumber]);

  const fail = (e: unknown) => {
    if (!mounted.current) return;
    if (e instanceof ApiError && e.kind === 'validation') { setErr(e.message); return; }
    toast.show({
      type: 'error', message: 'Couldn’t reach FreshKart', detail: e instanceof Error ? e.message : 'Check your connection and try again.', duration: 4000,
    });
  };

  const send = async () => {
    setErr(''); setBusy('otp');
    try {
      const r = await api.auth.sendOtp(phone);
      if (!mounted.current) return;
      setReq(r); setOtp(''); setStep('otp'); setTimer(SPEC.resendSeconds);
      toast.show({ type: 'success', message: 'OTP sent', detail: `To +91 ${phone}.` });
    } catch (e) { fail(e); }
    if (mounted.current) setBusy(null);
  };

  const verify = async () => {
    if (!req) return;
    setErr(''); setBusy('verify');
    try {
      const r = await api.auth.verifyOtp(req.requestId, otp);
      user.login(r.user);
      router.replace(ROUTES.home);
      const first = r.user.name.split(' ')[0];
      toast.show({ type: 'success', message: first ? `Welcome back, ${first}!` : 'Welcome to FreshKart!' });
    } catch (e) { fail(e); if (mounted.current) setBusy(null); }
  };

  const google = async () => {
    setBusy('google');
    try {
      const r = await api.auth.google();
      if (!r) { if (mounted.current) setBusy(null); return; }
      user.login(r.user);
      router.replace(ROUTES.home);
    } catch (e) { fail(e); if (mounted.current) setBusy(null); }
  };

  const phoneReady = phone.length === SPEC.phoneLength;
  const otpReady = otp.length === SPEC.otpLength;
  const bold = { fontFamily: FONT_FAMILY['700'] } as const;

  // iOS needs the padding; Android already resizes the window for the keyboard, so avoiding it again would shrink the form twice.
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior="padding" enabled={Platform.OS === 'ios'}>
      {/* Top bar: back to the number step once a code has been sent */}
      <View style={{ minHeight: size.controlH, justifyContent: 'center', paddingTop: insets.top + space.s0_5, paddingHorizontal: space.s1 + Math.max(insets.left, 0) }}>
        {step === 'otp' ? <IconButton icon="chev-left" label="Change number" onPress={changeNumber} /> : null}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: space.s1, paddingHorizontal: space.s3, paddingBottom: space.s3 }}
      >
        <View style={{ marginBottom: space.s3, alignSelf: 'flex-start' }}>
          <Logo size={SPEC.logoSize} wordmark={false} />
        </View>

        {step === 'phone' ? (
          <Reveal key="phone" duration={220} offset={0}>
            <Text variant="titleLg" accessibilityRole="header" style={{ marginBottom: space.s0_5 + space.s0_5 / 2 }}>Log in or sign up</Text>
            <Text color="inkMuted" style={{ marginBottom: space.s3 + space.s0_5 }}>
              Enter your mobile number. We’ll send a one-time password to verify it.
            </Text>
            <TextField
              label="Mobile number"
              prefix="+91"
              keyboardType="number-pad"
              inputMode="numeric"
              // iOS offers the saved number above the keyboard. On Android this hint makes Google autofill open its full-screen phone sign-in, so it stays off there.
              autoComplete={Platform.OS === 'ios' ? 'tel-national' : 'off'}
              textContentType="telephoneNumber"
              maxLength={SPEC.phoneLength}
              placeholder="98765 43210"
              returnKeyType="next"
              value={phone}
              onChangeText={(v) => { if (busy) return; setPhone(v.replace(/\D/g, '')); setErr(''); }}
              error={err}
              help="Standard SMS rates may apply"
              onSubmitEditing={() => { if (phoneReady && !busy) send(); }}
            />
            <PrimaryButton block size="lg" style={{ marginTop: space.s2 + space.s0_5 }} disabled={!phoneReady} loading={busy === 'otp'} onPress={send}>
              Get OTP
            </PrimaryButton>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1_5, marginVertical: SPEC.dividerGap }}>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
              <Text variant="caption" color="inkMuted">or</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
            </View>
            <GoogleButton loading={busy === 'google'} disabled={busy === 'otp'} onPress={google} />
          </Reveal>
        ) : (
          <Reveal key="otp" duration={220} offset={space.s3} axis="x">
            <Text variant="titleLg" accessibilityRole="header" style={{ marginBottom: space.s0_5 + space.s0_5 / 2 }}>Verify your number</Text>
            <Text color="inkMuted" style={{ marginBottom: space.s3 + space.s0_5 }}>
              {`Enter the ${SPEC.otpLength}-digit code sent to `}
              <Text style={bold}>{`+91 ${formatPhone(phone)}`}</Text>
            </Text>
            {/* Stays editable while verifying so the keyboard does not drop; edits are ignored until the call returns. */}
            <OtpInput length={SPEC.otpLength} value={otp} onChange={(v) => { if (busy) return; setOtp(v); setErr(''); }} autoFocus invalid={!!err} />
            {err ? (
              <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5, marginTop: space.s1 + space.s0_5 / 2 }}>
                <Icon name="alert" size={14} color="errorInk" />
                <Text variant="caption" color="errorInk">{err}</Text>
              </View>
            ) : null}
            <View style={{ marginTop: space.s2, minHeight: size.touchMin, justifyContent: 'center' }}>
              {timer > 0 ? (
                <Text variant="bodySm" color="inkMuted" accessibilityLiveRegion="polite">
                  {'Resend code in '}
                  <Text variant="bodySm" style={[bold, { fontVariant: ['tabular-nums'] }]}>{`0:${String(timer).padStart(2, '0')}`}</Text>
                </Text>
              ) : (
                // Ghost button keeps the 44px hit area; the negative margin lines its label up with the text above.
                <Button variant="ghost" onPress={send} loading={busy === 'otp'} style={{ marginLeft: -space.s1_5 }}>Resend OTP</Button>
              )}
            </View>
            <PrimaryButton block size="lg" style={{ marginTop: SPEC.otpButtonGap - space.s0_5 }} disabled={!otpReady} loading={busy === 'verify'} onPress={verify}>
              Verify & continue
            </PrimaryButton>
          </Reveal>
        )}
      </ScrollView>

      {keyboardUp ? null : (
      <Text
        variant="caption" color="inkMuted"
        style={{ textAlign: 'center', paddingHorizontal: space.s4, paddingBottom: space.s2 + insets.bottom, paddingTop: space.s1 }}
      >
        {'By continuing, you agree to our '}
        <TextLink variant="caption" onPress={() => router.push(ROUTES.terms)}>Terms of Service</TextLink>
        {' and '}
        <TextLink variant="caption" onPress={() => router.push(ROUTES.privacy)}>Privacy Policy</TextLink>
        .
      </Text>
      )}
    </KeyboardAvoidingView>
  );
}
