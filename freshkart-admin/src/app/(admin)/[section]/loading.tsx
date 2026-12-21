import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';

export default function Loading() {
  return <VStack gap={1.5} aria-busy="true">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={16} index={i} />)}</VStack>;
}
