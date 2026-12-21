import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme, type ColorName } from '../theme';
import { Icon, type IconName } from './Icon';
import { RainEffect } from './RainEffect';
import { Text } from './Text';

/** Banner measurements from the web spec (`fk-svc`). */
const SPEC = { minHeight: 72, icon: 44, cta: 36, star: [{ top: 10, left: '62%', d: 3 }, { top: 22, left: '78%', d: 2 }, { bottom: 12, left: '54%', d: 2 }, { top: 14, left: '92%', d: 3 }] } as const;

const DEFAULTS: Record<'rain' | 'closed', { icon: IconName; title: string; message: string }> = {
  rain: { icon: 'rain', title: 'Rain mode is on', message: 'Deliveries may take a little longer. Stay dry — we’ve got this.' },
  closed: { icon: 'moon', title: 'We’re closed right now', message: 'Opens at 6:00 AM. Pre-order now for the first morning slot.' },
};

/** Colour roles per mode. `veil` is the translucent chip colour drawn over the fill. */
const LOOK: Record<'rain' | 'closed', { bg: ColorName; fg: ColorName; msg: ColorName; veil: ColorName; icon: ColorName; ctaBg: ColorName; ctaFg: ColorName; metaBg: ColorName | null; metaFg: ColorName }> = {
  rain: { bg: 'rain', fg: 'onRain', msg: 'onRain', veil: 'onRain', icon: 'onRain', ctaBg: 'onRain', ctaFg: 'rain', metaBg: null, metaFg: 'onRain' },
  closed: { bg: 'night', fg: 'onNight', msg: 'onNightMuted', veil: 'onNight', icon: 'accent', ctaBg: 'onNight', ctaFg: 'night', metaBg: 'accent', metaFg: 'onAccent' },
};

export interface ServiceBannerProps {
  mode: 'rain' | 'closed';
  /** `banner` (Home) or `note` (cart, checkout, tracking). */
  variant?: 'banner' | 'note';
  title?: string;
  message?: string;
  /** Fee / ETA or countdown pill. */
  meta?: string;
  /** CTA label; the whole banner is the tap target. */
  action?: string;
  onPress?: () => void;
  /** Animate the rain drops (rain banner only). */
  animated?: boolean;
}

/** Announces a service condition. Read the mode from `useUI().service`; show at most one per screen. */
export function ServiceBanner({ mode, variant = 'banner', title, message, meta, action, onPress, animated = true }: ServiceBannerProps) {
  const { colors, space, radius, size } = useTheme();
  const d = DEFAULTS[mode];

  if (variant === 'note') {
    const rain = mode === 'rain';
    return (
      <View
        accessibilityRole="alert"
        style={{
          flexDirection: 'row', alignItems: 'flex-start', gap: space.s1_5 - space.s0_5 / 2, padding: space.s1_5 - space.s0_5 / 2, borderRadius: radius.md,
          backgroundColor: rain ? colors.rainSubtle : colors.surfaceSunken,
        }}
      >
        <Icon name={d.icon} size={18} color={rain ? 'rainInk' : 'inkMuted'} />
        <Text variant="bodySm" color={rain ? 'rainInk' : 'ink'} style={{ flex: 1 }}>
          {title ? <Text variant="bodySm" color={rain ? 'rainInk' : 'ink'} style={{ fontFamily: FONT_FAMILY['700'] }}>{`${title} `}</Text> : null}
          {message ?? d.message}
        </Text>
        {meta ? <Text variant="bodySm" color={rain ? 'rainInk' : 'ink'} style={{ fontFamily: FONT_FAMILY['700'], fontVariant: ['tabular-nums'] }}>{meta}</Text> : null}
      </View>
    );
  }

  const look = LOOK[mode];
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'alert'}
      // Parts may already end in a full stop; drop it so the join doesn't read "slower..".
      accessibilityLabel={[title ?? d.title, message ?? d.message, meta, action].filter(Boolean).map((s) => String(s).replace(/\.$/, '')).join('. ')}
      onPress={onPress}
      disabled={!onPress}
      style={{
        minHeight: SPEC.minHeight, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: space.s1_5, borderRadius: radius.lg,
        paddingVertical: space.s1_5 + space.s0_5 / 2, paddingLeft: space.s1_5 + space.s0_5 / 2, paddingRight: space.s1_5, backgroundColor: colors[look.bg],
      }}
    >
      {mode === 'rain' && animated ? <RainEffect drops={26} opacity={0.35} /> : null}
      {mode === 'closed' ? (
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
          {SPEC.star.map((s, i) => (
            <View
              key={i}
              style={{ position: 'absolute', ...s, width: s.d, height: s.d, borderRadius: s.d / 2, backgroundColor: colors.onNight, opacity: 0.7 }}
            />
          ))}
        </View>
      ) : null}

      <View style={{ width: SPEC.icon, height: SPEC.icon, borderRadius: radius.full, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors[look.veil], opacity: 0.14 }} />
        <Icon name={d.icon} size={22} color={look.icon} />
      </View>

      <View style={{ flex: 1, minWidth: 0, gap: space.s0_5 / 2 }}>
        <Text color={look.fg} style={{ fontFamily: FONT_FAMILY['700'] }}>{title ?? d.title}</Text>
        <Text variant="bodySm" color={look.msg}>{message ?? d.message}</Text>
        {meta ? (
          <View style={{ alignSelf: 'flex-start', marginTop: space.s0_5 + space.s0_5 / 2, paddingHorizontal: space.s1, paddingVertical: space.s0_5 * 0.75, borderRadius: radius.full, overflow: 'hidden' }}>
            {look.metaBg ? (
              <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors[look.metaBg] }} />
            ) : (
              <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors[look.veil], opacity: 0.16 }} />
            )}
            <Text variant="overline" color={look.metaFg} style={{ letterSpacing: 0.3, fontVariant: ['tabular-nums'] }}>{meta}</Text>
          </View>
        ) : null}
      </View>

      {action ? (
        <View
          style={{
            minHeight: SPEC.cta, flexDirection: 'row', alignItems: 'center', gap: space.s0_5 / 2, paddingLeft: space.s1 + space.s0_5 / 2, paddingRight: space.s0_5 + space.s0_5 / 2,
            borderRadius: radius.full, backgroundColor: colors[look.ctaBg],
          }}
        >
          <Text variant="bodySm" color={look.ctaFg} style={{ fontFamily: FONT_FAMILY['700'] }}>{action}</Text>
          <Icon name="chev-right" size={16} strokeWidth={2.2} color={look.ctaFg} />
        </View>
      ) : null}
    </Pressable>
  );
}
