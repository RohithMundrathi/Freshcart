import React, { useCallback, useState } from 'react';
import { RefreshControl } from 'react-native';
import { useTheme } from '../theme';

/** A themed RefreshControl for a ScrollView / FlatList. `load` is awaited; the spinner stays until it settles, success or not. */
export function usePullRefresh(load: () => Promise<unknown> | void, offset = 0) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await load(); } finally { setRefreshing(false); }
  }, [load]);
  return (
    <RefreshControl
      refreshing={refreshing} onRefresh={onRefresh}
      tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor={colors.surface} progressViewOffset={offset}
    />
  );
}
