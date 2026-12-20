'use client';
import { EmptyState } from '@/ui/fk';

export default function SectionError({ reset }: { error: Error; reset: () => void }) {
  return <EmptyState art="basket" icon="alert" title="Something went wrong" message="Try again, and tell us if it keeps happening." action="Try again" onAction={reset} />;
}
