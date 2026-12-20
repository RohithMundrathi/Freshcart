import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export const useProducts = () =>
  useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const { data, error } = await createClient().from('products')
        .select('id, name, art, tint, unit, origin, price_paise, mrp_paise, stock, is_active, organic, fresh, product_categories(category_id, categories(label))')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
export type ProductRow = NonNullable<ReturnType<typeof useProducts>['data']>[number];

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data, error } = await createClient().from('categories').select('id, label').order('sort');
      if (error) throw error;
      return data;
    },
  });
