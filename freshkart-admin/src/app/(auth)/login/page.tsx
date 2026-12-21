import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ProduceArt } from '@/ui/admin/ProduceArt';
import { safeNext } from '@/lib/redirect';
import { LoginForm } from './LoginForm';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  return (
    <VStack as="main" height="100%" isScrollable>
      <Grid columns={{ minWidth: 360, max: 2 }} minHeight="100%">
        <Card variant="green" padding={6}>
          <VStack gap={4} height="100%" justify="between">
            <HStack gap={1.5} vAlign="center">
              {/* Logo artwork, not UI colour. */}
              <svg width="44" height="44" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="18" fill="#FFFFFF" /><path d="M48 14C30 14 16 24 16 40c0 4 1 7 3 10 3-12 11-20 22-25-8 7-14 15-17 27 3 1 6 2 10 2 15 0 24-14 24-30V14z" fill="#16845B" /></svg>
              <Text type="large" weight="bold">FreshKart Admin</Text>
            </HStack>
            <VStack gap={1.5} maxWidth={440}>
              <Heading level={1}>Run the hub from one place.</Heading>
              <Text>Orders, stock, delivery partners, refunds and reports, live for the whole FreshKart team.</Text>
            </VStack>
            <HStack gap={1} aria-hidden="true">
              <ProduceArt art="tomato" tint="red" size={64} round />
              <ProduceArt art="broccoli" tint="green" size={64} round />
              <ProduceArt art="carrot" tint="orange" size={64} round />
              <ProduceArt art="cauliflower" tint="cream" size={64} round />
            </HStack>
          </VStack>
        </Card>
        <Center paddingInline={3} paddingBlock={6}>
          <LoginForm next={safeNext(next)} linkError={error === 'link'} />
        </Center>
      </Grid>
    </VStack>
  );
}
