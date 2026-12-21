'use client';
import { Bar, BarChart as RBarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';

type Bar = { label: string; value: number };

/** Single series in the theme accent. `format` renders values; `label` is the accessible name read before the data. */
export function BarChart({ data, label, format = String }: { data: Bar[]; label: string; format?: (n: number) => string }) {
  return (
    <figure role="img" aria-label={`${label}. ${data.map((d) => `${d.label}: ${format(d.value)}`).join(', ')}`} style={{ margin: 0, height: 180 }}>
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart data={data}>
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <Tooltip formatter={(v) => format(Number(v))} cursor={{ fill: 'var(--color-background-muted)' }} />
          <Bar dataKey="value" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
        </RBarChart>
      </ResponsiveContainer>
    </figure>
  );
}
