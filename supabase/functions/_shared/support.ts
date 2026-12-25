// Support smart replies: keyword intents answered only from the facts the handler loaded. Never invents data.

export type Intent = 'human' | 'issue' | 'refund' | 'cancel' | 'wallet' | 'coupon' | 'where' | 'urgent' | 'greeting' | 'thanks' | 'unknown';

/** First match wins, so "talk to a person about a refund" hands off and "damaged, I want my money" goes to a person. */
const RULES: [Intent, RegExp][] = [
  ['human', /\b(person|human|agent|someone|executive|call me|talk to|speak to)\b/],
  // Anything wrong with what arrived: a person reviews it (with photos), the bot never decides.
  ['issue', /\b(missing|not received|didn'?t (get|receive)|short|less quantity|damaged|damage|broken|crushed|squashed|torn|leak|rotten|spoil|stale|foul|smell|stink|faded|fade|discolou?r|wilted|mou?ld|fungus|expired|insect|worm|quality|not fresh|wrong item|bad (item|product|quality|tomato|onion|potato|fruit|vegetable))/],
  ['refund', /\b(refund|money|charged|deducted|payment)/],
  ['cancel', /\bcancel/],
  ['wallet', /\b(wallet|balance|credit)/],
  ['coupon', /\b(coupon|promo|offer|discount|code)/],
  ['where', /\b(where|track|late|delay|deliver|arriv|status|eta|when|how long|reach|come)/],
  // Checked after the questions above: "when will it come, reply fast" is a delivery question.
  ['urgent', /\b(fast|faster|quick|quickly|urgent|urgently|asap|hurry|immediately|no reply|no response|still waiting|waiting for (a )?reply|respond)\b/],
];
// Only a message that is nothing but a greeting or a thank-you: "hi, my order is late" is still a delivery question.
const GREETING = /^(hi+|hello+|hey+|hiya|namaste|good (morning|afternoon|evening))\b[\s!.,?]*$/;
const THANKS = /^(thanks|thank you|thank u|thx|ty|ok|okay|great|cool|got it)\b[\s!.,]*$/;
export const classify = (text: string): Intent => {
  const t = text.toLowerCase().replace(/[’‘]/g, "'").trim(); // phone keyboards type ’ in didn’t
  if (GREETING.test(t)) return 'greeting';
  if (THANKS.test(t)) return 'thanks';
  return RULES.find(([, re]) => re.test(t))?.[0] ?? 'unknown';
};

/** An order id typed in the message ("FK-20521"). */
export const orderRef = (text: string) => text.match(/\bFK-?\s?(\d{3,})\b/i)?.[1];

export interface OrderFacts {
  id: string;
  public_id: string;
  status: string;
  payment_status: string;
  payment_method: string;
  total_paise: number;
  wallet_paise: number | null;
  slot_label: string;
  promised_by: string | null;
  placed_at: string;
  rider?: string | null;
}
export interface Facts {
  /** The order the customer pointed at (picker, "FK-…" in the text, or the thread's order). */
  ref: OrderFacts | null;
  /** Their latest order still in progress. */
  active: OrderFacts | null;
  /** Their latest order of any status. */
  last: OrderFacts | null;
  walletPaise: number;
  coupons: { code: string; title: string }[];
}
export type Action = { kind: 'track' | 'cancel'; order: string } | { kind: 'human' };
export interface Reply { body: string; actions: Action[]; handoff: boolean }

export const ACTIVE = ['placed', 'confirmed', 'packed', 'out_for_delivery'];
const CANCELLABLE = ['placed', 'confirmed'];
const STATUS: Record<string, string> = {
  placed: 'placed', confirmed: 'confirmed', packed: 'packed', out_for_delivery: 'out for delivery', delivered: 'delivered', cancelled: 'cancelled',
};
const METHOD: Record<string, string> = { upi: 'UPI', card: 'card', netbanking: 'bank account', wallet: 'FreshKart wallet' };
const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
const human: Action = { kind: 'human' };
const track = (o: OrderFacts): Action => ({ kind: 'track', order: o.public_id });

export const HANDOFF = 'A FreshKart team member will reply here. We’ll notify you.';
export const BUSY = 'Our support team is receiving a lot of messages right now. You’re in the queue, and a team member will reply here as soon as they can. Thanks for your patience.';
export const CAN_HELP = 'I can tell you where your order is, check a refund, help you cancel, or show your wallet balance and coupons.';

export function reply(intent: Intent, f: Facts): Reply {
  const ok = (body: string, actions: Action[] = []): Reply => ({ body, actions, handoff: false });
  switch (intent) {
    case 'human':
      return { body: HANDOFF, actions: [], handoff: true };
    case 'issue': {
      const which = f.ref ? ` for ${f.ref.public_id}` : '';
      return {
        body: `Sorry about that. Please send photos of the affected items${which} and tell us which items and how many. Our support team will review them and reply here.`,
        actions: [], handoff: true,
      };
    }
    case 'where': {
      const o = f.ref && ACTIVE.includes(f.ref.status) ? f.ref : f.active;
      if (!o) {
        if (!f.last) return ok('You don’t have any orders yet.');
        return ok(`You have no order on the way right now. Your last order, ${f.last.public_id} from ${day(f.last.placed_at)}, was ${STATUS[f.last.status] ?? f.last.status}.`, [track(f.last)]);
      }
      const eta = o.promised_by ? ` It should arrive by ${time(o.promised_by)}.` : ` It’s due in the ${o.slot_label} slot.`;
      const who = o.status === 'out_for_delivery' && o.rider ? ` ${o.rider.split(' ')[0]} is bringing it.` : '';
      return ok(`Your order ${o.public_id} is ${STATUS[o.status] ?? o.status}.${who}${eta}`, [track(o)]);
    }
    case 'refund': {
      const o = f.ref ?? f.last;
      if (!o) return ok('You don’t have any orders yet, so there’s nothing to refund.');
      const amount = inr(Math.max(0, o.total_paise - (o.wallet_paise ?? 0)));
      const to = METHOD[o.payment_method] ?? o.payment_method;
      if (o.payment_status === 'refund_pending') return ok(`The refund of ${amount} for ${o.public_id} is in progress, back to your ${to}.`, [track(o)]);
      if (o.payment_status === 'refunded') return ok(`${amount} for ${o.public_id} has been refunded to your ${to}.`, [track(o)]);
      // A cancelled cash order keeps payment_status 'cod_due' (the cash was simply never collected).
      if (o.status === 'cancelled' && o.payment_status === 'cod_due') {
        const back = o.wallet_paise ? ` The ${inr(o.wallet_paise)} from your wallet went back to it.` : '';
        return ok(`${o.public_id} was cancelled before delivery, so no payment was taken and there’s nothing to refund.${back}`, [track(o)]);
      }
      return ok(`I don’t see a refund on ${o.public_id}. If something was missing or damaged, tell me which item and I’ll pass it to our team.`, [track(o), human]);
    }
    case 'cancel': {
      const o = f.ref && ACTIVE.includes(f.ref.status) ? f.ref : f.active;
      if (!o) return ok('You have no order in progress to cancel.');
      if (CANCELLABLE.includes(o.status)) return ok(`${o.public_id} can still be cancelled. Open the order to cancel it.`, [{ kind: 'cancel', order: o.public_id }]);
      return ok(`${o.public_id} is already ${STATUS[o.status] ?? o.status}, so it can’t be cancelled now.`, [track(o), human]);
    }
    case 'wallet':
      return ok(`Your FreshKart wallet balance is ${inr(f.walletPaise)}.`);
    case 'coupon':
      if (!f.coupons.length) return ok('There are no coupons running right now.');
      return ok(`Coupons you can use now: ${f.coupons.map((c) => `${c.code} (${c.title})`).join(', ')}. Apply one in your cart.`);
    case 'urgent':
      return ok(BUSY);
    case 'greeting':
      return ok(`Hi! ${CAN_HELP} What do you need?`);
    case 'thanks':
      return ok('You’re welcome! Anything else I can help with?');
    default:
      // Not understood is not a reason to queue for staff (that also silences the bot): ask, and offer a person.
      return ok(`Sorry, I didn’t quite get that. ${CAN_HELP} Or tap below to talk to a person.`, [human]);
  }
}
