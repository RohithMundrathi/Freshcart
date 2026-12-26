'use client';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';

export default function SectionError({ reset }: { error: Error; reset: () => void }) {
  return <EmptyState title="Something went wrong" description="Try again, and tell us if it keeps happening." actions={<Button variant="primary" label="Try again" onClick={reset} />} />;
}
