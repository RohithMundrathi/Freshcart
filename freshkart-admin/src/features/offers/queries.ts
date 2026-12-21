import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/browser';

export const useCoupons = () =>
  useQuery({
    queryKey: ['offers'],
    queryFn: async () => {
      const db = createClient();
      const [c, r] = await Promise.all([
        db.from('coupons').select('code, title, detail, type, value, cap_paise, min_paise, active, first_order_only, max_uses, per_user_limit, starts_at, expires_at').order('code'),
        db.from('coupon_redemptions').select('coupon_code, released_at').limit(5000),
      ]);
      if (c.error) throw c.error;
      if (r.error) throw r.error;
      const used = new Map<string, number>();
      r.data.forEach((x) => { if (!x.released_at) used.set(x.coupon_code, (used.get(x.coupon_code) ?? 0) + 1); }); // released = order cancelled
      return { coupons: c.data.map((x) => ({ ...x, used: used.get(x.code) ?? 0 })), redemptions: [...used.values()].reduce((a, b) => a + b, 0) };
    },
  });
export type CouponRow = NonNullable<ReturnType<typeof useCoupons>['data']>['coupons'][number];

export type CouponStatus = 'Active' | 'Paused' | 'Scheduled' | 'Expired';
/** Same order checkout uses (pricing.ts checkCoupon): paused, then not started, then expired. */
export const couponStatus = (c: Pick<CouponRow, 'active' | 'starts_at' | 'expires_at'>, now = new Date()): CouponStatus =>
  !c.active ? 'Paused' : c.starts_at && new Date(c.starts_at) > now ? 'Scheduled' : c.expires_at && new Date(c.expires_at) <= now ? 'Expired' : 'Active';

/** Wallet credit each new customer gets once at signup, in paise (0 = off). */
export const useSignupCredit = () =>
  useQuery({
    queryKey: ['signup-credit'],
    queryFn: async () => {
      // shortcut: app_settings.signup_credit_paise is newer than src/types/database.types.ts; drop the cast after `npm run gen:types`.
      const db = createClient() as unknown as SupabaseClient;
      const { data, error } = await db.from('app_settings').select('signup_credit_paise').single();
      if (error) throw error;
      return (data as { signup_credit_paise: number }).signup_credit_paise;
    },
  });
