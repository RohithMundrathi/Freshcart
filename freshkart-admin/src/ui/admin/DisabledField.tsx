import { TextInput } from '@astryxdesign/core/TextInput';
import { NOT_CONNECTED } from './NotConnected';

/** Read-only field for a designed control that has no backend yet; shows the real value when one exists. */
export const DisabledField = ({ label, value, prefix }: { label: string; value: string | number; prefix?: string; type?: string }) => (
  <TextInput label={label} value={`${prefix ?? ''}${value}`} isReadOnly description={NOT_CONNECTED} />
);
