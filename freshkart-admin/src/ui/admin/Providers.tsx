'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { ToastHost } from '@/ui/fk';

type ToastType = 'success' | 'error' | 'info';
type Item = { id: number; type: ToastType; message: string };
const ToastCtx = createContext<(type: ToastType, message: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } }));
  const [toasts, setToasts] = useState<Item[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback((type: ToastType, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, type, message }]);
    setTimeout(() => dismiss(id), 5000);
  }, [dismiss]);
  return (
    <QueryClientProvider client={client}>
      <ToastCtx.Provider value={show}>
        {children}
        <ToastHost toasts={toasts} onDismiss={dismiss} />
      </ToastCtx.Provider>
    </QueryClientProvider>
  );
}
