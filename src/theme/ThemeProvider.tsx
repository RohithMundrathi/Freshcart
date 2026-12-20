import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useUIStore } from '../state/ui';
import { themes, type Theme, type ThemeMode, type ThemeName } from './theme';

type ThemeContextValue = Theme & { mode: ThemeMode; setMode: (mode: ThemeMode) => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Follows the system scheme unless the user picked light or dark in the UI store. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const mode = useUIStore((s) => s.themeMode);
  const setMode = useUIStore((s) => s.setThemeMode);

  const name: ThemeName = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const value = useMemo(() => ({ ...themes[name], mode, setMode }), [name, mode, setMode]);

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={value.isDark ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

/** Renders children under a fixed theme (used by the Design Check screen to show both at once). */
export function ThemeOverride({ name, children }: { name: ThemeName; children: React.ReactNode }) {
  const parent = useTheme();
  const value = useMemo(() => ({ ...themes[name], mode: name as ThemeMode, setMode: parent.setMode }), [name, parent.setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
