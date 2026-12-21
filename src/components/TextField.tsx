import React, { forwardRef, useState, type ComponentRef } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { FONT_FAMILY, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Width of the focus ring drawn around a focused control. */
const RING = 3;

export interface TextFieldProps extends Pick<
  TextInputProps,
  'keyboardType' | 'inputMode' | 'autoComplete' | 'textContentType' | 'returnKeyType' | 'maxLength' | 'autoFocus' | 'editable'
  | 'onSubmitEditing' | 'autoCapitalize' | 'autoCorrect' | 'secureTextEntry'
> {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  /** Fixed text before the input, e.g. "+91". */
  prefix?: string;
  icon?: IconName;
  /** Neutral hint under the field. Replaced by `error` when there is one. */
  help?: string;
  /** Error message: turns the border `error` and the hint `error-ink`. */
  error?: string;
  /** Promo-code styling: dashed border, semibold letter-spaced text. */
  code?: boolean;
  /** Names the field when there is no visible `label`. */
  accessibilityLabel?: string;
  /** A review box: two control heights tall, wraps and grows. */
  multiline?: boolean;
}

/** 48px field with a visible label, optional icon or prefix, help text and an error state. Inputs are 16px so iOS never zooms. */
export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField(
  { label, value, onChangeText, placeholder, prefix, icon, help, error, code, accessibilityLabel, multiline, editable = true, ...input }, ref,
) {
  const { colors, space, radius, size, type } = useTheme();
  const [focused, setFocused] = useState(false);
  const note = error || help;

  return (
    <View style={{ gap: space.s0_5 + space.s0_5 / 2 }}>
      {label ? <Text variant="label">{label}</Text> : null}
      {/* The ring wraps the control with equal negative margin, so focusing never shifts the layout. */}
      <View
        style={{
          margin: -RING, padding: RING, borderRadius: radius.md + RING,
          backgroundColor: focused && !error ? colors.brandSubtle : 'transparent',
        }}
      >
        <View
          style={{
            flexDirection: 'row', alignItems: multiline ? 'stretch' : 'center', gap: space.s1 + space.s0_5 / 2, paddingHorizontal: space.s1_5 + space.s0_5 / 2,
            ...(multiline ? { minHeight: size.controlH * 2, paddingVertical: space.s1_5 } : { height: size.controlH }),
            borderRadius: radius.md, borderWidth: 1, borderStyle: code ? 'dashed' : 'solid', backgroundColor: colors.surface, opacity: editable ? 1 : 0.45,
            borderColor: error ? colors.error : focused ? colors.brand : colors.borderStrong,
          }}
        >
          {icon ? <Icon name={icon} size={20} color="inkMuted" /> : null}
          {prefix ? (
            <View style={{ paddingRight: space.s1 + space.s0_5 / 2, borderRightWidth: 1, borderRightColor: colors.border, justifyContent: 'center', height: '60%' }}>
              <Text variant="subtitle">{prefix}</Text>
            </View>
          ) : null}
          <TextInput
            ref={ref}
            {...input}
            value={value}
            onChangeText={onChangeText}
            editable={editable}
            multiline={multiline}
            textAlignVertical={multiline ? 'top' : undefined}
            placeholder={placeholder}
            placeholderTextColor={colors.inkSubtle}
            selectionColor={colors.brand}
            cursorColor={colors.brand}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityLabel={label ?? accessibilityLabel}
            accessibilityHint={error ? undefined : help}
            style={{
              flex: 1, minWidth: 0, height: multiline ? undefined : '100%', padding: 0, includeFontPadding: false,
              fontFamily: FONT_FAMILY[code && value ? '600' : '400'], fontSize: type.subtitle.fontSize, color: colors.ink, letterSpacing: code && value ? 1 : 0,
            }}
          />
        </View>
      </View>
      {note ? (
        <Text variant="caption" color={error ? 'errorInk' : 'inkMuted'} accessibilityLiveRegion="polite" accessibilityRole={error ? 'alert' : undefined}>
          {note}
        </Text>
      ) : null}
    </View>
  );
});
