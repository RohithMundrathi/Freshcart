import type { ReactNode } from 'react';
import { requireStaff } from '@/lib/auth';
import { RoleProvider } from '@/ui/admin/RoleProvider';
import { Shell } from '@/ui/admin/Shell';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { role, email } = await requireStaff();
  return <RoleProvider role={role}><Shell email={email} role={role}>{children}</Shell></RoleProvider>;
}
