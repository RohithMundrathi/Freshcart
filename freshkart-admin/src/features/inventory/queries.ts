import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export const useStock = () =>
  useQuery({
    queryKey: ['stock'],
    queryFn: async () => {
      const { data, error } = await createClient().from('products').select('id, name, art, tint, unit, price_paise, mrp_paise, stock, is_active').order('name');
      if (error) throw error;
      return data;
    },
  });
export type StockRow = NonNullable<ReturnType<typeof useStock>['data']>[number];
