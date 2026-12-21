// Tax invoice PDF. Fresh fruit and vegetables are GST-exempt; delivery and handling fees are treated as 18% GST inclusive;
// the rain fee is passed through to the delivery partner without GST. Confirm these rules with your accountant.
import { PDFDocument, StandardFonts, rgb } from './deps.ts';

export interface InvoiceData {
  public_id: string;
  placed_at: string;
  customer: { name: string | null; phone: string | null };
  address: { line1?: string; line2?: string; city?: string; pincode?: string } | null;
  items: { name: string; unit: string; qty: number; price_paise: number }[];
  subtotal_paise: number;
  discount_paise: number;
  coupon_code: string | null;
  delivery_paise: number;
  handling_paise: number;
  rain_paise: number;
  total_paise: number;
  payment_method: string;
  payment_status: string;
  is_preorder: boolean;
}

const GST_PCT = 18;

/** Splits a GST-inclusive fee into taxable value, CGST and SGST (paise). */
export function splitGst(feeInclusive: number): { taxable: number; cgst: number; sgst: number } {
  const taxable = Math.round((feeInclusive * 100) / (100 + GST_PCT));
  const gst = feeInclusive - taxable;
  const cgst = Math.floor(gst / 2);
  return { taxable, cgst, sgst: gst - cgst };
}

/** Rs 1,240.50 with Indian digit grouping. (The standard PDF fonts have no rupee sign.) */
export function rs(paise: number): string {
  const [whole, frac] = (Math.abs(paise) / 100).toFixed(2).split('.');
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3);
  return `${paise < 0 ? '-' : ''}Rs ${rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3}.${frac}`;
}

const METHOD: Record<string, string> = {
  upi: 'UPI', gpay: 'Google Pay', phonepe: 'PhonePe', card: 'Card', cod: 'Cash on Delivery', wallet: 'FreshKart wallet',
  netbanking: 'Netbanking', mobile_wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later', // as recorded by razorpay-webhook
};
const env = (k: string) => Deno.env.get(k) ?? '';

export async function buildInvoicePdf(inv: InvoiceData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const green = rgb(0.086, 0.518, 0.357);
  const ink = rgb(0.1, 0.12, 0.11);
  const muted = rgb(0.42, 0.46, 0.44);
  const W = 595, H = 842, M = 40;

  let page = pdf.addPage([W, H]);
  let y = H;
  const text = (s: string, x: number, yy: number, size = 10, f = font, color = ink) => page.drawText(s, { x, y: yy, size, font: f, color });
  const right = (s: string, xr: number, yy: number, size = 10, f = font) => text(s, xr - f.widthOfTextAtSize(s, size), yy, size, f);
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M; };

  // Header band
  page.drawRectangle({ x: 0, y: H - 70, width: W, height: 70, color: green });
  text('FreshKart', M, H - 45, 26, bold, rgb(1, 1, 1));
  page.drawText('TAX INVOICE', { x: W - M - bold.widthOfTextAtSize('TAX INVOICE', 12), y: H - 40, size: 12, font: bold, color: rgb(1, 1, 1) });
  y = H - 100;

  const seller = env('INVOICE_LEGAL_NAME') || 'FreshKart';
  text(seller, M, y, 10, bold);
  if (env('INVOICE_ADDRESS')) text(env('INVOICE_ADDRESS'), M, y - 13, 9, font, muted);
  if (env('INVOICE_GSTIN')) text(`GSTIN: ${env('INVOICE_GSTIN')}`, M, y - 26, 9, font, muted);
  right(`Invoice no. ${inv.public_id}`, W - M, y, 10, bold);
  right(`Date: ${inv.placed_at.slice(0, 10)}`, W - M, y - 13, 9);
  right(inv.is_preorder ? 'Pre-order' : 'Order', W - M, y - 26, 9);
  y -= 56;

  text('Billed to', M, y, 9, bold, muted);
  text(inv.customer.name || 'FreshKart customer', M, y - 13);
  const a = inv.address;
  const addr = [a?.line1, a?.line2, [a?.city, a?.pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  if (addr) text(addr.slice(0, 95), M, y - 26, 9, font, muted);
  if (inv.customer.phone) text(inv.customer.phone, M, y - 39, 9, font, muted);
  y -= 66;

  // Items table
  const cols = { name: M, qty: 330, rate: 430, amt: W - M };
  page.drawRectangle({ x: M - 4, y: y - 6, width: W - 2 * M + 8, height: 20, color: rgb(0.94, 0.97, 0.95) });
  text('Item', cols.name, y, 9, bold);
  right('Qty', cols.qty + 30, y, 9, bold);
  right('Rate', cols.rate, y, 9, bold);
  right('Amount', cols.amt, y, 9, bold);
  y -= 22;
  for (const it of inv.items) {
    if (y < 150) newPage();
    text(`${it.name} (${it.unit})`.slice(0, 48), cols.name, y);
    right(String(it.qty), cols.qty + 30, y);
    right(rs(it.price_paise), cols.rate, y);
    right(rs(it.price_paise * it.qty), cols.amt, y);
    y -= 16;
  }
  page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.5, color: muted });
  y -= 10;

  // Totals
  if (y < 230) newPage();
  const row = (label: string, v: string, f = font) => { text(label, 330, y, 10, f); right(v, cols.amt, y, 10, f); y -= 15; };
  row('Items subtotal (GST exempt)', rs(inv.subtotal_paise));
  if (inv.discount_paise) row(`Coupon${inv.coupon_code ? ` ${inv.coupon_code}` : ''}`, `-${rs(inv.discount_paise)}`);
  row('Delivery fee (incl. GST)', rs(inv.delivery_paise));
  row('Platform fee (incl. GST)', rs(inv.handling_paise));
  if (inv.rain_paise) row('Rain fee (to delivery partner)', rs(inv.rain_paise));
  y -= 2;
  page.drawLine({ start: { x: 330, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 0.5, color: muted });
  row('Total', rs(inv.total_paise), bold);
  y -= 8;

  // GST summary
  const d = splitGst(inv.delivery_paise);
  const h = splitGst(inv.handling_paise);
  text('GST summary (fees)', M, y, 9, bold, muted);
  text(`Taxable value ${rs(d.taxable + h.taxable)}   CGST 9% ${rs(d.cgst + h.cgst)}   SGST 9% ${rs(d.sgst + h.sgst)}`, M, y - 13, 9);
  text('Fresh fruit and vegetables are exempt from GST.', M, y - 26, 9, font, muted);
  y -= 52;

  const method = METHOD[inv.payment_method] ?? inv.payment_method;
  text(`Payment: ${method} (${inv.payment_status.replace('_', ' ')})`, M, y, 10);
  text('Thank you for shopping with FreshKart. This is a computer-generated invoice.', M, 40, 8, font, muted);

  return pdf.save();
}
