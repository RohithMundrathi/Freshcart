import type { ReactNode } from 'react';
import { StaffGate } from '@/ui/admin/StaffGate';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <StaffGate>{children}</StaffGate>;
}
