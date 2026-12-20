import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { ILLUSTRATION } from '../data/art';
import type { IllustrationName } from '../models/types';

/** Scenes are drawn on a 300×240 canvas. */
const RATIO = 300 / 240;

export interface IllustrationProps {
  name: IllustrationName;
  /** Accessibility label; omit when nearby text already describes the scene. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/** Full-width flat scene (onboarding slides, rain mode, shop closed). Scales to its container's width. */
export function Illustration({ name, label, style }: IllustrationProps) {
  const xml = ILLUSTRATION[name];
  return (
    <View
      accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      style={[{ width: '100%', aspectRatio: RATIO }, style]}
    >
      {xml ? <SvgXml xml={xml} width="100%" height="100%" /> : null}
    </View>
  );
}
