'use client';
import { createContext, useContext, type ReactNode } from 'react';
import { canEdit, canView, type Permission, type Role } from '@/lib/rbac';

const Ctx = createContext<Role>('support');

/** The role is read from the verified JWT by StaffGate and passed down; it only hides controls (RLS and Edge Functions re-check). */
export const RoleProvider = ({ role, children }: { role: Role; children: ReactNode }) => <Ctx.Provider value={role}>{children}</Ctx.Provider>;
export const useRole = () => useContext(Ctx);
/** `useCan('orders')` can change; `useCan('orders', 'view')` can at least look. The server and the Edge Functions re-check. */
export const useCan = (p: Permission, level: 'edit' | 'view' = 'edit') => { const r = useRole(); return level === 'edit' ? canEdit(r, p) : canView(r, p); };
