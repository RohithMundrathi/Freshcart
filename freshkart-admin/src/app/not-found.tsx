import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import Link from 'next/link';
import { ProduceArt } from '@/ui/admin/ProduceArt';

export default function NotFound() {
  return (
    <Center height="100dvh" padding={4}>
      <EmptyState icon={<ProduceArt art="basket" tint="green" size={64} label="FreshKart" />} headingLevel={1} title="We could not find that page" description="Check the address or go back to the dashboard."
        actions={<Button label="Go to dashboard" variant="primary" href="/dashboard/" as={Link} />} />
    </Center>
  );
}
