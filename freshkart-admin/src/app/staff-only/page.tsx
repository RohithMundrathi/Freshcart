import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { SignOutButton } from './SignOutButton';

export default function StaffOnly() {
  return (
    <VStack as="main" height="100dvh" isScrollable>
      <Center height="100%" padding={2}>
        <Card width="100%" maxWidth={384} padding={3} elevation="med">
          <VStack gap={3} hAlign="center">
            <VStack gap={1} hAlign="center">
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
