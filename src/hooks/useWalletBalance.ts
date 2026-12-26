import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '../api/client';

/** The wallet balance in paise, refreshed each time the screen comes into focus (an order may have spent some). Null until the first load; a failed load keeps the last value. */
export function useWalletBalance(): number | null {
  const [paise, setPaise] = useState<number | null>(null);
  useFocusEffect(useCallback(() => { api.wallet.balance().then(setPaise).catch(() => undefined); }, []));
  return paise;
}
