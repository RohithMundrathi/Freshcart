import type { Category, RawProduct, Coupon, Address, Slot, PaymentMethod, Order, Notification, Faq, UserProfile, OnboardingSlide } from '../models/types';

// Sample data — kept apart from UI. Replace with API responses (see api/client.js). Prices are illustrative.

export const CATEGORIES: Category[] = [
  { id: 'vegetables', label: 'Vegetables', art: 'basket', tint: 'green' },
  { id: 'fruits', label: 'Fruits', art: 'apple', tint: 'red' },
  { id: 'leafy', label: 'Leafy Greens', art: 'spinach', tint: 'green' },
  { id: 'root', label: 'Root Veg', art: 'carrot', tint: 'orange' },
  { id: 'organic', label: 'Organic', art: 'organic', tint: 'green' },
  { id: 'essentials', label: 'Daily Essentials', art: 'essentials', tint: 'cream' },
];

export const PRODUCTS: RawProduct[] = [
  { id: 'tomato', name: 'Tomato', art: 'tomato', tint: 'red', category: ['vegetables'], price: 40, mrp: 52, unit: 'kg', rating: 4.6, reviews: 1284, stock: 42, fresh: true, popularity: 98, tags: ['bestseller', 'deal'], origin: 'Nashik, Maharashtra', description: 'Plump, vine-ripened desi tomatoes with a bright tang — ideal for curries, chutneys and salads.', quality: ['Hand-picked within 24 hrs', 'Sorted for firmness', 'No artificial ripening'] },
  { id: 'potato', name: 'Potato', art: 'potato', tint: 'orange', category: ['vegetables', 'root'], price: 30, mrp: 36, unit: 'kg', rating: 4.5, reviews: 2102, stock: 120, fresh: true, popularity: 96, tags: ['bestseller'], origin: 'Agra, Uttar Pradesh', description: 'Everyday potatoes with a firm, floury bite. Great for sabzi, fries and parathas.', quality: ['Cold-store free', 'Washed & graded', 'Low sprouting'] },
  { id: 'onion', name: 'Onion', art: 'onion', tint: 'red', category: ['vegetables', 'root'], price: 45, mrp: 50, unit: 'kg', rating: 4.4, reviews: 1890, stock: 86, fresh: true, popularity: 95, tags: ['bestseller'], origin: 'Lasalgaon, Maharashtra', description: 'Medium-sized red onions with crisp layers and a sharp, sweet finish.', quality: ['Sun-cured skins', 'Graded by size', 'Dry-stored'] },
  { id: 'carrot', name: 'Carrot', art: 'carrot', tint: 'orange', category: ['vegetables', 'root'], price: 60, mrp: 75, unit: 'kg', rating: 4.7, reviews: 642, stock: 6, organic: true, fresh: true, popularity: 82, tags: ['arrival', 'deal'], origin: 'Ooty, Tamil Nadu', description: 'Sweet, crunchy hill carrots grown without synthetic pesticides.', quality: ['Certified organic', 'Harvested this week', 'Washed in RO water'] },
  { id: 'cucumber', name: 'Cucumber', art: 'cucumber', tint: 'green', category: ['vegetables'], price: 35, mrp: 40, unit: 'kg', rating: 4.3, reviews: 418, stock: 54, fresh: true, popularity: 70, tags: ['arrival'], origin: 'Kolar, Karnataka', description: 'Cool, seedless-style cucumbers with thin skin — slice straight into raita.', quality: ['Firm & crisp', 'Never waxed', 'Picked at peak'] },
  { id: 'spinach', name: 'Spinach', art: 'spinach', tint: 'green', category: ['vegetables', 'leafy'], price: 20, mrp: 25, unit: 'bunch', rating: 4.5, reviews: 731, stock: 30, organic: true, fresh: true, popularity: 78, tags: ['arrival'], origin: 'Pune, Maharashtra', description: 'Tender palak leaves, bunched at dawn and kept chilled till your door.', quality: ['Certified organic', 'Triple washed', 'Cold-chain delivered'] },
  { id: 'chilli', name: 'Green Chilli', art: 'chilli', tint: 'green', category: ['vegetables'], price: 50, mrp: 60, unit: 'kg', rating: 4.2, reviews: 356, stock: 40, fresh: true, popularity: 74, tags: ['deal'], origin: 'Guntur, Andhra Pradesh', description: 'Glossy, medium-hot green chillies that bring clean heat to tadkas.', quality: ['Stem-on for freshness', 'Graded for heat', 'No blemishes'] },
  { id: 'cauliflower', name: 'Cauliflower', art: 'cauliflower', tint: 'cream', category: ['vegetables'], price: 40, mrp: 48, unit: 'piece', rating: 4.4, reviews: 512, stock: 18, fresh: true, popularity: 72, tags: ['bestseller'], origin: 'Shimla, Himachal Pradesh', description: 'Tight, creamy-white florets with fresh green jacket leaves. ~600–800 g each.', quality: ['Compact heads', 'Insect-checked', 'Trimmed leaves'] },
  { id: 'capsicum', name: 'Capsicum', art: 'capsicum', tint: 'green', category: ['vegetables'], price: 60, mrp: 70, unit: 'kg', rating: 4.5, reviews: 389, stock: 0, fresh: true, popularity: 66, tags: [], origin: 'Bengaluru Rural, Karnataka', description: 'Thick-walled green bell peppers — crunchy in stir-fries, mild in curries.', quality: ['Thick walls', 'Glossy skin', 'Polyhouse grown'] },
  { id: 'broccoli', name: 'Broccoli', art: 'broccoli', tint: 'green', category: ['vegetables', 'organic'], price: 120, mrp: 160, unit: 'piece', rating: 4.8, reviews: 268, stock: 9, organic: true, fresh: true, popularity: 80, tags: ['deal', 'arrival'], origin: 'Nilgiris, Tamil Nadu', description: 'Deep-green crowns with tight buds and tender stems. ~350 g each.', quality: ['Certified organic', 'Vacuum-cooled', 'Crown-trimmed'] },
  { id: 'apple', name: 'Shimla Apple', art: 'apple', tint: 'red', category: ['fruits'], price: 180, mrp: 220, unit: 'kg', rating: 4.6, reviews: 902, stock: 25, fresh: true, popularity: 88, tags: ['bestseller', 'deal'], origin: 'Shimla, Himachal Pradesh', description: 'Crisp, juicy apples with a sweet-tart bite, straight from orchard co-ops.', quality: ['Orchard-direct', 'No wax coating', 'Hand-sorted'] },
  { id: 'banana', name: 'Robusta Banana', art: 'banana', tint: 'orange', category: ['fruits'], price: 60, mrp: 66, unit: 'dozen', rating: 4.4, reviews: 1120, stock: 60, fresh: true, popularity: 90, tags: ['bestseller'], origin: 'Jalgaon, Maharashtra', description: 'Naturally ripened bananas — creamy, sweet and ready to eat in 1–2 days.', quality: ['Carbide-free ripening', 'Even yellow', 'Bunch-cut'] },
  { id: 'lemon', name: 'Lemon', art: 'lemon', tint: 'orange', category: ['fruits', 'essentials'], price: 30, mrp: 40, unit: '250g', rating: 4.3, reviews: 455, stock: 70, fresh: true, popularity: 76, tags: ['deal'], origin: 'Vijayawada, Andhra Pradesh', description: 'Thin-skinned, extra-juicy lemons. About 5–6 per pack.', quality: ['High juice content', 'Thin skin', 'Graded size'] },
  { id: 'beetroot', name: 'Beetroot', art: 'beetroot', tint: 'red', category: ['vegetables', 'root'], price: 35, mrp: 42, unit: '500g', rating: 4.4, reviews: 214, stock: 22, organic: true, popularity: 60, tags: ['arrival'], origin: 'Ooty, Tamil Nadu', description: 'Earthy, deep-ruby beets — roast, juice or grate into salads.', quality: ['Certified organic', 'Leaves trimmed', 'Firm roots'] },
  { id: 'coriander', name: 'Coriander', art: 'coriander', tint: 'green', category: ['leafy', 'essentials'], price: 15, mrp: 20, unit: 'bunch', rating: 4.5, reviews: 980, stock: 48, fresh: true, popularity: 84, tags: ['bestseller'], origin: 'Nashik, Maharashtra', description: 'Fragrant dhaniya with roots on, to stay fresh for longer.', quality: ['Roots-on', 'Washed', 'Chilled packing'] },
];

export const COUPONS: Coupon[] = [
  { code: 'FRESH30', title: '30% off up to ₹100', detail: 'On orders above ₹199', type: 'pct', value: 30, cap: 100, min: 199 },
  { code: 'WELCOME50', title: 'Flat ₹50 off', detail: 'First order above ₹149', type: 'flat', value: 50, min: 149 },
  { code: 'FREEDEL', title: 'Free delivery', detail: 'No minimum', type: 'delivery', value: 0, min: 0 },
];

export const DELIVERY = { fee: 25, freeAbove: 299, handling: 5, rainFee: 20 };

// Service conditions the app can be in. 'rain' slows deliveries and adds a partner rain fee;
// 'closed' stops same-day orders until the store reopens.
export const SERVICE = {
  hours: { opens: '6:00 AM', closes: '11:00 PM' },
  rain: { area: 'Banjara Hills', eta: '35–45 min', delay: '15–20 min', fee: 20 },
  closed: { reopens: '6:00 AM', firstSlot: 'Tomorrow, 7 – 9 AM', reopensInMin: 432 },
};

export const ADDRESSES: Address[] = [
  { id: 'home', tag: 'Home', name: 'Bhargav Reddy', line1: 'Flat 402, Lotus Residency', line2: 'Road No. 12, Banjara Hills', city: 'Hyderabad 500034', phone: '+91 98765 43210' },
  { id: 'work', tag: 'Work', name: 'Bhargav Reddy', line1: 'WaveMaker, 3rd Floor, Tower B', line2: 'Mindspace, HITEC City', city: 'Hyderabad 500081', phone: '+91 98765 43210' },
];

export const SLOTS: Slot[] = [
  { id: 's1', label: '7 – 9 AM', note: 'Early morning', cutoff: 7 },
  { id: 's2', label: '9 – 11 AM', note: 'Morning', cutoff: 9 },
  { id: 's3', label: '12 – 2 PM', note: 'Afternoon', cutoff: 12 },
  { id: 's4', label: '4 – 6 PM', note: 'Evening', cutoff: 16 },
  { id: 's5', label: '6 – 8 PM', note: 'Evening', cutoff: 18 },
  { id: 's6', label: '8 – 10 PM', note: 'Night', cutoff: 20 },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'upi', label: 'UPI', detail: 'Pay with any UPI app', mono: 'UPI', tone: 'brand' },
  { id: 'gpay', label: 'Google Pay', detail: 'bhargav@okaxis', mono: 'GP', tone: 'info' },
  { id: 'phonepe', label: 'PhonePe', detail: 'Linked · 98765 43210', mono: 'Pe', tone: 'neutral' },
  { id: 'card', label: 'Credit / debit card', detail: 'HDFC Visa •••• 4821', icon: 'card' },
  { id: 'cod', label: 'Cash on delivery', detail: 'Pay cash or UPI at your door', icon: 'cash' },
];

/** Live mode: nothing is saved on the account yet, so no linked handles or card numbers (the sample ones above are demo data). */
export const LIVE_PAYMENT_METHODS: PaymentMethod[] = [
  PAYMENT_METHODS[0],
  { id: 'card', label: 'Credit / debit card', detail: 'Visa, Mastercard, RuPay', icon: 'card' },
  PAYMENT_METHODS[4],
];

/** Labels for the instruments the Razorpay webhook can record on an order (the customer may switch method inside Razorpay). */
export const RAZORPAY_METHOD_LABELS: Record<string, string> = {
  netbanking: 'Netbanking', mobile_wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later',
};

export const ORDER_STEPS: string[] = ['Order placed', 'Confirmed', 'Packed', 'Out for delivery', 'Delivered'];

export const AGENT = { name: 'Ravi Kumar', rating: 4.9, vehicle: 'TS 09 EK 4821', phone: '+91 90000 12345', deliveries: 1840 };

export const SEED_ORDERS: Order[] = [
  { id: 'FK-20481', placedAt: 'Today, 9:42 AM', status: 3, items: [{ id: 'tomato', qty: 2 }, { id: 'spinach', qty: 2 }, { id: 'onion', qty: 1 }, { id: 'coriander', qty: 1 }], total: 211, slot: 'Today · 12 – 2 PM', payment: 'UPI', addressId: 'home' },
  { id: 'FK-20377', placedAt: '18 Nov, 6:10 PM', status: 4, items: [{ id: 'potato', qty: 2 }, { id: 'banana', qty: 1 }, { id: 'apple', qty: 1 }], total: 330, slot: '19 Nov · 7 – 9 AM', payment: 'Google Pay', addressId: 'home', deliveredAt: '19 Nov, 8:12 AM' },
  { id: 'FK-20219', placedAt: '12 Nov, 8:55 AM', status: 4, items: [{ id: 'broccoli', qty: 1 }, { id: 'carrot', qty: 1 }, { id: 'lemon', qty: 2 }], total: 245, slot: '12 Nov · 4 – 6 PM', payment: 'Card', addressId: 'work', deliveredAt: '12 Nov, 5:21 PM' },
  { id: 'FK-20102', placedAt: '05 Nov, 7:30 PM', status: -1, items: [{ id: 'capsicum', qty: 1 }, { id: 'cauliflower', qty: 1 }], total: 125, slot: '06 Nov · 9 – 11 AM', payment: 'Cash on delivery', addressId: 'home', cancelReason: 'Cancelled by you · Refund not applicable (COD)' },
];

export const NOTIFICATIONS: Notification[] = [
  { id: 'n1', kind: 'order', title: 'Out for delivery', body: 'Ravi is on the way with order FK-20481. Arriving by 1:30 PM.', time: '12 min ago', read: false },
  { id: 'n2', kind: 'offer', title: 'FRESH30 is live', body: 'Get 30% off up to ₹100 on fresh vegetables. Today only.', time: '1 hr ago', read: false },
  { id: 'n3', kind: 'arrival', title: 'New: Nilgiris organic broccoli', body: 'Certified organic crowns, vacuum-cooled for crunch.', time: '3 hrs ago', read: false },
  { id: 'n4', kind: 'delivery', title: 'Delivered', body: 'Order FK-20377 was delivered at 8:12 AM. Rate your items.', time: 'Yesterday', read: true },
  { id: 'n5', kind: 'offer', title: 'Weekend basket deal', body: 'Buy any 5 vegetables and get coriander free.', time: '2 days ago', read: true },
  { id: 'n6', kind: 'order', title: 'Refund processed', body: '₹48 refunded to your UPI for a missing lemon pack.', time: '4 days ago', read: true },
];

export const FAQS: Faq[] = [
  { id: 'f1', topic: 'delivery', q: 'When will my order arrive?', a: 'Orders arrive in the slot you chose at checkout. You can track live progress from Orders → Track.' },
  { id: 'f2', topic: 'refund', q: 'How do refunds work?', a: 'Refunds for missing or damaged items go back to your original payment method within 2–4 hours (UPI) or 3–5 days (cards).' },
  { id: 'f3', topic: 'order', q: 'Can I change items after ordering?', a: 'Yes — until the order is packed. Open the order and tap Modify items.' },
  { id: 'f4', topic: 'quality', q: 'What if produce isn’t fresh?', a: 'Report it within 24 hours with a photo and we’ll refund or replace it, no questions asked.' },
];

export const USER: UserProfile = { name: 'Bhargav Reddy', phone: '+91 98765 43210', email: 'bhargav@example.com', memberSince: '2024' };

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  { id: 'farm', art: 'farm', title: 'Fresh vegetables, straight from farms', body: 'We pick up every morning from partner farms near your city — no middlemen, no cold-store weeks.' },
  { id: 'quality', art: 'quality', title: 'Quality-tested at fair prices', body: 'Every crate is checked for freshness and graded by hand, so you pay market prices for better produce.' },
  { id: 'delivery', art: 'delivery', title: 'Fast delivery to your doorstep', body: 'Choose a slot that suits you. Track your order live, from our hub to your door.' },
];
