import type { TextStyle, ViewStyle } from 'react-native';
import {
  colorTokens, shadowTokens, typeTokens, spacingTokens, radiusTokens, durationTokens, sizeTokens,
} from './tokens.generated';

export type ThemeName = 'light' | 'dark';
export type ThemeMode = 'system' | ThemeName;

export type ColorName = keyof (typeof colorTokens)['light'];
export type Colors = { [K in ColorName]: string };

export type TypeName = keyof typeof typeTokens;
export type ShadowName = keyof (typeof shadowTokens)['light'];
export type SpaceName = keyof typeof spacingTokens;
export type RadiusName = keyof typeof radiusTokens;

/** Native fonts are one family per weight (see src/theme/fonts.ts). */
export const FONT_FAMILY: Record<string, string> = {
  '400': 'Figtree_400Regular',
  '500': 'Figtree_500Medium',
  '600': 'Figtree_600SemiBold',
  '700': 'Figtree_700Bold',
  '800': 'Figtree_800ExtraBold',
};

export type TypeStyle = Required<Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight'>> & Pick<TextStyle, 'letterSpacing' | 'fontVariant'>;

const NUMERIC: TypeName[] = ['price', 'priceLg'];

function buildType(): Record<TypeName, TypeStyle> {
  const out = {} as Record<TypeName, TypeStyle>;
  (Object.keys(typeTokens) as TypeName[]).forEach((name) => {
    const { fontSize, lineHeight, fontWeight, ...rest } = typeTokens[name] as {
      fontSize: number; lineHeight: number; fontWeight: number; letterSpacing?: number;
    };
    // fontWeight is deliberately omitted: the weight is baked into fontFamily on native.
    out[name] = {
      fontFamily: FONT_FAMILY[String(fontWeight)], fontSize, lineHeight, ...rest,
      ...(NUMERIC.includes(name) ? { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] } : {}),
    };
  });
  return out;
}

export type Theme = {
  name: ThemeName;
  isDark: boolean;
  colors: Colors;
  type: Record<TypeName, TypeStyle>;
  space: { [K in SpaceName]: number };
  radius: { [K in RadiusName]: number };
  shadow: Record<ShadowName, ViewStyle>;
  duration: { [K in keyof typeof durationTokens]: number };
  size: { [K in keyof typeof sizeTokens]: number };
};

const type = buildType();

function build(name: ThemeName): Theme {
  return {
    name,
    isDark: name === 'dark',
    colors: { ...colorTokens[name] },
    type,
    space: { ...spacingTokens },
    radius: { ...radiusTokens },
    shadow: {
      sm: { ...shadowTokens[name].sm },
      md: { ...shadowTokens[name].md },
      lg: { ...shadowTokens[name].lg },
    },
    duration: { ...durationTokens },
    size: { ...sizeTokens },
  };
}

export const lightTheme: Theme = build('light');
export const darkTheme: Theme = build('dark');
export const themes: Record<ThemeName, Theme> = { light: lightTheme, dark: darkTheme };
