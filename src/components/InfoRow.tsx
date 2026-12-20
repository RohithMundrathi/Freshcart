import React from 'react';
import { View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Icon tile edge from the web spec (`fk-listrow__icon`). */
const SPEC = { tile: 40 } as const;

export interface InfoRowProps {
  icon: IconName;
  title: string;
  body: string;
  /** `rain` tints the tile with the rain family; `neutral` uses `surface-sunken`. */
  tone?: 'rain' | 'neutral';
}

/** Non-interactive fact row: icon tile, a bold title and a muted explanation. */
export function InfoRow({ icon, title, body, tone = 'rain' }: InfoRowProps) {
  const { colors, space, radius } = useTheme();
  const rain = tone === 'rain';
  return (
    <View style={{ flexDirection: 'row', gap: space.s1_5, paddingVertical: space.s1 + space.s0_5 / 2 }}>
      <View style={{ width: SPEC.tile, height: SPEC.tile, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: rain ? colors.rainSubtle : colors.surfaceSunken }}>
        <Icon name={icon} size={20} color={rain ? 'rainInk' : 'ink'} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: FONT_FAMILY['600'] }}>{title}</Text>
        <Text variant="bodySm" color="inkMuted">{body}</Text>
      </View>
    </View>
  );
}
