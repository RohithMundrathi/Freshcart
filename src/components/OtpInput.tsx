import React, { forwardRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Text } from './Text';

/** Box size and focus ring from the web spec. */
const BOX = { width: 48, height: 56 } as const;
/** Six boxes at 48px would overflow a 360px screen (312px of usable width), so they narrow. */
const BOX_WIDTH_LONG = 44;
const RING = 3;
/** Digit size from the web spec. */
const DIGIT_SIZE = 22;

export interface OtpInputProps {
  /** Digits entered so far. */
  value: string;
  onChange: (value: string) => void;
  length?: number;
  autoFocus?: boolean;
  editable?: boolean;
  /** Fires once, when the last digit is entered. */
  onComplete?: (value: string) => void;
  /** Mark the boxes invalid (`error` border). */
  invalid?: boolean;
}

/**
 * One-time-code entry: `length` digit boxes driven by a single invisible input laid over them. One real input
 * is what lets iOS (`oneTimeCode`) and Android (`sms-otp`) autofill the whole code at once, and lets a pasted code fill every box.
 */
export const OtpInput = forwardRef<ComponentRef<typeof TextInput>, OtpInputProps>(function OtpInput(
  { value, onChange, length = 4, autoFocus, editable = true, onComplete, invalid }, ref,
) {
  const { colors, space, radius, type } = useTheme();
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  const change = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, length);
    onChange(digits);
    if (digits.length === length && value.length !== length) onComplete?.(digits);
  };

  return (
    <View accessibilityRole="none" style={{ flexDirection: 'row', gap: length > 4 ? space.s1 : space.s1 + space.s0_5 / 2, alignSelf: 'flex-start' }}>
      {Array.from({ length }, (_, i) => {
        const on = focused && i === active;
        return (
          <View
            key={i}
            importantForAccessibility="no-hide-descendants"
            style={{ margin: -RING, padding: RING, borderRadius: radius.md + RING, backgroundColor: on && !invalid ? colors.brandSubtle : 'transparent' }}
          >
            <View
              style={{
                width: length > 4 ? BOX_WIDTH_LONG : BOX.width, height: BOX.height, borderRadius: radius.md, borderWidth: 1, backgroundColor: colors.surface,
                alignItems: 'center', justifyContent: 'center', opacity: editable ? 1 : 0.45,
                borderColor: invalid ? colors.error : on ? colors.brand : colors.borderStrong,
              }}
            >
              <Text style={{ fontFamily: FONT_FAMILY['700'], fontSize: DIGIT_SIZE, lineHeight: BOX.height - 2, textAlign: 'center' }}>
                {value[i] ?? ''}
              </Text>
            </View>
          </View>
        );
      })}
      {/* The real input: invisible, covers every box, so tapping anywhere focuses it. */}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={change}
        editable={editable}
        autoFocus={autoFocus}
        maxLength={length}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        caretHidden
        selectionColor="transparent"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={`One-time password, ${length} digits`}
        style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, opacity: 0, fontSize: type.subtitle.fontSize, color: 'transparent' }}
      />
    </View>
  );
});
