import { usePushRegistration } from '../src/hooks/usePushRegistration';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthSync } from '../src/hooks/useAuthSync';
import { useNotificationsSync } from '../src/hooks/useNotificationsSync';
import { useOrdersSync } from '../src/hooks/useOrdersSync';
import { useServiceStatus } from '../src/hooks/useServiceStatus';
import { registerDevMenu } from '../src/dev/devMenu';
import { useCartStore, useHydrated, useUserStore, useWishlistStore } from '../src/state';
import { ToastHost } from '../src/components/ToastHost';
import { FIGTREE_FONTS, ThemeProvider, useTheme } from '../src/theme';
// Registers the background location task at app start; the OS can wake the app for it with no screen open.
import '../src/services/riderTracking';

SplashScreen.preventAutoHideAsync();

function ThemedStack() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }}>
      <Stack.Screen name="index" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
    </Stack>
  );
}

registerDevMenu();

export default function RootLayout() {
  const [loaded, error] = useFonts(FIGTREE_FONTS);
  const hydrated = useHydrated([useCartStore, useWishlistStore, useUserStore]);
  useAuthSync();
  usePushRegistration();
  useServiceStatus();
  useOrdersSync();
  useNotificationsSync();
  const ready = (loaded || !!error) && hydrated;

  useEffect(() => {
    // A font failure should not strand the user on the splash; fall back to system fonts.
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedStack />
          <ToastHost />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
