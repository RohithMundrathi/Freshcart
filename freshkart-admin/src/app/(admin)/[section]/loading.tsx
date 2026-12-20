import { Skeleton } from '@/ui/fk';

export default function Loading() {
  return <div aria-busy="true"><Skeleton variant="line" count={6} /></div>;
}
