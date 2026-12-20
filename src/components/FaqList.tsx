import React from 'react';
import { Pressable, View } from 'react-native';
import type { Faq } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';
import { Reveal } from './Reveal';
import { Text } from './Text';

export interface FaqListProps {
  title: string;
  faqs: Faq[];
  /** Id of the open question, or null. One is open at a time. */
  openId: string | null;
  onToggle: (id: string) => void;
}

/** Card of questions that expand to their answer (accordion, one open at a time). */
export function FaqList({ title, faqs, openId, onToggle }: FaqListProps) {
  const { colors, space, radius } = useTheme();
  return (
    <View style={{ paddingVertical: space.s0_5, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: 'hidden' }}>
      <Text variant="overline" color="inkMuted" accessibilityRole="header" style={{ paddingHorizontal: space.s2, paddingTop: space.s1_5 - space.s0_5 / 2, paddingBottom: space.s0_5 }}>{title}</Text>
      {faqs.map((f) => {
        const open = openId === f.id;
        return (
          <View key={f.id} style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
            <Pressable
              accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => onToggle(f.id)}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: space.s1_5, minHeight: 48, paddingVertical: space.s1_5 - space.s0_5 / 2, paddingHorizontal: space.s2,
                backgroundColor: pressed ? colors.surfaceSunken : 'transparent',
              })}
            >
              <Text variant="label" style={{ flex: 1, fontFamily: FONT_FAMILY['600'] }}>{f.q}</Text>
              <Icon name={open ? 'chev-up' : 'chev-down'} size={18} color="inkMuted" />
            </Pressable>
            {open ? (
              <Reveal duration={220} offset={0}>
                <Text variant="bodySm" color="inkMuted" style={{ paddingHorizontal: space.s2, paddingBottom: space.s1_5 }}>{f.a}</Text>
              </Reveal>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
