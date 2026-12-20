import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { EmptyState } from '../components/EmptyState';
import { Float } from '../components/Float';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { LottieAnimation } from '../components/LottieAnimation';
import { PopIn } from '../components/PopIn';
import { ProduceArt } from '../components/ProduceArt';
import { Reveal } from '../components/Reveal';
import { Skeleton } from '../components/Skeleton';
import { Text } from '../components/Text';
import { Wordmark } from '../components/Wordmark';
import type { ArtName } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { useToast, useUser } from '../state';
import { useTheme } from '../theme';

/**
 * Splash-only geometry and timing, copied from the reference SplashScreen (design-system/components/src/screens/entry.jsx).
 * These are illustration measurements, not design tokens.
 */
const SPEC = {
  /** Splash stays at least this long (ms) before auto-advancing. */
  minShowMs: 2600,
  blobLarge: { size: 420, top: -210, right: -170 },
  blobSmall: { size: 300, bottom: -150, left: -120, opacity: 0.7 },
  produceSize: 72,
  /** Edge of the loader under the tagline. */
  loaderSize: 44,
  logoSize: 64,
  logoPopMs: 900,
  wordmarkSize: 34,
  wordmarkTracking: -0.04,
  /** Gap between the logo mark and the wordmark. */
  titleGap: 20,
  /** Gap between the wordmark and the tagline. */
  taglineGap: 6,
  riseOffset: 14,
  riseMs: 600,
  riseDelayMs: 500,
  floatAmplitude: 6,
  floatPeriodMs: 3200,
  produceRiseMs: 700,
  /** Footer's gap between icon and text. */
  footerGap: 6,
  footerLeafSize: 14,
  footerLine: { width: 240, height: 14 },
} as const;

/** Sprite name, x offset, y offset from screen centre, and animation delay in seconds. */
const PRODUCE: [ArtName, number, number, number][] = [
  ['tomato', -120, -190, 0],
  ['broccoli', 96, -170, 0.4],
  ['carrot', -128, 150, 0.8],
  ['capsicum', 110, 170, 1.2],
  ['lemon', 120, -10, 1.6],
  ['onion', -130, -10, 2],
];

type Load = 'loading' | 'ready' | 'empty' | 'error';

/**
 * Brand splash. Warms the catalog while it plays, then auto-advances after the minimum time:
 * Onboarding on first launch, Login if signed out, Home if signed in. A tap skips ahead.
 */
export default function SplashScreen() {
  const router = useRouter();
  const toast = useToast();
  const user = useUser();
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();

  const [load, setLoad] = useState<Load>('loading');
  const [attempt, setAttempt] = useState(0);
  const [waited, setWaited] = useState(false);
  const left = useRef(false);

  const go = useCallback(() => {
    if (left.current) return;
    left.current = true;
    const { onboarded, loggedIn } = user;
    router.replace(!onboarded ? ROUTES.onboarding : !loggedIn ? ROUTES.login : user.profile.role === 'rider' ? ROUTES.rider : ROUTES.home);
  }, [router, user]);

  // Minimum display time.
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), SPEC.minShowMs);
    return () => clearTimeout(t);
  }, []);

  // Catalog warm-up. Re-runs when "Try again" bumps `attempt`.
  useEffect(() => {
    let live = true;
    setLoad('loading');
    Promise.all([api.catalog.categories(), api.catalog.products()])
      .then(([categories, products]) => {
        if (live) setLoad(categories.length === 0 || products.length === 0 ? 'empty' : 'ready');
      })
      .catch((e: unknown) => {
        if (!live) return;
        toast.show({
          type: 'error', message: 'Couldn’t load the store', detail: e instanceof Error ? e.message : 'Check your connection and try again.', duration: 4000,
        });
        setLoad('error');
      });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // An error doesn't strand the user: continue and let Home fetch again. Empty waits for "Try again".
  useEffect(() => {
    if (waited && (load === 'ready' || load === 'error')) go();
  }, [waited, load, go]);

  const empty = load === 'empty';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue"
      disabled={empty}
      onPress={go}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, overflow: 'hidden' }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', width: SPEC.blobLarge.size, height: SPEC.blobLarge.size, borderRadius: SPEC.blobLarge.size / 2,
          backgroundColor: colors.brandSubtle, top: SPEC.blobLarge.top, right: SPEC.blobLarge.right,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', width: SPEC.blobSmall.size, height: SPEC.blobSmall.size, borderRadius: SPEC.blobSmall.size / 2,
          backgroundColor: colors.brandSubtle, bottom: SPEC.blobSmall.bottom, left: SPEC.blobSmall.left, opacity: SPEC.blobSmall.opacity,
        }}
      />

      {empty ? (
        <EmptyState
          art="basket"
          icon="store"
          title="Our shelves are empty right now"
          message="We’re restocking from partner farms. Try again in a minute."
          action="Try again"
          onAction={() => setAttempt((n) => n + 1)}
        />
      ) : (
        <>
          {/* Full-bleed layer, so each sprite's 50% position is relative to the whole page, as in the reference. */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {PRODUCE.map(([art, x, y, d]) => (
              <Reveal
                key={art}
                duration={SPEC.produceRiseMs}
                offset={SPEC.riseOffset}
                delay={(0.3 + d / 4) * 1000}
                style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: x - SPEC.produceSize / 2, marginTop: y - SPEC.produceSize / 2 }}
              >
                <Float amplitude={SPEC.floatAmplitude} period={SPEC.floatPeriodMs} delay={d * 1000}>
                  <ProduceArt art={art} bare size={SPEC.produceSize} />
                </Float>
              </Reveal>
            ))}
          </View>

          <PopIn duration={SPEC.logoPopMs}>
            <Logo size={SPEC.logoSize} wordmark={false} />
          </PopIn>

          <Reveal duration={SPEC.riseMs} offset={SPEC.riseOffset} delay={SPEC.riseDelayMs} style={{ alignItems: 'center', marginTop: SPEC.titleGap, paddingHorizontal: space.s3 }}>
            <Wordmark size={SPEC.wordmarkSize} tracking={SPEC.wordmarkTracking} />
            <Text color="inkMuted" style={{ marginTop: SPEC.taglineGap, textAlign: 'center' }}>Freshness Delivered to Your Doorstep.</Text>
            <LottieAnimation name="loader-leaf" size={SPEC.loaderSize} style={{ marginTop: space.s2 }} />
          </Reveal>

          <Reveal
            duration={SPEC.riseMs}
            offset={SPEC.riseOffset}
            delay={SPEC.riseDelayMs}
            style={{ position: 'absolute', bottom: Math.max(space.s6, insets.bottom + space.s2), flexDirection: 'row', alignItems: 'center', gap: SPEC.footerGap }}
          >
            {load === 'loading' ? (
              <Skeleton width={SPEC.footerLine.width} height={SPEC.footerLine.height} />
            ) : (
              <>
                <Icon name="leaf" size={SPEC.footerLeafSize} color="inkMuted" />
                <Text variant="caption" color="inkMuted">Sourced daily from 1,200+ partner farms</Text>
              </>
            )}
          </Reveal>
        </>
      )}
    </Pressable>
  );
}
