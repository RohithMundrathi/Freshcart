import React from 'react';
import { Pressable, View } from 'react-native';
import type { Address } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Badge } from './Badge';
import { Icon } from './Icon';
import { Radio } from './Radio';
import { Text } from './Text';

/** Logo tile edge from the web spec (same as PaymentOption). */
const SPEC = { logo: 44 } as const;

export interface AddressCardProps {
  address: Address;
  selected?: boolean;
  /** Makes the card a radio. */
  onSelect?: (id: string) => void;
  /** Shows an Edit link (beside the radio when `onSelect` is set too). */
  onEdit?: (address: Address) => void;
  /** Checkout summary: one address line, no name and phone. */
  compact?: boolean;
}

/** Saved address: Home/Work mark, tag with a Default badge when selected, address lines, name and phone. */
export function AddressCard({ address: a, selected, onSelect, onEdit, compact }: AddressCardProps) {
  const { colors, space, radius, size } = useTheme();
  const body = (
    <>
      <View style={{ width: SPEC.logo, height: SPEC.logo, borderRadius: radius.sm + space.s0_5 / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? colors.brandSubtle : colors.surfaceSunken }}>
        <Icon name={a.tag === 'Work' ? 'briefcase' : 'home'} size={22} color={selected ? 'brandInk' : 'ink'} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s0_5 + space.s0_5 / 2 }}>
          <Text variant="subtitle">{a.tag}</Text>
          {selected ? <Badge tone="organic" size="sm">Default</Badge> : null}
        </View>
        <Text variant="bodySm" color="inkMuted" style={{ marginTop: space.s0_5 / 2 }}>{`${a.line1}, ${a.line2}${compact ? '' : `, ${a.city}`}`}</Text>
        {!compact ? <Text variant="caption" color="inkMuted" style={{ marginTop: space.s0_5 }}>{`${a.name} · ${a.phone}`}</Text> : null}
      </View>
      {onEdit ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`Edit ${a.tag} address`} onPress={() => onEdit(a)} hitSlop={space.s1} style={{ minHeight: size.touchMin, minWidth: size.touchMin, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="label" color="brand" style={{ fontFamily: FONT_FAMILY['600'] }}>Edit</Text>
        </Pressable>
      ) : null}
      {onSelect ? <Radio selected={!!selected} /> : null}
    </>
  );
  const frame = {
    flexDirection: 'row', alignItems: 'flex-start', gap: space.s1_5, padding: space.s1_5, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: selected && onSelect ? 2 : 1, borderColor: selected && onSelect ? colors.brand : colors.border, margin: selected && onSelect ? 0 : 1,
  } as const;
  return onSelect ? (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: !!selected }} accessibilityLabel={`${a.tag}, ${a.line1}, ${a.line2}, ${a.city}`} onPress={() => onSelect(a.id)} style={frame}
    >
      {body}
    </Pressable>
  ) : <View style={frame}>{body}</View>;
}
