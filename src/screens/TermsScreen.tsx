import React from 'react';
import { View } from 'react-native';
import { EmptyScreen } from '../components/EmptyScreen';
import { Text } from '../components/Text';

/** TODO: not built yet. */
export default function TermsScreen() {
  return (
    <EmptyScreen>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="body" color="inkMuted">Terms of Service (TODO)</Text>
      </View>
    </EmptyScreen>
  );
}
