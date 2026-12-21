import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callFunction } from '@/lib/functions';

export interface ProductPatch { product_id: string; price_paise?: number; mrp_paise?: number; stock?: number }

/** Price, MRP and units on hand go through the update-product Edge Function, which re-checks the admin role. */
export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: ProductPatch) => callFunction<ProductPatch & { name: string }>('update-product', { ...v }),
    onSuccess: () => ['stock', 'products', 'dashboard'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
}
