import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBar } from '../components/AppBar';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { FilterSheet } from '../components/FilterSheet';
import { IconButton } from '../components/IconButton';
import { Reveal } from '../components/Reveal';
import { SearchBar } from '../components/SearchBar';
import { Skeleton } from '../components/Skeleton';
import { SortDropdown } from '../components/SortDropdown';
import { Text } from '../components/Text';
import { LISTING, itemCount } from '../data/listing';
import { useCategories } from '../hooks/useCategories';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useListing } from '../hooks/useListing';
import { DEFAULT_FILTERS, PRICE_MAX, countFilters, toQuery, type Filters } from '../models/filters';
import { queryProducts } from '../models/product';
import type { Product } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { allProducts, useCartTotals } from '../state';
import { useTheme } from '../theme';
import { CartFloat } from './parts/CartFloat';
import { ProductTile } from './parts/ProductTile';

/** Room under the last row so the floating cart never covers it: two `s6` steps. */
const FLOAT_CLEARANCE = 96;
/** Wait after the last keystroke before searching. */
const SEARCH_DEBOUNCE_MS = 250;

type Row = Product | { id: string; skeleton: true };

/** Product listing (Categories tab): search, category chips, sort, filter sheet, removable filter chips and a two-column grid. */
export default function CategoriesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; category?: string; sort?: string; openFilters?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, space } = useTheme();
  const categories = useCategories();
  const cartCount = useCartTotals().count;

  const [q, setQ] = useState('');
  const [searched, setSearched] = useState('');
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [sheet, setSheet] = useState(false);
  const { items, failed, reload, refresh } = useListing(searched, filters);
  const refreshControl = usePullRefresh(refresh);

  // Home and other screens open this tab with a search, category, sort or the filter sheet; apply once, then clear the params.
  useEffect(() => {
    const { q: pq, category, sort, openFilters } = params;
    if (pq === undefined && !category && !sort && !openFilters) return;
    setQ(pq ?? ''); setSearched(pq ?? '');
    setFilters({ ...DEFAULT_FILTERS, category: category || 'all', sort: sort || 'popular' });
    if (openFilters) setSheet(true);
    router.setParams({ q: undefined, category: undefined, sort: undefined, openFilters: undefined });
  }, [params.q, params.category, params.sort, params.openFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => setSearched(q), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q]);

  const patch = (p: Partial<Filters>) => setFilters((f) => ({ ...f, ...p }));
  const cat = categories.find((c) => c.id === filters.category);
  const badge = countFilters(filters) - Number(filters.category !== 'all');
  const applied = [
    filters.organic && { key: 'organic', label: 'Organic', clear: () => patch({ organic: false }) },
    filters.inStock && { key: 'stock', label: 'In stock', clear: () => patch({ inStock: false }) },
    filters.minDiscount > 0 && { key: 'discount', label: `${filters.minDiscount}%+ off`, clear: () => patch({ minDiscount: 0 }) },
    filters.maxPrice < PRICE_MAX && { key: 'price', label: `Under ₹${filters.maxPrice}`, clear: () => patch({ maxPrice: PRICE_MAX }) },
  ].filter((x): x is { key: string; label: string; clear: () => void } => !!x);

  const gutter = space.s2;
  const cardWidth = Math.floor((width - insets.left - insets.right - gutter * 2 - space.s1_5) / 2);
  const data = useMemo<Row[]>(
    () => items ?? Array.from({ length: LISTING.skeletons }, (_, i) => ({ id: `sk${i}`, skeleton: true as const })),
    [items],
  );
  const chipRail = { paddingHorizontal: gutter, gap: space.s1, alignItems: 'center' } as const;

  const clearAll = () => { setQ(''); setSearched(''); setFilters({ ...DEFAULT_FILTERS }); };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Sticky top: app bar, search, category chips */}
      <View style={{ backgroundColor: colors.bg, paddingBottom: space.s1, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <AppBar
          title={cat ? cat.label : LISTING.title}
          onBack={router.canGoBack() ? () => router.back() : undefined}
          actions={<IconButton icon="heart" label="Wishlist" onPress={() => router.push(ROUTES.wishlist)} />}
        />
        <View style={{ paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right }}>
          <SearchBar value={q} onChange={setQ} onFilter={() => setSheet(true)} filterCount={badge} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...chipRail, paddingTop: space.s1_5 }}>
          <Chip icon="category" active={filters.category === 'all'} onPress={() => patch({ category: 'all' })}>All</Chip>
          {categories.map((c) => <Chip key={c.id} art={c} active={filters.category === c.id} onPress={() => patch({ category: c.id })}>{c.label}</Chip>)}
        </ScrollView>
      </View>

      <FlatList
        refreshControl={refreshControl}
        data={data}
        keyExtractor={(r) => r.id}
        numColumns={2}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={{ gap: space.s1_5, paddingLeft: gutter + insets.left }}
        ItemSeparatorComponent={() => <View style={{ height: space.s1_5 }} />}
        contentContainerStyle={{ paddingBottom: cartCount ? FLOAT_CLEARANCE : space.s3 }}
        ListHeaderComponent={(
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.s1_5, paddingLeft: gutter + insets.left, paddingRight: gutter + insets.right }}>
              <Text variant="bodySm" color="inkMuted" accessibilityLiveRegion="polite">{items ? itemCount(items.length) : LISTING.loadingCount}</Text>
              <SortDropdown value={filters.sort} onChange={(sort) => patch({ sort })} />
            </View>
            {applied.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...chipRail, paddingBottom: space.s1_5 }}>
                {applied.map((a) => <Chip key={a.key} soft active icon="x" onPress={a.clear}>{a.label}</Chip>)}
              </ScrollView>
            ) : null}
          </View>
        )}
        renderItem={({ item }) => (
          'skeleton' in item
            ? <Skeleton variant="card" style={{ width: cardWidth }} />
            : <Reveal duration={220} offset={0}><ProductTile product={item} width={cardWidth} /></Reveal>
        )}
        ListEmptyComponent={items && items.length === 0 ? (
          failed ? (
            <EmptyState art="basket" icon="alert" title={LISTING.error.title} message={LISTING.error.message} action={LISTING.error.action} onAction={reload} />
          ) : (
            <EmptyState
              art="basket" icon="search" title={LISTING.empty.title}
              message={searched ? LISTING.empty.withQuery(searched) : LISTING.empty.withoutQuery}
              action={LISTING.empty.action} onAction={clearAll}
            />
          )
        ) : undefined}
      />

      <CartFloat />
      <FilterSheet
        open={sheet} onClose={() => setSheet(false)} value={filters} onApply={setFilters} categories={categories}
        resultCount={(f) => queryProducts(allProducts(), toQuery(f, searched)).length}
      />
    </View>
  );
}
