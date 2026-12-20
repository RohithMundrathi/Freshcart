import { DevSettings } from 'react-native';
import type { ServiceMode } from '../models/types';
import { useUIStore } from '../state/ui';

export const SERVICE_MODES: { id: ServiceMode; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'rain', label: 'Rain' },
  { id: 'closed', label: 'Closed' },
];

let registered = false;

/**
 * Adds "Service: Normal / Rain / Closed" to the React Native dev menu (shake, Cmd+D, Ctrl+M, or
 * "Open React Native dev menu" in Expo Go). Dev builds only; call once at startup.
 */
export function registerDevMenu() {
  if (!__DEV__ || registered) return;
  registered = true;
  SERVICE_MODES.forEach(({ id, label }) => {
    DevSettings.addMenuItem(`Service: ${label}`, () => useUIStore.getState().setService(id));
  });
}
