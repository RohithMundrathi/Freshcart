import React, { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingCartSummary } from '../../components/FloatingCartSummary';
import { ROUTES } from '../../navigation/routes';
import { useQuote } from '../../hooks/useQuote';
import { useTheme } from '../../theme';

/** Floating cart bar pinned above the bottom nav of a browsing screen. Steps aside while the keyboard is up (Android resizes the window and would lift it over the field). */
export function CartFloat() {
  const router = useRouter();
  const { totals } = useQuote();
  const insets = useSafeAreaInsets();
  const { space } = useTheme();
  const [keyboardUp, setKeyboardUp] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardUp(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  if (keyboardUp) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: Math.max(insets.left, space.s1_5), right: Math.max(insets.right, space.s1_5), bottom: space.s1_5 }}>
      <FloatingCartSummary
        count={totals.count} total={totals.subtotal} items={totals.lines.map((l) => l.product)}
        onPress={() => router.navigate(ROUTES.cart)}
      />
    </View>
  );
}
