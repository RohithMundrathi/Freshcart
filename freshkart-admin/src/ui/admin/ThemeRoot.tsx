'use client';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type Theme = 'light' | 'dark';
const Ctx = createContext<{ theme: Theme; toggle: () => void }>({ theme: 'light', toggle: () => {} });
export const useTheme = () => useContext(Ctx);

/** The one fk-root wrapper. h-dvh + overflow-hidden because fk overlays (dialog, toasts) are absolutely positioned inside it. */
export function ThemeRoot({ initial, children }: { initial: Theme; children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initial);
  const toggle = useCallback(() => {
    const next = theme === 'light' ? 'dark' : 'light';
    document.cookie = `fk-theme=${next}; path=/; max-age=31536000; samesite=lax`;
    setTheme(next);
  }, [theme]);
  return (
    <Ctx.Provider value={{ theme, toggle }}>
      <div className="fk-root relative h-dvh overflow-hidden bg-bg text-ink" data-theme={theme}>{children}</div>
    </Ctx.Provider>
  );
}
