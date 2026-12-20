import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme';
import { Badge } from './Badge';
import { Icon } from './Icon';

/** Map placeholder geometry from the web reference, in its 360×230 drawing space. */
const SPEC = { w: 360, h: 230, marker: 40, startX: 60, startY: 170, spanX: 210, spanY: 110, slideMs: 1000 } as const;

export interface LiveMapProps {
  /** 0 (shop) to 1 (your door). */
  progress: number;
  /** Badge text, e.g. "Live · updated just now". */
  caption: string;
  /** Spoken description of the map. */
  label: string;
}

/** Stand-in for a real map: streets, blocks, the route and a delivery marker that glides along it. Swap for react-native-maps behind this same slot. */
export function LiveMap({ progress, caption, label }: LiveMapProps) {
  const { colors, space, radius, shadow } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const p = useSharedValue(progress);
  useEffect(() => { p.value = reduced ? progress : withTiming(progress, { duration: SPEC.slideMs }); }, [progress, reduced, p]);

  // The drawing is scaled to cover the box (xMidYMid slice); the marker follows the same transform.
  const scale = Math.max(width / SPEC.w, 1);
  const offX = (width - SPEC.w * scale) / 2;
  const offY = (SPEC.h - SPEC.h * scale) / 2;
  const marker = useAnimatedStyle(() => ({
    left: offX + (SPEC.startX + p.value * SPEC.spanX) * scale - SPEC.marker / 2,
    top: offY + (SPEC.startY - p.value * SPEC.spanY) * scale - SPEC.marker / 2,
  }));

  return (
    <View
      accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: SPEC.h, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${SPEC.w} ${SPEC.h}`} preserveAspectRatio="xMidYMid slice">
        <G stroke={colors.border} strokeWidth={14} fill="none" strokeLinecap="round">
          <Path d="M-10 60h380M-10 150h380M90 -10v250M250 -10v250M-10 210L360 20" />
        </G>
        <G fill={colors.tileGreen}>
          <Rect x={110} y={80} width={120} height={50} rx={10} />
          <Rect x={10} y={80} width={60} height={50} rx={10} />
          <Rect x={270} y={170} width={80} height={50} rx={10} />
        </G>
        <G fill={colors.surface}>
          <Rect x={10} y={168} width={64} height={40} rx={6} />
          <Rect x={110} y={168} width={120} height={40} rx={6} />
          <Rect x={270} y={80} width={80} height={50} rx={6} />
          <Rect x={110} y={0} width={120} height={44} rx={6} />
        </G>
        <Path d="M60 170 L90 150 L250 150 L250 60 L270 60" stroke={colors.brand} strokeWidth={4} fill="none" strokeDasharray="2 8" strokeLinecap="round" />
        <Circle cx={270} cy={60} r={16} fill={colors.brand} opacity={0.18} />
        <Circle cx={270} cy={60} r={8} fill={colors.brand} stroke={colors.surface} strokeWidth={3} />
        <Circle cx={60} cy={170} r={6} fill={colors.ink} />
      </Svg>
      <Animated.View
        style={[
          { position: 'absolute', width: SPEC.marker, height: SPEC.marker, borderRadius: radius.full, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', opacity: width ? 1 : 0 },
          shadow.md, marker,
        ]}
      >
        <Icon name="truck" size={20} color="brand" />
      </Animated.View>
      <View style={{ position: 'absolute', left: space.s1_5, top: space.s1_5 }}>
        <Badge raised>{caption}</Badge>
      </View>
    </View>
  );
}
