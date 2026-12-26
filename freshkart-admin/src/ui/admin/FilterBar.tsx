import { HStack } from '@astryxdesign/core/HStack';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { ReactNode } from 'react';

/** Search first, then the page's filters; wraps to a second line on a phone. */
export function FilterBar({ search, onSearch, placeholder = 'Search', children }: { search: string; onSearch: (v: string) => void; placeholder?: string; children?: ReactNode }) {
  return (
    <HStack gap={1} vAlign="end" wrap="wrap">
      <TextInput type="search" size="sm" startIcon="search" hasClear label={placeholder} isLabelHidden placeholder={placeholder} value={search} onChange={(v) => onSearch(v)} />
      {children}
    </HStack>
  );
}
