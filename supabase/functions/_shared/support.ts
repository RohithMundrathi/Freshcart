// Support auto-replies. The provider sits behind an interface so an LLM can replace the keyword rules later.

export interface ReplyContext {
  message: string;
  /** The order the chat is about (linked, or the person's latest active one). */
  order: { public_id: string; status: string } | null;
}

export interface ReplyProvider {
  reply(ctx: ReplyContext): Promise<string>;
}

const STATUS_TEXT: Record<string, string> = {
  placed: 'placed',
  confirmed: 'confirmed',
  packed: 'packed and waiting for a delivery partner',
  out_for_delivery: 'out for delivery',
  delivered: 'delivered',
  cancelled: 'cancelled',
};

/** The rules from api/client.js (refund, delivery, quality, cancel), with the order woven in when there is one. */
export class KeywordReplyProvider implements ReplyProvider {
  reply({ message, order }: ReplyContext): Promise<string> {
    const t = message.toLowerCase();
    const id = order?.public_id;
    const state = order ? (STATUS_TEXT[order.status] ?? order.status) : '';
    if (/refund|money|charged/.test(t)) {
      return Promise.resolve(`I can help with that. Refunds for missing or damaged items go back to your original payment method — UPI within 2–4 hours. ${id ? `Which item on ${id} was affected?` : 'Which order is this about?'}`);
    }
    if (/late|where|track|deliver/.test(t)) {
      return Promise.resolve(id ? `Your order ${id} is ${state}. You can follow it live from the order screen.` : 'Share your order number and I’ll check where it is.');
    }
    if (/fresh|bad|rotten|quality|damaged/.test(t)) {
      return Promise.resolve('Sorry about that! Send a photo of the item and I’ll arrange a replacement or refund right away.');
    }
    if (/cancel/.test(t)) {
      if (!order) return Promise.resolve('Orders can be cancelled until they’re packed. Which order would you like to cancel?');
      return Promise.resolve(['placed', 'confirmed'].includes(order.status)
        ? `You can cancel ${id} from the order screen until it’s packed.`
        : `Orders can be cancelled until they’re packed. ${id} is already ${state}, but I can help with a return at the door.`);
    }
    return Promise.resolve('Thanks for reaching out! A FreshKart specialist will join shortly. Meanwhile, you can pick a topic below.');
  }
}

export const defaultReplyProvider: ReplyProvider = new KeywordReplyProvider();
