import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './Text';

/** Bubble shape from the web spec: 18px corners with a 6px tail corner; the 18/6 radii have no token. */
const SPEC = { maxWidth: '80%', corner: 18, tail: 6 } as const;

export interface ChatBubbleProps {
  text: string;
  time: string;
  /** `me` is `brand` on the right; `bot` and `agent` are `surface` with a hairline on the left. */
  from: 'me' | 'bot' | 'agent';
  /** Who wrote a left-side message ("FreshKart team"), shown above the text. */
  author?: string;
}

/** One chat message with its time under it. */
export function ChatBubble({ text, time, from, author }: ChatBubbleProps) {
  const { colors, space } = useTheme();
  const me = from === 'me';
  return (
    <View style={{ alignItems: me ? 'flex-end' : 'flex-start' }}>
      <View
        accessible accessibilityLabel={`${me ? 'You' : author ?? 'Support'}: ${text}. ${time}`}
        style={{
          maxWidth: SPEC.maxWidth, paddingVertical: space.s1_5 - space.s0_5 / 2, paddingHorizontal: space.s1_5 + space.s0_5 / 2, borderRadius: SPEC.corner,
          [me ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: SPEC.tail,
          backgroundColor: me ? colors.brand : colors.surface, borderWidth: me ? 0 : 1, borderColor: colors.border,
        }}
      >
        {!me && author ? <Text variant="caption" color="brandStrong" style={{ marginBottom: space.s0_5 }}>{author}</Text> : null}
        <Text color={me ? 'onBrand' : 'ink'}>{text}</Text>
        <Text variant="caption" color={me ? 'onBrand' : 'inkMuted'} style={{ marginTop: space.s0_5, textAlign: 'right', opacity: 0.8 }}>{time}</Text>
      </View>
    </View>
  );
}
