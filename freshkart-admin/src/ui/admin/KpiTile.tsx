import { Card } from '@astryxdesign/core/Card';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

/** One headline number. `icon` is kept for callers but the Astryx tile reads by its label. */
export function KpiTile({ label, value, hint, loading }: { label: string; value: string; hint?: string; icon?: string; loading?: boolean }) {
  return (
    <Card>
      <VStack gap={1}>
        <Text type="label" color="secondary">{label}</Text>
        {loading ? <Skeleton width={96} height={28} /> : <Text type="display-3">{value}</Text>}
        {hint && <Text type="supporting">{hint}</Text>}
      </VStack>
    </Card>
  );
}
