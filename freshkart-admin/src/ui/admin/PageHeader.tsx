import type { ReactNode } from 'react';

/** Title block on the left, actions (buttons, tabs) on the right; wraps on a phone. */
export const PageHeader = ({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) => (
  <header className="mb-s3 flex flex-wrap items-center gap-s2">
    <div className="min-w-[280px] flex-1">
      <h1 className="text-title-lg">{title}</h1>
      {subtitle && <p className="mt-px text-body-sm text-ink-muted">{subtitle}</p>}
    </div>
    {children}
  </header>
);
