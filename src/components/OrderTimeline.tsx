import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Stepper measurements from the web spec (`fk-tl`). */
const SPEC = { dot: 28, line: 2, current: 10, halo: 4, gap: 14, rowGap: 20, titleFont: 15, hTitleFont: 11, hTitleLine: 13, hGap: 6 } as const;

export interface OrderTimelineProps {
  steps: string[];
  /** Index of the current step. */
  current: number;
  /** Per-step time shown under the title (vertical only); pending steps show "Pending" when empty. */
  times?: string[];
  /** Compact row for order cards: titles only, line between dots. */
  horizontal?: boolean;
  /** Only the first step is done; everything else stays pending. */
  cancelled?: boolean;
}

type State = 'done' | 'current' | 'pending';

/** A connector that fills with `brand` (growing from its start) over `duration-slow` when its step is done. */
function Fill({ on, horizontal }: { on: boolean; horizontal?: boolean }) {
  const { colors, duration } = useTheme();
  const reduced = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => { v.value = reduced ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: duration.slow }); }, [on, reduced, duration.slow, v]);
  const style = useAnimatedStyle(() => (horizontal ? { transform: [{ scaleX: v.value }] } : { transform: [{ scaleY: v.value }] }));
  return (
    <Animated.View
      style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.brand, transformOrigin: horizontal ? 'left' : 'top' }, style]}
    />
  );
}

/** Vertical (tracking) or horizontal (order cards) stepper: done = filled `brand` dot with a check, current = ringed dot with a halo, pending = hollow. */
export function OrderTimeline({ steps, current, times = [], horizontal, cancelled }: OrderTimelineProps) {
  const { colors, space } = useTheme();
  const [w, setW] = useState(0);
  const last = steps.length - 1;
  const stateOf = (i: number): State => (cancelled ? (i === 0 ? 'done' : 'pending') : i < current || (i === current && current === last) ? 'done' : i === current ? 'current' : 'pending');

  return (
    <View accessibilityRole="list" accessibilityLabel="Order progress" style={{ flexDirection: horizontal ? 'row' : 'column' }}>
      {steps.map((s, i) => {
        const state = stateOf(i);
        const dot = (
          <View
            style={{
              width: SPEC.dot, height: SPEC.dot, borderRadius: SPEC.dot / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center', zIndex: 1,
              borderColor: state === 'pending' ? colors.borderStrong : colors.brand, backgroundColor: state === 'done' ? colors.brand : colors.surface,
              boxShadow: state === 'current' ? [{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: SPEC.halo, color: colors.brandSubtle }] : undefined,
            }}
          >
            {state === 'done' ? <Icon name="check" size={16} strokeWidth={2.6} color="onBrand" /> : null}
            {state === 'current' ? <View style={{ width: SPEC.current, height: SPEC.current, borderRadius: SPEC.current / 2, backgroundColor: colors.brand }} /> : null}
          </View>
        );
        const line = i < last ? (
          <View
            style={horizontal
              ? { position: 'absolute', top: SPEC.dot / 2 - SPEC.line / 2, left: w / 2 + SPEC.dot / 2, width: Math.max(0, w - SPEC.dot), height: SPEC.line, backgroundColor: colors.border, overflow: 'hidden' }
              : { position: 'absolute', left: SPEC.dot / 2 - SPEC.line / 2, top: SPEC.dot, bottom: 0, width: SPEC.line, backgroundColor: colors.border, overflow: 'hidden' }}
          >
            <Fill on={stateOf(i) === 'done' && !cancelled} horizontal={horizontal} />
          </View>
        ) : null;

        return horizontal ? (
          <View
            key={s} accessible accessibilityLabel={`${s}, ${state === 'done' ? 'done' : state === 'current' ? 'current step' : 'pending'}`}
            onLayout={i === 0 ? (e) => setW(e.nativeEvent.layout.width) : undefined}
            style={{ flex: 1, alignItems: 'center', gap: SPEC.hGap }}
          >
            {line}
            {dot}
            <Text
              color={state === 'pending' ? 'inkMuted' : 'ink'}
              style={{ textAlign: 'center', fontFamily: FONT_FAMILY[state === 'pending' ? '500' : '600'], fontSize: SPEC.hTitleFont, lineHeight: SPEC.hTitleLine }}
            >
              {s}
            </Text>
          </View>
        ) : (
          <View
            key={s} accessible accessibilityLabel={`${s}, ${state === 'done' ? 'done' : state === 'current' ? 'current step' : 'pending'}${times[i] ? `, ${times[i]}` : ''}`}
            style={{ flexDirection: 'row', gap: SPEC.gap, paddingBottom: i < last ? SPEC.rowGap : 0 }}
          >
            {line}
            <View style={{ width: SPEC.dot }}>{dot}</View>
            <View style={{ flex: 1, paddingTop: space.s0_5 - 1 }}>
              <Text color={state === 'pending' ? 'inkMuted' : 'ink'} style={{ fontFamily: FONT_FAMILY[state === 'pending' ? '500' : '600'], fontSize: SPEC.titleFont }}>{s}</Text>
              <Text variant="caption" color="inkMuted">{times[i] || (state === 'pending' ? 'Pending' : '')}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
