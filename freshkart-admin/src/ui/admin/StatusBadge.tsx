import { Badge } from '@astryxdesign/core/Badge';

export type Tone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';
const VARIANT = { neutral: 'neutral', info: 'info', warning: 'warning', success: 'success', danger: 'error' } as const;

/** Colour never carries the meaning alone: the label always says it. */
export const StatusBadge = ({ tone, children }: { tone: Tone; children: string }) => <Badge variant={VARIANT[tone]} label={children} />;
