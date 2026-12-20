import { useState } from 'react';
import { Linking } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { ORDERS } from '../data/orders';
import { buildInvoice, invoiceFileName } from '../models/invoice';
import type { Order } from '../models/types';
import { getProduct, useToast, useUserStore } from '../state';

/** Builds an order's invoice, writes it to the cache and opens the share sheet. `busy` is the id being prepared. Failures show a Toast with Try again. */
export function useInvoice() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const download = async (o: Order) => {
    if (busy) return;
    setBusy(o.id);
    try {
      if (supabase && o.uuid) {
        // The server builds the PDF and returns a 1-hour link; the phone's viewer opens it.
        const { url } = await api.orders.invoiceUrl(o.uuid);
        await Linking.openURL(url);
        toast.show({ type: 'success', ...ORDERS.invoiceOpened });
        return;
      }
      await api.orders.invoice(o.id);
      const name = invoiceFileName(o);
      const { addresses } = useUserStore.getState();
      const text = buildInvoice(o, Object.fromEntries(o.items.map((i) => [i.id, getProduct(i.id)])), addresses.find((a) => a.id === o.addressId));
      const file = new File(Paths.cache, name);
      file.create({ overwrite: true });
      file.write(text);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'text/plain', dialogTitle: ORDERS.shareTitle(o.id) });
        toast.show({ type: 'success', ...ORDERS.invoiceDone(name) });
      } else {
        toast.show({ type: 'info', ...ORDERS.invoiceSaved(name) });
      }
    } catch {
      toast.show({ type: 'error', message: ORDERS.invoiceFailed, action: ORDERS.retry, onAction: () => download(o) });
    } finally {
      setBusy(null);
    }
  };

  return { busy, download };
}
