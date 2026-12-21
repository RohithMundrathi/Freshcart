'use client';
import { Theme } from '@astryxdesign/core/theme';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { defaultThemeSlug, themes } from '@/astryx-themes';

type Mode = 'light' | 'dark';
const Ctx = createContext<{ theme: Mode; toggle: () => void }>({ theme: 'light', toggle: () => {} });
export const useTheme = () => useContext(Ctx);

/** The FreshKart Astryx theme, in the mode kept in the `fk-theme` cookie (read on the server so the first paint is right). */
export function ThemeRoot({ initial, children }: { initial: Mode; children: ReactNode }) {
  const [theme, setTheme] = useState<Mode>(initial);
  const toggle = useCallback(() => {
    const next = theme === 'light' ? 'dark' : 'light';
    document.cookie = `fk-theme=${next}; path=/; max-age=31536000; samesite=lax`;
    setTheme(next);
  }, [theme]);
  return (
    <Ctx.Provider value={{ theme, toggle }}>
      <Theme theme={themes[defaultThemeSlug]} mode={theme}>{children}</Theme>
    </Ctx.Provider>
  );
}
