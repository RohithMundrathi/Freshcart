import { useState } from 'react';
import { ApiError, api } from '../api/client';
import { supabase } from '../api/supabase';
import { ADDRESS_FORM as F } from '../data/address';
import type { Address } from '../models/types';
import { useToast, useUserStore } from '../state';

/**
 * Delete a saved address after a ConfirmDialog: `ask(address)` opens it (render the dialog while `target` is set),
 * `confirm` deletes on the server and then from the store. `onDeleted` runs just before the store drops it, so a
 * screen showing that address can leave first.
 */
export function useAddressDelete(onDeleted?: () => void) {
  const toast = useToast();
  const [target, setTarget] = useState<Address | null>(null);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!target || busy) return;
    setBusy(true);
    try {
      if (supabase) await api.addresses.remove(target.id);
      onDeleted?.();
      useUserStore.getState().removeAddress(target.id);
      toast.show({ type: 'success', message: F.remove.done });
      setTarget(null);
    } catch (e) {
      setTarget(null);
      toast.show({ type: 'error', message: e instanceof ApiError && e.kind === 'network' && e.message ? e.message : F.remove.failed });
    } finally {
      setBusy(false);
    }
  };

  return { target, busy, ask: setTarget, cancel: () => { if (!busy) setTarget(null); }, confirm };
}
