import React from 'react';
import { View } from 'react-native';
import { EmptyScreen } from '../components/EmptyScreen';
import { Text } from '../components/Text';

/** TODO: not built yet. */
export default function PrivacyScreen() {
  return (
    <EmptyScreen>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="body" color="inkMuted">Privacy Policy (TODO)</Text>
      </View>
    </EmptyScreen>
  );
}
