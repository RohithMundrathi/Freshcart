import React, { useEffect, useMemo, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import LottieView from 'lottie-react-native';
import { useAnimationGatesFor } from './lottieGates';
import { ANIMATIONS, META, type AnimationName } from '../theme/animations';
import { useTheme } from '../theme';

export type { AnimationName } from '../theme/animations';

// The dark ink the files were drawn with (#202A25). Fills and strokes of exactly this colour follow `tint`.
const INK: [number, number, number] = [0.1255, 0.1647, 0.1451];
const near = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01 && Math.abs(a[2] - b[2]) < 0.01;

function parseColor(css: string): [number, number, number] | null {
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(css);
  if (hex) return [parseInt(hex[1].slice(0, 2), 16) / 255, parseInt(hex[1].slice(2, 4), 16) / 255, parseInt(hex[1].slice(4, 6), 16) / 255];
  const rgb = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(css);
  return rgb ? [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255] : null;
}

// Lottie colorFilters can only target layers by name, and every shape group here is called "g", so the ink is swapped in
// the JSON itself, on a copy, once per animation and tint.
function recolor(node: unknown, to: [number, number, number]) {
  if (Array.isArray(node)) { node.forEach((n) => recolor(n, to)); return; }
  if (!node || typeof node !== 'object') return;
  const o = node as { ty?: string; c?: { a?: number; k?: number[] } } & Record<string, unknown>;
  if ((o.ty === 'fl' || o.ty === 'st') && o.c && o.c.a === 0 && Array.isArray(o.c.k) && near(o.c.k, INK)) o.c.k = [...to, o.c.k[3] ?? 1];
  for (const k of Object.keys(o)) if (typeof o[k] === 'object') recolor(o[k], to);
}

const cache = new Map<string, object>();
/** The animation's JSON with its ink recoloured to `tint`, memoised per tint. */
export function tintedSource(name: AnimationName, tint: string): object {
  const rgb = parseColor(tint);
  if (!rgb || near(rgb, INK)) return ANIMATIONS[name];
  const key = `${name}|${rgb.map((v) => v.toFixed(4)).join(',')}`;
  let out = cache.get(key);
  if (!out) {
    out = JSON.parse(JSON.stringify(ANIMATIONS[name])) as object;
    recolor((out as { layers: unknown }).layers, rgb);
    cache.set(key, out);
  }
  return out;
}

export interface LottieAnimationProps {
  name: AnimationName;
  /** Square edge in px (default 120). */
  size?: number;
  width?: number;
  height?: number;
  /** Defaults per animation (see META). */
  loop?: boolean;
  /** False shows the first frame and does not play. */
  autoplay?: boolean;
  speed?: number;
  /** Change it to play again. */
  playKey?: string | number;
  /** Fires once when a one-shot ends (immediately under reduced motion). Loops never call it. */
  onComplete?: () => void;
  accessibilityLabel?: string;
  /** False when the animation only decorates text that says the same thing. */
  accessible?: boolean;
  /** Colour for the dark ink parts; defaults to the theme's `ink`. */
  tint?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Plays one of the nine FreshKart Lottie animations. Under reduced motion it shows a still frame instead (loops: the middle,
 * one-shots: the last). Loops pause when the screen loses focus or the app goes to the background; a one-shot plays once and
 * holds its last frame.
 */
export function LottieAnimation({
  name, size = 120, width, height, loop, autoplay = true, speed = 1, playKey = 0, onComplete, accessibilityLabel, accessible = true, tint, style,
}: LottieAnimationProps) {
  const { colors } = useTheme();
  const ref = useRef<LottieView>(null);
  const { reduced, running } = useAnimationGatesFor(autoplay);
  const meta = META[name];
  const doLoop = loop ?? meta.loop;
  const finished = useRef(false);
  const source = useMemo(() => tintedSource(name, tint ?? colors.ink), [name, tint, colors.ink]);

  useEffect(() => { finished.current = false; }, [playKey, name]);

  // Pause and resume with focus and app state. A one-shot that already finished is left where it is.
  useEffect(() => {
    if (reduced || !ref.current) return;
    if (running && (doLoop || !finished.current)) ref.current.resume();
    else ref.current.pause();
  }, [running, reduced, doLoop]);

  // Under reduced motion there is no animation to wait for.
  useEffect(() => {
    if (reduced && !doLoop) onComplete?.();
  }, [reduced, doLoop, playKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View
      accessible={accessible}
      accessibilityRole={accessible ? 'image' : undefined}
      accessibilityLabel={accessible ? (accessibilityLabel ?? meta.label) : undefined}
      importantForAccessibility={accessible ? 'yes' : 'no-hide-descendants'}
      accessibilityElementsHidden={!accessible}
      style={[{ width: width ?? size, height: height ?? size }, style]}
    >
      <LottieView
        key={`${name}-${playKey}-${reduced}`}
        ref={ref}
        source={source as never}
        style={{ width: '100%', height: '100%' }}
        resizeMode="contain"
        loop={doLoop && !reduced}
        autoPlay={autoplay && !reduced}
        speed={speed}
        // A fixed frame when not playing: the middle of a loop, the end of a one-shot.
        {...(reduced ? { progress: doLoop ? 0.5 : 1 } : {})}
        onAnimationFinish={(cancelled) => { if (!cancelled) { finished.current = true; onComplete?.(); } }}
      />
    </View>
  );
}
