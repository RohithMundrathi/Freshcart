import { Icon } from '@/ui/fk';

/**
 * Some designed actions have no backend yet (no table or Edge Function). Show the control disabled, with
 * `title={NOT_CONNECTED}`, and put this note next to it. Never fake a write and never invent numbers.
 */
export const NOT_CONNECTED = 'Not connected to the backend yet';

export const NotConnectedNote = ({ what = 'This action' }: { what?: string }) => (
  <p className="flex items-center gap-s0-5 text-caption text-ink-muted"><Icon name="info" size={14} />{what} is not connected to the backend yet.</p>
);
