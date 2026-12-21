import { Text } from '@astryxdesign/core/Text';

/**
 * Some designed actions have no backend yet (no table or Edge Function). Show the control disabled, with
 * `title={NOT_CONNECTED}`, and put this note next to it. Never fake a write and never invent numbers.
 */
export const NOT_CONNECTED = 'Not connected to the backend yet';

export const NotConnectedNote = ({ what = 'This action' }: { what?: string }) => <Text type="supporting">{`${what} not connected to the backend yet.`}</Text>;
