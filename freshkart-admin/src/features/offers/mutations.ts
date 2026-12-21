import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callFunction } from '@/lib/functions';

/** The signup credit goes through the update-signup-credit Edge Function, which re-checks the admin role and the ₹0 to ₹1,000 range. */
export function useSetSignupCredit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (paise: number) => callFunction<{ signup_credit_paise: number }>('update-signup-credit', { signup_credit_paise: paise }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['signup-credit'] }),
  });
}

export interface CouponFields {
  code: string; title: string; detail: string; type: 'pct' | 'flat' | 'delivery'; value: number; cap_paise: number | null; min_paise: number;
  max_uses: number | null; per_user_limit: number | null; first_order_only: boolean; starts_at: string | null; expires_at: string | null; active: boolean;
}
type CouponAction = ({ action: 'upsert'; is_new: boolean } & CouponFields) | { action: 'set_active'; code: string; active: boolean };

/** Create, edit and pause/resume go through the admin-coupons Edge Function, which re-checks the admin role and every rule. */
export function useCouponAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: CouponAction) => callFunction<{ code: string; active: boolean }>('admin-coupons', { ...v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['offers'] }),
  });
}
