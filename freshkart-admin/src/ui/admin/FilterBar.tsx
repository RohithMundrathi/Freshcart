import type { ReactNode } from 'react';
import { TextField } from '@/ui/fk';

export function FilterBar({ search, onSearch, placeholder = 'Search', children }: { search: string; onSearch: (v: string) => void; placeholder?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-s1 sm:flex-row sm:items-center">
      <div className="sm:w-80"><TextField icon="search" value={search} onChange={onSearch} placeholder={placeholder} /></div>
      {children && <div className="flex flex-wrap items-center gap-s1">{children}</div>}
    </div>
  );
}
