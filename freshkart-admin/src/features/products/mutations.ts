import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callFunction } from '@/lib/functions';

export interface NewProduct {
  name: string; category_id: string; unit: string; price_paise: number; mrp_paise: number; stock: number;
  art: string; tint: string; origin?: string; description?: string; organic: boolean; fresh: boolean; tags: string[]; is_active: boolean;
  variant_group?: string; pack_label?: string;
}
type ProductAction =
  | ({ action: 'create' } & NewProduct)
  | { action: 'set_active'; product_id: string; is_active: boolean }
  | { action: 'delete'; product_id: string };

/** Add, hide/restore and delete go through the admin-products Edge Function, which re-checks the admin role. */
export function useProductAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: ProductAction) => callFunction<{ product_id: string; name: string; is_active?: boolean; deleted?: boolean }>('admin-products', { ...v }),
    onSuccess: () => ['products', 'stock', 'dashboard'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
}
