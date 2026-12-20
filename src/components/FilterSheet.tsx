import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Slider from '@react-native-community/slider';
import type { Category } from '../models/types';
import { DEFAULT_FILTERS, DISCOUNT_STEPS, PRICE_MAX, PRICE_MIN, PRICE_STEP, type Filters } from '../models/filters';
import { SORT_OPTIONS } from '../models/product';
import { FONT_FAMILY, useTheme } from '../theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Sheet } from './Sheet';
import { Switch } from './Switch';
import { Text } from './Text';

export interface FilterSheetProps {
  open: boolean;
  onClose: () => void;
  value: Filters;
  onApply: (filters: Filters) => void;
  categories: Category[];
  /** Matches for the staged filters; drives "Show results (n)". */
  resultCount?: (filters: Filters) => number;
}

/** Bottom sheet: sort, category, max price, discount and the Organic / In-stock switches. Edits are staged until "Show results". */
export function FilterSheet({ open, onClose, value, onApply, categories, resultCount }: FilterSheetProps) {
  const { colors, space, size } = useTheme();
  const [f, setF] = useState(value);
  useEffect(() => { if (open) setF(value); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((s) => ({ ...s, [k]: v }));

  const group = { paddingVertical: space.s1_5, borderBottomWidth: 1, borderBottomColor: colors.border } as const;
  const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: space.s1 } as const;
  const title = (children: React.ReactNode) => (
    <Text variant="label" style={{ fontFamily: FONT_FAMILY['700'], marginBottom: space.s1 + space.s0_5 / 2 }}>{children}</Text>
  );

  return (
    <Sheet
      open={open} onClose={onClose} title="Filters"
      footer={(
        <>
          <Button variant="secondary" block onPress={() => setF({ ...DEFAULT_FILTERS, sort: f.sort })} style={{ flex: 1 }}>Reset</Button>
          <Button block onPress={() => { onApply(f); onClose(); }} style={{ flex: 2 }}>
            {`Show results${resultCount ? ` (${resultCount(f)})` : ''}`}
          </Button>
        </>
      )}
    >
      <View style={group}>
        {title('Sort by')}
        <View style={chips}>
          {SORT_OPTIONS.map((o) => <Chip key={o.value} soft active={f.sort === o.value} onPress={() => set('sort', o.value)}>{o.label}</Chip>)}
        </View>
      </View>

      <View style={group}>
        {title('Category')}
        <View style={chips}>
          <Chip soft active={f.category === 'all'} onPress={() => set('category', 'all')}>All</Chip>
          {categories.map((c) => <Chip key={c.id} soft active={f.category === c.id} onPress={() => set('category', c.id)}>{c.label}</Chip>)}
        </View>
      </View>

      <View style={group}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {title('Max price')}
          <Text variant="label" color="brand" style={{ fontFamily: FONT_FAMILY['700'], fontVariant: ['tabular-nums'] }}>
            {f.maxPrice >= PRICE_MAX ? 'Any' : `Up to ₹${f.maxPrice}`}
          </Text>
        </View>
        <Slider
          accessibilityLabel="Maximum price"
          style={{ height: size.touchMin }}
          minimumValue={PRICE_MIN} maximumValue={PRICE_MAX} step={PRICE_STEP} value={f.maxPrice}
          onValueChange={(v) => set('maxPrice', v)}
          minimumTrackTintColor={colors.brand} maximumTrackTintColor={colors.borderStrong} thumbTintColor={colors.brand}
        />
      </View>

      <View style={group}>
        {title('Discount')}
        <View style={chips}>
          {DISCOUNT_STEPS.map((d) => <Chip key={d} soft active={f.minDiscount === d} onPress={() => set('minDiscount', d)}>{d ? `${d}% or more` : 'Any'}</Chip>)}
        </View>
      </View>

      <View style={{ paddingTop: space.s1 }}>
        <View style={{ minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s2 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONT_FAMILY['600'] }}>Organic only</Text>
            <Text variant="bodySm" color="inkMuted">Certified organic produce</Text>
          </View>
          <Switch checked={f.organic} onChange={(v) => set('organic', v)} label="Organic only" />
        </View>
        <View style={{ minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s2 }}>
          <Text style={{ fontFamily: FONT_FAMILY['600'], flex: 1 }}>In stock</Text>
          <Switch checked={f.inStock} onChange={(v) => set('inStock', v)} label="In stock only" />
        </View>
      </View>
    </Sheet>
  );
}
