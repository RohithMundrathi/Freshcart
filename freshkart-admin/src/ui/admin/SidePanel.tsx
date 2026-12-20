'use client';
import { useEffect, type ReactNode } from 'react';
import { IconButton } from '@/ui/fk';

/** Right-hand drawer on desktop, full screen on a phone. Closes on Escape and on scrim click. */
export function SidePanel({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-overlay" onClick={onClose} />
      <aside className="relative flex h-full w-full flex-col bg-surface-raised shadow-lg sm:max-w-[480px]">
        <header className="flex items-center justify-between border-b border-border px-s2 py-s1">
          <h2 className="text-title">{title}</h2>
          <IconButton icon="x" label="Close panel" onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto p-s2">{children}</div>
        {footer && <footer className="flex gap-s1 border-t border-border p-s2">{footer}</footer>}
      </aside>
    </div>
  );
}
