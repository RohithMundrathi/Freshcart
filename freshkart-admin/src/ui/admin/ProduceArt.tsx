'use client';
import { Avatar } from '@astryxdesign/core/Avatar';
import { ART } from '@/ui/data/art';
import { useTheme } from './ThemeRoot';

// FreshKart tile colours (light, dark) from the app's tokens. Tile + produce are one piece of artwork, so these are art fills, not UI colour.
const TILE = {
  neutral: ['#f2f6f3', '#1d2622'], red: ['#fdeceb', '#3a2120'], orange: ['#fdf0e2', '#3a2a1b'],
  green: ['#e8f5ec', '#17301f'], cream: ['#f6f2e8', '#2e2a20'],
} as const;
type AvatarSize = 16 | 20 | 24 | 32 | 36 | 40 | 48 | 60 | 64 | 72 | 96 | 128 | 144 | 180;

/** A produce illustration on its tinted tile, as one fixed-size image (an Astryx Avatar, so it never shrinks in a tight row). */
export function ProduceArt({ art, tint = 'neutral', size = 48, round, label }: { art: string; tint?: string; size?: AvatarSize; round?: boolean; label?: string }) {
  const { theme } = useTheme();
  const bg = (TILE[tint as keyof typeof TILE] ?? TILE.neutral)[theme === 'dark' ? 1 : 0];
  // The produce SVG (120×120 viewBox) nested at 78% on the tile.
  const produce = ((ART as Record<string, string>)[art] ?? '').replace('<svg ', '<svg x="13" y="13" width="94" height="94" ');
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${bg}"/>${produce}</svg>`)}`;
  return <Avatar src={src} alt={label ?? ''} size={size} shape={round ? 'circle' : 'rounded'} tooltip={label ?? false} />;
}
