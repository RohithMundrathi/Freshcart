import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { IconButton } from './IconButton';
import { EASE_OUT } from './Reveal';
import { Text } from './Text';

/** Sheet geometry from the web spec: height cap, grab handle, content padding. */
const SPEC = { maxHeight: 0.88, grabWidth: 40, grabHeight: 4, bodyPadX: 20, headPadLeft: 20 } as const;

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /** Sticky footer (buttons) under the scrolling body. */
  footer?: React.ReactNode;
}

/** Bottom sheet over an `overlay` scrim: grab handle, title with close, scrolling body, optional sticky footer. Android Back closes it. */
export function Sheet({ open, onClose, title, children, footer }: SheetProps) {
  const { colors, space, radius, shadow, duration } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(open);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (open) {
      setShown(true);
      progress.value = reduced ? 1 : withTiming(1, { duration: duration.base, easing: EASE_OUT });
    } else if (shown) {
      if (reduced) { progress.value = 0; setShown(false); return; }
      progress.value = withTiming(0, { duration: duration.fast }, (done) => { if (done) runOnJS(setShown)(false); });
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const scrim = useAnimatedStyle(() => ({ opacity: progress.value }));
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * height * SPEC.maxHeight }] }));

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {/* A Modal is outside the app's gesture root; swipe rows (SwipeToDelete) in a sheet need this one on Android. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
      {/* iOS lifts the sheet above the keyboard; Android resizes the window. */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.overlay }, scrim]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              maxHeight: height * SPEC.maxHeight, backgroundColor: colors.surfaceRaised, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
              paddingBottom: Math.max(insets.bottom, space.s2), paddingLeft: insets.left, paddingRight: insets.right,
            },
            shadow.lg, lift,
          ]}
        >
          <View style={{ width: SPEC.grabWidth, height: SPEC.grabHeight, borderRadius: SPEC.grabHeight / 2, backgroundColor: colors.borderStrong, opacity: 0.6, alignSelf: 'center', marginTop: space.s1, marginBottom: space.s0_5 }} />
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: SPEC.headPadLeft, paddingRight: space.s1, paddingVertical: space.s0_5 }}>
              <Text variant="title" accessibilityRole="header">{title}</Text>
              <IconButton icon="x" label="Close" onPress={onClose} />
            </View>
          ) : null}
          <ScrollView
            style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false} bounces={false}
            contentContainerStyle={{ paddingTop: space.s1, paddingHorizontal: SPEC.bodyPadX, paddingBottom: space.s2 }}
          >
            {children}
          </ScrollView>
          {footer ? (
            <View style={{ flexDirection: 'row', gap: space.s1_5, paddingTop: space.s1_5, paddingHorizontal: SPEC.bodyPadX, borderTopWidth: 1, borderTopColor: colors.border }}>
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
