import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { SUPPORT } from '../data/support';
import type { Faq, SupportMessage, SupportStatus } from '../models/types';
import { useToast } from '../state';

/** "1:02 PM" for a message time; empty `at` (the unsaved greeting) reads "Now". */
export const msgTime = (at: string) =>
  at ? new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase() : SUPPORT.now;

/** Adds messages not seen yet (a reply can arrive by Realtime and in the send response), oldest first. */
const merge = (list: SupportMessage[], add: SupportMessage[]) => {
  const seen = new Set(list.map((m) => m.id));
  const fresh = add.filter((m) => !seen.has(m.id));
  return fresh.length ? [...list, ...fresh].sort((a, b) => a.at.localeCompare(b.at)) : list;
};

/**
 * FAQs plus the saved support chat: history (`loadOlder` pages back), staff replies live through Realtime, and `send`,
 * which resolves true once the server saved the message (and the bot answered). Failures raise a Toast.
 */
export function useSupport() {
  const toast = useToast();
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [faqStatus, setFaqStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [faqTry, setFaqTry] = useState(0);
  const [msgs, setMsgs] = useState<SupportMessage[]>([]);
  const [chatStatus, setChatStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [chatTry, setChatTry] = useState(0);
  const [status, setStatus] = useState<SupportStatus | null>(null);
  const [more, setMore] = useState(false);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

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

  useEffect(() => {
    let live = true;
    setChatStatus('loading');
    api.support.history().then(
      (r) => { if (live) { setMsgs((m) => merge(m, r.messages)); setStatus(r.status); setMore(r.more); setChatStatus('ready'); } },
      () => {
        if (!live) return;
        setChatStatus('error');
        toast.show({ type: 'error', message: SUPPORT.chatError, action: SUPPORT.retry, onAction: () => setChatTry((n) => n + 1) });
      },
    );
    const stop = api.support.watch((m) => {
      setMsgs((list) => merge(list, [m]));
      if (m.from === 'agent') setStatus('open');
    });
    return () => { live = false; stop(); };
  }, [chatTry]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadOlder = useCallback(async () => {
    if (!msgs.length) return;
    try {
      const r = await api.support.history(msgs[0].at);
      setMsgs((m) => merge(m, r.messages));
      setMore(r.more);
    } catch {
      toast.show({ type: 'error', message: SUPPORT.chatError });
    }
  }, [msgs, toast]);

  const send = useCallback(async (text: string, orderId?: string): Promise<boolean> => {
    const body = text.trim();
    if (!body || busy.current) return false;
    busy.current = true;
    setSending(true);
    try {
      const r = await api.support.send(body, orderId);
      setMsgs((m) => merge(m, r.messages));
      setStatus(r.status);
      return true;
    } catch (e) {
      toast.show({ type: 'error', message: SUPPORT.sendFailed, detail: (e as Error).message });
      return false;
    } finally {
      busy.current = false;
      setSending(false);
    }
  }, [toast]);

  return { faqs, faqStatus, msgs, chatStatus, status, more, loadOlder, sending, send };
}
