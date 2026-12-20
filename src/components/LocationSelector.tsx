import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT_FAMILY, useTheme, type ColorName } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

export type LocationTone = 'rain' | 'closed';

export interface LocationSelectorProps {
  label?: string;
  /** Tag + street, e.g. "Home · Road No. 12". Truncates with an ellipsis. */
  address: string;
  /** Delivery estimate shown after the label, e.g. "18 min". */
  eta?: string;
  /** Recolours the pin and ETA while the service is in rain or closed mode. */
  tone?: LocationTone;
  onPress: () => void;
}

const PIN: Record<LocationTone | 'normal', { bg: ColorName; fg: ColorName }> = {
  normal: { bg: 'brandSubtle', fg: 'brandInk' },
  rain: { bg: 'rainSubtle', fg: 'rainInk' },
  closed: { bg: 'brandSubtle', fg: 'brandInk' },
};
const ETA: Record<LocationTone | 'normal', ColorName> = { normal: 'brand', rain: 'rainInk', closed: 'inkMuted' };

/** Pin, "Deliver to · ETA" and the bold address with a chevron. Tapping opens the address picker. */
export function LocationSelector({ label = 'Deliver to', address, eta, tone, onPress }: LocationSelectorProps) {
  const { colors, space, size, radius } = useTheme();
  const key = tone ?? 'normal';
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${label} ${address}. Change address`} onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1, minHeight: size.touchMin, minWidth: 0 }}
    >
      <View style={{ width: size.controlHSm, height: size.controlHSm, borderRadius: radius.full, backgroundColor: colors[PIN[key].bg], alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="pin" size={18} color={PIN[key].fg} />
      </View>
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text variant="caption" color="inkMuted" numberOfLines={1} style={{ fontFamily: FONT_FAMILY['500'] }}>
          {label}
          {eta ? <>{' · '}<Text variant="caption" color={ETA[key]} style={{ fontFamily: FONT_FAMILY['700'] }}>{eta}</Text></> : null}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 / 2 }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: FONT_FAMILY['700'] }}>{address}</Text>
          <Icon name="chev-down" size={16} />
        </View>
      </View>
    </Pressable>
  );
}
