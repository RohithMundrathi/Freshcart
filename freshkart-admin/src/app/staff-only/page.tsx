import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ProduceArt } from '@/ui/admin/ProduceArt';
import { SignOutButton } from './SignOutButton';

export default function StaffOnly() {
  return (
    <VStack as="main" height="100dvh" isScrollable>
      <Center height="100%" padding={4}>
        <Card width="100%" maxWidth={384} padding={3} elevation="med">
          <VStack gap={3} hAlign="center">
            <VStack gap={1} hAlign="center">
              <ProduceArt art="basket" tint="green" size={48} label="FreshKart" />
              <Heading level={1} justify="center">Staff only</Heading>
              <Text color="secondary" justify="center">This console is for FreshKart staff. Your account does not have access. If you should, ask a super admin to add you.</Text>
            </VStack>
            <SignOutButton />
          </VStack>
        </Card>
      </Center>
    </VStack>
  );
}
