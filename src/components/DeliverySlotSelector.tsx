import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { Slot } from '../models/types';
import { FONT_FAMILY, useTheme } from '../theme';
import { Text } from './Text';

/** Date pill and slot cell sizes from the web spec. */
const SPEC = { pillW: 64, pillH: 72, slotMinH: 52, dayFont: 20 } as const;

export interface DeliveryDate { id: string; dow: string; day: number; mon: string }

export interface DeliverySlotSelectorProps {
  dates: DeliveryDate[];
  date: string;
  onDate: (id: string) => void;
  slots: Slot[];
  slot: string | null;
  onSlot: (id: string) => void;
  /** Hour of day (0–24). Today's slots whose cutoff has passed are struck through and disabled; 24 closes all of today. */
  nowHour: number;
  /** When set (the server knows best), it decides which slots are unavailable instead of `nowHour`. */
  isUnavailable?: (dateId: string, slotId: string) => boolean;
}

/** Horizontal date pills (selected = `brand` fill) over a two-column grid of slots (selected = `brand-subtle` with a `brand` ring). Both rows are radio groups. */
export function DeliverySlotSelector({ dates, date, onDate, slots, slot, onSlot, nowHour, isUnavailable }: DeliverySlotSelectorProps) {
  const { colors, space, radius } = useTheme();
  const rows: Slot[][] = [];
  for (let i = 0; i < slots.length; i += 2) rows.push(slots.slice(i, i + 2));

  return (
    <View>
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Delivery date"
        contentContainerStyle={{ gap: space.s1, padding: space.s0_5 / 2 }}
      >
        {dates.map((d, i) => {
          const on = date === d.id;
          return (
            <Pressable
              key={d.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${d.dow} ${d.day} ${d.mon}${i === 0 ? ', today' : ''}`} onPress={() => onDate(d.id)}
              style={{
                width: SPEC.pillW, height: SPEC.pillH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: space.s0_5 / 2,
                backgroundColor: on ? colors.brand : colors.surface, borderWidth: 1, borderColor: on ? colors.brand : colors.border,
              }}
            >
              <Text variant="caption" color={on ? 'onBrand' : 'inkMuted'} style={{ fontFamily: FONT_FAMILY['500'] }}>{d.dow}</Text>
              <Text color={on ? 'onBrand' : 'ink'} style={{ fontFamily: FONT_FAMILY['800'], fontSize: SPEC.dayFont, lineHeight: SPEC.dayFont + space.s0_5, fontVariant: ['tabular-nums'] }}>{d.day}</Text>
              <Text variant="caption" color={on ? 'onBrand' : 'inkMuted'} style={{ fontFamily: FONT_FAMILY['500'] }}>{i === 0 ? 'Today' : d.mon}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View accessibilityRole="radiogroup" accessibilityLabel="Time slot" style={{ marginTop: space.s1_5, gap: space.s1 }}>
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: space.s1 }}>
            {row.map((s) => {
              const past = isUnavailable ? isUnavailable(date, s.id) : date === dates[0].id && s.cutoff <= nowHour;
              const on = slot === s.id && !past;
              return (
                <Pressable
                  key={s.id} disabled={past} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: past }}
                  accessibilityLabel={`${s.label}, ${past ? 'unavailable' : s.note}`} onPress={() => onSlot(s.id)}
                  style={{
                    flex: 1, minHeight: SPEC.slotMinH, justifyContent: 'center', paddingVertical: space.s0_5 + space.s0_5 / 2, paddingHorizontal: space.s1_5 - space.s0_5 / 2,
                    borderRadius: radius.md, backgroundColor: on ? colors.brandSubtle : colors.surface, borderWidth: on ? 2 : 1, borderColor: on ? colors.brand : colors.border,
                    opacity: past ? 0.45 : 1,
                  }}
                >
                  <Text variant="label" color={on ? 'brandInk' : 'ink'} style={{ fontFamily: FONT_FAMILY['700'], textDecorationLine: past ? 'line-through' : 'none' }}>{s.label}</Text>
                  <Text variant="caption" color={on ? 'brandInk' : 'inkMuted'}>{past ? 'Unavailable' : s.note}</Text>
                </Pressable>
              );
            })}
            {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}
