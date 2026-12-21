'use client';
import { useToast as useAstryxToast } from '@astryxdesign/core/Toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useState, type ReactNode } from 'react';

type ToastType = 'success' | 'error' | 'info';

/** `toast('success' | 'info' | 'error', message)`. Astryx toasts: errors stay until dismissed, the rest hide after 5 s. */
export function useToast() {
  const show = useAstryxToast();
  return useCallback((type: ToastType, message: string) => { show({ body: message, type: type === 'error' ? 'error' : 'info' }); }, [show]);
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
