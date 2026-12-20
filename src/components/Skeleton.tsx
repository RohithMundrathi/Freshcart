import React, { useEffect, useState } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme';

const SHIMMER_MS = 1300;

/** Soft highlight sweeping across a block. The one gradient the system allows. */
function Shimmer({ width }: { width: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const x = useSharedValue(-width);

  useEffect(() => {
    if (reduced || width === 0) return;
    x.value = -width;
    x.value = withRepeat(withTiming(width, { duration: SHIMMER_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(x);
  }, [reduced, width, x]);

  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  if (reduced || width === 0) return null;

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width }, sweep]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="fk-shimmer" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.surfaceRaised} stopOpacity={0} />
            <Stop offset="0.5" stopColor={colors.surfaceRaised} stopOpacity={0.6} />
            <Stop offset="1" stopColor={colors.surfaceRaised} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fk-shimmer)" />
      </Svg>
    </Animated.View>
  );
}

function Block({ width, height, aspect, radius, style }: { width?: DimensionValue; height?: number; aspect?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { colors, radius: r } = useTheme();
  const [w, setW] = useState(0);
  return (
    <View
      onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      style={[{ width: width ?? '100%', ...(aspect ? { aspectRatio: aspect } : { height }), borderRadius: radius ?? r.sm, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }, style]}
    >
      <Shimmer width={w} />
    </View>
  );
}

export interface SkeletonProps {
  /** `card` (ProductCard) · `row` (ProductRow) · `circle` (CategoryCard) · `line` (text, with `count`). */
  variant?: 'card' | 'row' | 'circle' | 'line';
  width?: DimensionValue;
  height?: number;
  /** `line` only: width ÷ height. Sizes the block from its width instead of a fixed height (use for media). */
  aspect?: number;
  /** Number of lines for `line`; the last one is shorter. */
  count?: number;
  style?: StyleProp<ViewStyle>;
}

/** Loading placeholder shaped like the real layout. Hidden from assistive tech: announce loading in text instead. */
export function Skeleton({ variant = 'line', width, height, aspect, count = 1, style }: SkeletonProps) {
  const { colors, space, radius, size } = useTheme();
  const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

  if (variant === 'card') {
    return (
      <View
        {...hidden}
        style={[{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.s1, gap: space.s1 }, style]}
      >
        <Block height={0} style={{ aspectRatio: 1 / 0.86, height: undefined }} radius={radius.md} />
        <View style={{ paddingHorizontal: space.s0_5, paddingBottom: space.s0_5, gap: space.s1 }}>
          <Block width="70%" height={space.s2 - space.s0_5 / 2} />
          <Block width="45%" height={space.s1_5 - space.s0_5 / 2} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.s0_5 }}>
            <Block width={space.s6} height={space.s2 + space.s0_5 / 2} />
            <Block width={space.s6 + space.s2} height={size.controlHSm} />
          </View>
        </View>
      </View>
    );
  }

  if (variant === 'row') {
    const thumb = space.s6 + space.s3 + space.s0_5;
    return (
      <View {...hidden} style={[{ flexDirection: 'row', gap: space.s1_5, alignItems: 'center' }, style]}>
        <Block width={thumb} height={thumb} radius={radius.md} />
        <View style={{ flex: 1, gap: space.s1 }}>
          <Block width="60%" height={space.s2 - space.s0_5 / 2} />
          <Block width="35%" height={space.s1_5} />
          <Block width="45%" height={space.s3 + space.s0_5} />
        </View>
      </View>
    );
  }

  if (variant === 'circle') {
    const d = (typeof width === 'number' ? width : undefined) ?? space.s6 + space.s2;
    return <View {...hidden} style={style}><Block width={d} height={d} radius={radius.full} /></View>;
  }

  return (
    <View {...hidden} style={[{ gap: space.s1 }, style]}>
      {Array.from({ length: count }).map((_, i) => (
        <Block key={i} aspect={aspect} height={height ?? space.s1_5} width={i === count - 1 && count > 1 ? '60%' : width} />
      ))}
    </View>
  );
}
