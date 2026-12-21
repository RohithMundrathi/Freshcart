import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Illustration } from '../components/Illustration';
import { Logo } from '../components/Logo';
import { Pager } from '../components/Pager';
import { PagerDots } from '../components/PagerDots';
import { PrimaryButton } from '../components/PrimaryButton';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { ONBOARDING_SLIDES } from '../data/catalog';
import type { OnboardingSlide } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { useToast, useUser } from '../state';
import { useTheme } from '../theme';

/** Onboarding-only measurements from the reference OnboardingScreen (entry.jsx). */
const SPEC = {
  logoSize: 28,
  /** Skeleton stand-ins: the scene is 300×240, a text line is shorter than the real one. */
  sceneAspect: 300 / 240,
  overlineLine: { width: 80, height: 11 },
} as const;

/**
 * First-launch intro: three swipeable slides with a pager. Skip and Get Started both mark onboarding as
 * done (persisted), then continue to Home if already signed in, otherwise Login.
 */
export default function OnboardingScreen() {
  const router = useRouter();
  const toast = useToast();
  const user = useUser();
  const { colors, space, radius, size } = useTheme();
  const insets = useSafeAreaInsets();

  const [slides, setSlides] = useState<OnboardingSlide[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [i, setI] = useState(0);

  useEffect(() => {
    let live = true;
    setSlides(null);
    api.content.onboarding()
      .then((list) => { if (live) setSlides(list); })
      .catch((e: unknown) => {
        if (!live) return;
        toast.show({
          type: 'error', message: 'Couldn’t load the intro', detail: e instanceof Error ? e.message : 'Check your connection and try again.', duration: 4000,
        });
        // The intro must never block the app: fall back to the copy bundled with it.
        setSlides(ONBOARDING_SLIDES);
      });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const finish = useCallback(() => {
    user.finishOnboarding();
    api.auth.setOnboarded().catch(() => undefined); // signed out: useAuthSync records it on the next sign-in
    router.replace(user.loggedIn ? ROUTES.home : ROUTES.login);
  }, [router, user]);

  const loading = slides === null;
  const empty = slides !== null && slides.length === 0;
  const count = slides?.length ?? 0;
  const last = !loading && !empty && i === count - 1;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {/* Top bar */}
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingTop: insets.top + space.s0_5, paddingLeft: Math.max(insets.left, 0) + space.s2 + space.s0_5, paddingRight: Math.max(insets.right, 0) + space.s1,
        }}
      >
        <Logo size={SPEC.logoSize} />
        {last || empty ? <View style={{ height: size.controlH }} /> : <Button variant="ghost" onPress={finish}>Skip</Button>}
      </View>

      {/* Body */}
      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.s3 }} accessibilityLabel="Loading" accessibilityLiveRegion="polite">
          <View
            style={{
              borderRadius: radius.xl, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border,
              paddingVertical: space.s2 + space.s0_5, paddingHorizontal: space.s1, marginBottom: space.s4,
            }}
          >
            <Skeleton aspect={SPEC.sceneAspect} />
          </View>
          <Skeleton width={SPEC.overlineLine.width} height={SPEC.overlineLine.height} style={{ marginBottom: space.s1 }} />
          <Skeleton count={2} height={space.s3 + space.s0_5} style={{ marginBottom: space.s1_5 }} />
          <Skeleton count={3} height={space.s2} />
        </View>
      ) : empty ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            art="basket"
            icon="leaf"
            title="We’re still setting up"
            message="The intro isn’t ready yet. Skip it and start shopping, or try again."
            action="Try again"
            onAction={() => setAttempt((n) => n + 1)}
            secondary="Skip"
            onSecondary={finish}
          />
        </View>
      ) : (
        <Pager
          data={slides}
          keyExtractor={(s) => s.id}
          index={i}
          onIndexChange={setI}
          renderPage={(s, n) => (
            // Each page scrolls vertically when it is taller than the screen (small phones, large text).
            <ScrollView
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.s3 }}
            >
              <View
                style={{
                  borderRadius: radius.xl, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border,
                  paddingVertical: space.s2 + space.s0_5, paddingHorizontal: space.s1, marginBottom: space.s4,
                }}
              >
                <Illustration name={s.art} />
              </View>
              <Text variant="overline" color="brand" upper style={{ marginBottom: space.s1 }}>{`Step ${n + 1} of ${count}`}</Text>
              <Text variant="display" accessibilityRole="header" style={{ marginBottom: space.s1_5 }}>{s.title}</Text>
              <Text color="inkMuted">{s.body}</Text>
            </ScrollView>
          )}
        />
      )}

      {/* Footer */}
      {empty ? null : (
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s2,
            paddingTop: space.s2, paddingHorizontal: space.s3, paddingBottom: space.s3 + insets.bottom,
          }}
        >
          {loading ? (
            <>
              <Skeleton width={space.s6} height={space.s1} />
              <Skeleton width={size.controlH + space.s1} height={size.controlH + space.s1} />
            </>
          ) : (
            <>
              <PagerDots count={count} index={i} onChange={setI} />
              {last ? (
                <PrimaryButton size="lg" iconRight="chev-right" onPress={finish}>Get Started</PrimaryButton>
              ) : (
                <PrimaryButton size="lg" icon="chev-right" accessibilityLabel="Next" onPress={() => setI(i + 1)} />
              )}
            </>
          )}
        </View>
      )}
    </View>
  );
}
