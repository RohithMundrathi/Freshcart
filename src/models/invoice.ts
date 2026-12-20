// Plain-text invoice for an order — pure function, no UI.
import { formatINR } from './product';
import type { Address, Order, Product } from './types';

const rule = '-'.repeat(40);

/** Itemised invoice text. Lines whose product no longer exists are skipped. */
export function buildInvoice(order: Order, products: Record<string, Product | undefined>, address?: Address): string {
  const lines = order.items.flatMap((i) => {
    const p = products[i.id];
    return p ? [`${p.name.padEnd(18)} ${String(i.qty).padStart(2)} x ${formatINR(p.price).padStart(6)}  ${formatINR(p.price * i.qty).padStart(7)}`] : [];
  });
  return [
    'FreshKart', `Invoice for order ${order.id}`, rule,
    `Placed:   ${order.placedAt}`, `Delivery: ${order.slot}`, `Payment:  ${order.payment}`,
    ...(address ? [`Address:  ${address.tag}, ${address.line1}, ${address.line2}, ${address.city}`] : []),
    rule, ...lines, rule, `Total paid: ${formatINR(order.total)}`, '', 'Thank you for shopping with FreshKart.', '',
  ].join('\n');
}

export const invoiceFileName = (order: Pick<Order, 'id'>): string => `Invoice_${order.id}.txt`;
