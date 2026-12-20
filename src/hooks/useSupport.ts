import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { SUPPORT } from '../data/support';
import type { Faq } from '../models/types';
import { useToast, useUser } from '../state';

export interface ChatMessage { id: number; from: 'me' | 'agent'; text: string; time: string }

/** FAQs (status loading/ready/empty/error) plus the chat: `send` adds your message, shows typing, then the reply. A failed reply raises a Toast with Try again. */
export function useSupport() {
  const toast = useToast();
  const user = useUser();
  const seq = useRef(1);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [faqStatus, setFaqStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [faqTry, setFaqTry] = useState(0);
  const [msgs, setMsgs] = useState<ChatMessage[]>(() => [
    { id: 0, from: 'agent', text: SUPPORT.greeting(user.profile.name.split(' ')[0]), time: SUPPORT.greetingTime },
  ]);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    let live = true;
    setFaqStatus('loading');
    api.support.faqs().then(
      (r) => { if (live) { setFaqs(r); setFaqStatus('ready'); } },
      () => {
        if (!live) return;
        setFaqStatus('error');
        toast.show({ type: 'error', message: SUPPORT.faqError, action: SUPPORT.retry, onAction: () => setFaqTry((n) => n + 1) });
      },
    );
    return () => { live = false; };
  }, [faqTry]); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = useCallback(async (body: string) => {
    setTyping(true);
    try {
      const reply = await api.support.reply(body);
      setMsgs((m) => [...m, { id: seq.current++, from: 'agent', text: reply, time: SUPPORT.now }]);
    } catch {
      toast.show({ type: 'error', message: SUPPORT.sendFailed, action: SUPPORT.retry, onAction: () => ask(body) });
    }
    setTyping(false);
  }, [toast]);

  const send = useCallback((text: string) => {
    const body = text.trim();
    if (!body || typing) return false;
    setMsgs((m) => [...m, { id: seq.current++, from: 'me', text: body, time: SUPPORT.now }]);
    ask(body);
    return true;
  }, [ask, typing]);

  return { faqs, faqStatus, msgs, typing, send };
}
