import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';

/**
 * The deliveries a rider is out with right now: orders assigned to them that are out for delivery. Riders cannot read
 * `orders` through RLS (it is the customer's data), so this is the one door: it returns only what a rider needs to
 * deliver (where, who to call, what to collect) and nothing for orders that are not theirs.
 */
export const handler = handle({
  schema: z.object({}),
  roles: ['rider'],
  run: async ({ admin, user }) => {
    const { data: rider } = await admin.from('riders').select('id').eq('user_id', user.id).maybeSingle();
    if (!rider) return { deliveries: [] };
    const { data, error } = await admin.from('orders')
      .select('id, public_id, address, total_paise, payment_method, payment_status, placed_at')
      .eq('rider_id', rider.id).eq('status', 'out_for_delivery').order('placed_at');
    if (error) throw new Error(error.message);
    return { deliveries: data ?? [] };
  },
});
