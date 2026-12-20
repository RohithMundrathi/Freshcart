import { Icon } from '@/ui/fk';

export function KpiTile({ label, value, hint, icon, loading }: { label: string; value: string; hint?: string; icon: string; loading?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-s2 shadow-sm">
      <div className="flex items-center justify-between text-ink-muted">
        <span className="text-label">{label}</span>
        <span className="grid size-s4 place-items-center rounded-md bg-brand-subtle text-brand-ink"><Icon name={icon} size={18} /></span>
      </div>
      <div className="mt-s1 text-price-lg tabular-nums" aria-busy={loading || undefined}>
        {loading ? <span className="inline-block h-s3 w-s6 rounded-sm bg-surface-sunken" /> : value}
      </div>
      {hint && <div className="mt-s0-5 text-caption text-ink-muted">{hint}</div>}
    </div>
  );
}
