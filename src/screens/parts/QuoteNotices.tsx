import React from 'react';
import { View } from 'react-native';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Text';
import type { ServerQuote } from '../../models/types';
import { useTheme } from '../../theme';

/**
 * What changed or is wrong with the cart according to the server: prices that moved (`notices`, informational),
 * items that sold out or are short, or prices that could not be updated. Renders nothing when all is well.
 */
export function QuoteNotices({ warnings, notices = [], failed, error, onRetry }: { warnings: ServerQuote['warnings']; notices?: string[]; failed: boolean; error: string; onRetry: () => void }) {
  const { colors, space, radius } = useTheme();
  if (!warnings.length && !notices.length && !failed) return null;
  const problem = warnings.length > 0 || failed;
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: space.s1, padding: space.s1_5, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: problem ? colors.error : colors.accent }}>
      {notices.map((n) => (
        <View key={n} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s1 }}>
          <Icon name="tag" size={16} color="accentInk" />
          <Text variant="bodySm" color="accentInk" style={{ flex: 1 }}>{n}</Text>
        </View>
      ))}
      {warnings.map((w) => (
        <View key={w.product_id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s1 }}>
          <Icon name="alert" size={16} color="errorInk" />
          <Text variant="bodySm" color="errorInk" style={{ flex: 1 }}>{w.message}</Text>
        </View>
      ))}
      {failed ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s1 }}>
          <Icon name="alert" size={16} color="errorInk" />
          <Text variant="bodySm" color="errorInk" style={{ flex: 1 }}>{error || 'We couldn’t update your prices.'}</Text>
          <Button variant="ghost" size="sm" onPress={onRetry}>Try again</Button>
        </View>
      ) : null}
    </View>
  );
}
