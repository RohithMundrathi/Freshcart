import { useQuery } from '@tanstack/react-query';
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
