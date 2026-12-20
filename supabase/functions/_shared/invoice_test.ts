import { assert, assertEquals } from 'jsr:@std/assert@1';
import { buildInvoicePdf, rs, splitGst, type InvoiceData } from './invoice.ts';

Deno.test('GST split of an inclusive fee', () => {
  assertEquals(splitGst(11800), { taxable: 10000, cgst: 900, sgst: 900 });
  const odd = splitGst(2500);
  assertEquals(odd.taxable + odd.cgst + odd.sgst, 2500);
});

Deno.test('rs formats paise with Indian grouping', () => {
  assertEquals(rs(124050), 'Rs 1,240.50');
  assertEquals(rs(5), 'Rs 0.05');
  assertEquals(rs(-1000), '-Rs 10.00');
});

Deno.test('invoice is a PDF', async () => {
  const inv: InvoiceData = {
    public_id: 'FK-20482', placed_at: '2026-12-14T05:30:00Z', customer: { name: 'Asha Rao', phone: '+919999900001' },
    address: { line1: 'Flat 402', line2: 'Banjara Hills', city: 'Hyderabad', pincode: '500034' },
    items: Array.from({ length: 40 }, (_, i) => ({ name: `Item ${i}`, unit: 'kg', qty: 2, price_paise: 4000 })),
    subtotal_paise: 320000, discount_paise: 10000, coupon_code: 'FRESH30', delivery_paise: 0, handling_paise: 500, rain_paise: 2000,
    total_paise: 312500, payment_method: 'upi', payment_status: 'paid', is_preorder: false,
  };
  const bytes = await buildInvoicePdf(inv);
  assertEquals(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
  assert(bytes.length > 1000);
});
