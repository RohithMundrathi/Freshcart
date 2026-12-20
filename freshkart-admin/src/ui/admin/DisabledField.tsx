import { NOT_CONNECTED } from './NotConnected';

/** Read-only field for a designed control that has no backend yet; shows the real value when one exists. */
export const DisabledField = ({ label, value, prefix, type = 'text' }: { label: string; value: string | number; prefix?: string; type?: string }) => (
  <label className="fk-field" title={NOT_CONNECTED}>
    <span className="fk-field__label">{label}</span>
    <span className="fk-field__control">
      {prefix && <span className="fk-field__prefix">{prefix}</span>}
      <input type={type} value={value} disabled readOnly />
    </span>
  </label>
);
