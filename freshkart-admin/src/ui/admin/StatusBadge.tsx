export type Tone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

const TONE: Record<Tone, string> = {
  neutral: 'bg-surface-sunken text-ink-muted',
  info: 'bg-info-subtle text-ink',
  warning: 'bg-accent-subtle text-accent-ink',
  success: 'bg-brand-subtle text-brand-ink',
  danger: 'bg-error-subtle text-error-ink',
};

/** Colour never carries the meaning alone: the label always says it. */
export const StatusBadge = ({ tone, children }: { tone: Tone; children: string }) => (
  <span className={`inline-flex h-[22px] items-center rounded-full px-s1 text-overline uppercase ${TONE[tone]}`}>{children}</span>
);
