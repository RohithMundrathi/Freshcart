import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../theme';

/** Mouth for 1 (very sad) to 5 (delighted) on a 24px face: a curve whose middle dips for sad and rises for happy. */
const MOUTH = ['M8 17q4-4.5 8 0', 'M8.5 16.5q3.5-2.5 7 0', 'M8.5 15.5h7', 'M8.5 14.5q3.5 3 7 0', 'M7.5 13.5q4.5 6 9 0z'];

/**
 * The expressive face under rating stars (the person asked for emoji there; the app has no emoji in copy, so it is drawn).
 * `accent` face with `onAccent` features, so it reads the same in light and dark.
 */
export function RatingFace({ value, size }: { value: number; size: number }) {
  const { colors } = useTheme();
  const i = Math.max(1, Math.min(5, Math.round(value))) - 1;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false} importantForAccessibility="no-hide-descendants">
      <Circle cx={12} cy={12} r={11} fill={colors.accent} />
      <Circle cx={8.5} cy={9.5} r={1.3} fill={colors.onAccent} />
      <Circle cx={15.5} cy={9.5} r={1.3} fill={colors.onAccent} />
      <Path d={MOUTH[i]} stroke={colors.onAccent} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill={i === 4 ? colors.onAccent : 'none'} />
    </Svg>
  );
}
