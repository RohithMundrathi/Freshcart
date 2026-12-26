'use client';
import { Bar, BarChart as RBarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';

type Bar = { label: string; value: number };

/** Single series in the theme accent. `format` renders values; `label` is the accessible name read before the data. */
export function BarChart({ data, label, format = String }: { data: Bar[]; label: string; format?: (n: number) => string }) {
  return (
    <figure role="img" aria-label={`${label}. ${data.map((d) => `${d.label}: ${format(d.value)}`).join(', ')}`} style={{ margin: 0, height: 180 }}>
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart data={data}>
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" tick={{ fontSize: 'var(--text-supporting-size)', fill: 'var(--color-text-secondary)' }} />
          {/* Recharts draws its own tooltip box: give it the theme's popover tokens so it follows light and dark. */}
          <Tooltip formatter={(v) => format(Number(v))} cursor={{ fill: 'var(--color-background-muted)' }}
            contentStyle={{ background: 'var(--color-background-popover)', border: 'var(--border-width) solid var(--color-border)', borderRadius: 'var(--radius-element)', color: 'var(--color-text-primary)' }}
            labelStyle={{ color: 'var(--color-text-secondary)' }} itemStyle={{ color: 'var(--color-text-primary)' }} />
          <Bar dataKey="value" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
        </RBarChart>
      </ResponsiveContainer>
    </figure>
  );
}
