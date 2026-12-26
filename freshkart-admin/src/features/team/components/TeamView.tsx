'use client';
import { ClipboardDocumentListIcon, ExclamationTriangleIcon, PaperAirplaneIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { when } from '@/lib/format';
import { PERMISSIONS, ROLES, ROLE_LABEL, accessLabel } from '@/lib/rbac';
import { NOT_CONNECTED, NotConnectedNote } from '@/ui/admin/NotConnected';
import { TableScroll } from '@/ui/admin/DataTable';
import { PageHeader } from '@/ui/admin/PageHeader';
import { StatusBadge } from '@/ui/admin/StatusBadge';
import { useSelf } from '../queries';

export function TeamView() {
  const { data: me, isPending, error, refetch } = useSelf();

  return (
    <VStack gap={3}>
      <PageHeader title="Team & roles" subtitle="Each account carries one role, set server-side. This app cannot list or change them yet." />
      {error ? (
        <EmptyState icon={<Icon icon={ExclamationTriangleIcon} color="warning" />} title="We could not load your account" description="Check your connection and try again."
          actions={<Button variant="primary" label="Try again" onClick={() => refetch()} />} />
      ) : (
        <VStack gap={2}>
          <Grid columns={{ minWidth: 320, max: 2 }} gap={2} align="start">
            <Card padding={0}>
              <VStack gap={0}>
                <VStack padding={2}><Heading level={2}>Staff</Heading></VStack>
                <TableScroll columns={4} label="Staff">
                <Table>
                  <TableHeader>
                    <TableRow>{['Person', 'Role', 'Last sign-in', 'Two-step sign-in'].map((h) => <TableHeaderCell key={h} scope="col">{h}</TableHeaderCell>)}</TableRow>
                  </TableHeader>
                  <TableBody>
                    {isPending ? (
                      <TableRow><TableCell colSpan={4}><VStack gap={1}><Skeleton height={20} /><Skeleton height={20} index={1} /></VStack></TableCell></TableRow>
                    ) : (
                      <TableRow>
                        <TableHeaderCell scope="row">
                          <VStack gap={0}><Text weight="bold" maxLines={1}>{me.email}</Text><Text type="supporting">You</Text></VStack>
                        </TableHeaderCell>
                        <TableCell>{me.role ? <StatusBadge tone="info">{ROLE_LABEL[me.role]}</StatusBadge> : '–'}</TableCell>
                        <TableCell>{me.lastSignIn ? when(me.lastSignIn) : '–'}</TableCell>
                        <TableCell>{me.twoStep ? <StatusBadge tone="success">On</StatusBadge> : <StatusBadge tone="warning">Not set up</StatusBadge>}</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                </TableScroll>
                <VStack padding={2}><NotConnectedNote what="Listing other staff" /></VStack>
              </VStack>
            </Card>

            <Card>
              <VStack gap={1.5} as="section" aria-label="Invite staff">
                <Heading level={2}>Invite staff</Heading>
                <TextInput label="Work email" type="email" inputMode="email" placeholder="name@freshkart.in" value="" isDisabled disabledMessage={NOT_CONNECTED} />
                <Selector label="Role" options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} value={ROLES[0]} isDisabled />
                <Switch label="Require two-step sign-in" description="Required for every role" value={false} isDisabled disabledMessage={NOT_CONNECTED}
                  labelPosition="start" labelSpacing="spread" />
                <Button variant="primary" width="100%" icon={<Icon icon={PaperAirplaneIcon} />} label="Send invite" isDisabled tooltip={NOT_CONNECTED} />
                <NotConnectedNote what="Inviting staff and changing roles" />
              </VStack>
            </Card>
          </Grid>
            <Card padding={0}>
              <VStack gap={0}>
                <VStack padding={2}><Heading level={2}>What each role can do</Heading></VStack>
                <TableScroll columns={6} label="What each role can do">
                <Table>
                  <TableHeader>
                    <TableRow><TableHeaderCell scope="col">Permission</TableHeaderCell>{ROLES.map((r) => <TableHeaderCell key={r} scope="col">{ROLE_LABEL[r]}</TableHeaderCell>)}</TableRow>
                  </TableHeader>
                  <TableBody>
                    {PERMISSIONS.map((p) => (
                      <TableRow key={p.key}>
                        <TableHeaderCell scope="row">{p.label}</TableHeaderCell>
                        {ROLES.map((r) => {
                          const c = accessLabel(p.access[r]);
                          return <TableCell key={r}>{c === '–' ? <Text color="secondary">{c}</Text> : <Text weight="semibold" color="accent">{c}</Text>}</TableCell>;
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </TableScroll>
              </VStack>
            </Card>
            <Card>
              <VStack gap={1}>
                <Heading level={2}>Audit log</Heading>
                <EmptyState icon={<Icon icon={ClipboardDocumentListIcon} color="secondary" />} title="No audit log yet" description="Sign-ins and role changes will be listed here once the backend records them." />
                <NotConnectedNote what="The audit log" />
              </VStack>
            </Card>
        </VStack>
      )}
    </VStack>
  );
}
