import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { useTheme, type ColorName } from '../theme';
import { ICON_PATHS } from './iconPaths';

type BaseName = keyof typeof ICON_PATHS;
export type IconName = BaseName | 'heart-fill' | 'star-fill';

/** Only these two glyphs are solid; everything else is a line icon. */
const FILLED = new Set<IconName>(['heart-fill', 'star-fill']);

/** Icon sizes from the Icon spec: 20 default, 22 in nav and app bars, 16 inline. */
export const ICON_SIZE = { inline: 16, md: 20, nav: 22 } as const;
export const ICON_STROKE = { rest: 1.75, active: 2.1 } as const;

export interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  /** Colour token (the web set draws in `currentColor`). Defaults to `ink`. */
  color?: ColorName;
  /** Accessibility label — only when the icon stands alone without text. */
  label?: string;
  /** Duotone: a soft fill of the same colour inside the line glyph (active bottom-nav tabs). */
  duo?: boolean;
}

/** Fill opacity of a duotone icon. */
const DUO_OPACITY = 0.22;

export function Icon({ name, size = ICON_SIZE.md, strokeWidth = ICON_STROKE.rest, color = 'ink', label, duo }: IconProps) {
  const { colors } = useTheme();
  const d = ICON_PATHS[name.replace('-fill', '') as BaseName];
  if (!d) return null;
  const tint = colors[color];
  const filled = FILLED.has(name);
  return (
    <Svg
      width={size} height={size} viewBox="0 0 24 24"
      fill={filled || duo ? tint : 'none'} fillOpacity={duo && !filled ? DUO_OPACITY : 1} stroke={tint} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <Path d={d} />
    </Svg>
  );
}

export const ICON_NAMES: IconName[] = [...(Object.keys(ICON_PATHS) as BaseName[]), 'heart-fill', 'star-fill'];
