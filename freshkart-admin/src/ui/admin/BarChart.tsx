'use client';
import { useState } from 'react';

type Bar = { label: string; value: number };

/** Single series in brand green. `format` renders values; `label` is the accessible name read before the data. */
export function BarChart({ data, label, format = String }: { data: Bar[]; label: string; format?: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(1, data.length);
  return (
    <figure className="m-0">
      <div className="relative">
        <svg viewBox="0 0 100 50" preserveAspectRatio="none" role="img" className="h-40 w-full"
          aria-label={`${label}. ${data.map((d) => `${d.label}: ${format(d.value)}`).join(', ')}`}>
          {data.map((d, i) => {
            const h = (d.value / max) * 48;
            return (
              <rect key={d.label} x={i * w + w * 0.15} y={50 - h} width={w * 0.7} height={Math.max(h, d.value ? 0.6 : 0)} rx="1"
                fill="var(--brand)" opacity={hover === null || hover === i ? 1 : 0.45}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
            );
          })}
        </svg>
        {hover !== null && (
          <div className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-sm border border-border bg-surface-raised px-s1 py-s0-5 text-caption shadow-md"
            style={{ left: `${hover * w + w / 2}%` }}>
            {data[hover].label}: <b className="tabular-nums">{format(data[hover].value)}</b>
          </div>
        )}
      </div>
      <div className="mt-s0-5 flex text-caption text-ink-muted" aria-hidden="true">
        {data.map((d) => <span key={d.label} className="flex-1 truncate text-center">{d.label}</span>)}
      </div>
    </figure>
  );
}
