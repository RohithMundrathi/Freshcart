'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useNavStatus } from '@/features/nav/queries';
import { GROUPS, SECTIONS, type SectionKey } from '@/features/registry';
import { createClient } from '@/lib/supabase/browser';
import { ROLE_LABEL, canOpen, type Role } from '@/lib/rbac';
import { Icon, IconButton, Logo } from '@/ui/fk';
import { useTheme } from './ThemeRoot';

const hhmm = (t?: string) => (t ? new Date(`1970-01-01T${t}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).replace(':00', '') : '');
const PILL = { normal: 'Store open', rain: 'Rain mode', closed: 'Store closed' } as const;

/** Sidebar from 1024px up (as in the design); on a phone the same links become a scrolling strip under the top bar. */
export function Shell({ email, role, children }: { email: string; role: Role; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const nav = useNavStatus().data;
  const signOut = async () => { await createClient().auth.signOut(); router.replace('/login'); router.refresh(); };
  const badge: Partial<Record<SectionKey, { n: number; warn?: boolean }>> = nav
    ? { orders: { n: nav.openOrders }, refunds: { n: nav.refunds, warn: true }, inventory: { n: nav.lowStock, warn: true } }
    : {};
  // Only what this role can open. The server re-checks every page; this just keeps the sidebar honest.
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((s) => canOpen(role, s.key)) })).filter((g) => g.items.length > 0);
  const sections = SECTIONS.filter((s) => canOpen(role, s.key));

  const link = (s: (typeof SECTIONS)[number], extra: string) => {
    const b = badge[s.key];
    return (
      <Link key={s.key} href={`/${s.key}`} aria-current={path === `/${s.key}` ? 'page' : undefined}
        className={`flex min-h-10 items-center gap-s1-5 whitespace-nowrap rounded-[10px] px-[10px] text-label text-ink-muted aria-[current=page]:bg-brand-subtle aria-[current=page]:text-brand-ink ${extra}`}>
        <Icon name={s.icon} size={20} />
        <span className="flex-1">{s.label}</span>
        {b && b.n > 0 && <span className={`fk-badge fk-badge--sm ${b.warn ? 'bg-accent text-on-accent' : 'bg-surface-sunken text-ink'}`}>{b.n}</span>}
      </Link>
    );
  };

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <aside className="hidden w-[248px] shrink-0 flex-col gap-s2 overflow-y-auto border-r border-border bg-surface px-[14px] py-[20px] lg:flex">
        <Link href="/dashboard" className="flex items-center gap-[10px] px-s1 py-s0-5 no-underline"><Logo size={34} tagline="Admin console" /></Link>
        <nav className="flex flex-col gap-[14px]" aria-label="Admin">
          {groups.map((g) => (
            <div key={g.label} className="flex flex-col gap-0.5">
              <span className="px-[10px] pb-s0-5 text-overline uppercase text-ink-muted">{g.label}</span>
              {g.items.map((s) => link(s, 'hover:bg-surface-sunken'))}
            </div>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-[10px]">
          {nav && (
            <div className={`flex items-center gap-s1 rounded-md px-s1-5 py-[10px] ${nav.mode === 'normal' ? 'bg-brand-subtle text-brand-ink' : nav.mode === 'rain' ? 'bg-rain-subtle text-rain-ink' : 'bg-surface-sunken text-ink'}`}>
              <span className="size-s1 rounded-full bg-current" />
              <span className="flex-1 text-label">{PILL[nav.mode]}</span>
              <span className="text-caption">{hhmm(nav.opens)} – {hhmm(nav.closes)}</span>
            </div>
          )}
          <div className="flex items-center gap-[10px] px-s1 py-[6px]">
            <span className="fk-avatar !size-9 !text-[13px]" aria-hidden="true">{email.slice(0, 2).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-label">{email}</span><span className="text-caption text-ink-muted">{ROLE_LABEL[role]}</span></span>
            <IconButton icon="logout" label="Sign out" onClick={signOut} />
          </div>
        </div>
      </aside>
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border bg-surface px-s2 py-s1 lg:hidden">
          <Logo size={32} wordmark />
          <span className="flex items-center gap-s0-5">
            <IconButton icon={theme === 'light' ? 'moon' : 'sun'} label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} onClick={toggle} />
            <IconButton icon="logout" label="Sign out" onClick={signOut} />
          </span>
        </header>
        <nav className="flex gap-s0-5 overflow-x-auto border-b border-border bg-surface px-s1 py-s0-5 lg:hidden" aria-label="Sections">{sections.map((s) => link(s, ''))}</nav>
        <main className="relative flex-1 overflow-y-auto px-s2 pb-s6 pt-s3 lg:px-s4">
          <div className="absolute right-s2 top-s1 hidden lg:block"><IconButton icon={theme === 'light' ? 'moon' : 'sun'} label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} onClick={toggle} /></div>
          {children}
        </main>
      </div>
    </div>
  );
}
