import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon } from './Icon';

export interface ChatComposerProps {
  value: string;
  onChangeText: (v: string) => void;
  onSend: () => void;
  placeholder: string;
}

/** Pill text field with a round Send button. Sending keeps the keyboard up so replies can follow at once. */
export function ChatComposer({ value, onChangeText, onSend, placeholder }: ChatComposerProps) {
  const { colors, space, radius, size, type } = useTheme();
  const empty = !value.trim();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
      <View style={{ flex: 1, height: size.controlH, justifyContent: 'center', paddingHorizontal: space.s2, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
        <TextInput
          value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.inkSubtle} accessibilityLabel="Message"
          returnKeyType="send" blurOnSubmit={false} onSubmitEditing={onSend} selectionColor={colors.brand} cursorColor={colors.brand}
          style={{ padding: 0, includeFontPadding: false, fontFamily: FONT_FAMILY['400'], fontSize: type.subtitle.fontSize, color: colors.ink }}
        />
      </View>
      <Pressable
        accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: empty }} disabled={empty} onPress={onSend}
        style={{ width: size.controlH, height: size.controlH, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand, opacity: empty ? 0.45 : 1 }}
      >
        <Icon name="send" size={20} color="onBrand" />
      </Pressable>
    </View>
  );
}
