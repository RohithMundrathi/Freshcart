import type { SectionKey } from '@/features/registry';

export const ROLES = ['super_admin', 'operations', 'inventory', 'support', 'finance'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super admin', operations: 'Operations', inventory: 'Inventory', support: 'Support', finance: 'Finance',
};

/** One cell of the Team & roles table: full, read-only, nothing, a limited scope, or a refund ceiling in paise. */
export type Access = 'full' | 'view' | 'none' | 'reports' | 'stock' | { upToPaise: number };
export type Permission = 'orders' | 'products' | 'stock' | 'refunds' | 'support' | 'offers' | 'reports' | 'team';

const A = (super_admin: Access, operations: Access, inventory: Access, support: Access, finance: Access): Record<Role, Access> =>
  ({ super_admin, operations, inventory, support, finance });

/** Mirrors the "What each role can do" table on the Team & roles screen, row for row. */
export const PERMISSIONS: { key: Permission; label: string; access: Record<Role, Access> }[] = [
  { key: 'orders', label: 'Manage orders & riders', access: A('full', 'full', 'none', 'view', 'view') },
  { key: 'products', label: 'Add & edit products, prices', access: A('full', 'none', 'full', 'none', 'none') },
  { key: 'stock', label: 'Adjust stock', access: A('full', 'none', 'full', 'none', 'none') },
  { key: 'refunds', label: 'Approve refunds', access: A('full', { upToPaise: 50_000 }, 'none', { upToPaise: 20_000 }, 'full') },
  { key: 'support', label: 'Reply to customer chats', access: A('full', 'none', 'none', 'full', 'none') },
  { key: 'offers', label: 'Coupons & service modes', access: A('full', 'full', 'none', 'none', 'none') },
  { key: 'reports', label: 'Reports & payouts', access: A('full', 'reports', 'stock', 'none', 'full') },
  { key: 'team', label: 'Manage team', access: A('full', 'none', 'none', 'none', 'none') },
];

export const accessLabel = (a: Access) =>
  a === 'full' ? 'Yes' : a === 'none' ? '–' : a === 'view' ? 'View' : a === 'reports' ? 'Reports' : a === 'stock' ? 'Stock only'
    : `Up to ₹${(a.upToPaise / 100).toLocaleString('en-IN')}`;

const access = (role: Role, p: Permission) => PERMISSIONS.find((x) => x.key === p)!.access[role];
/** Can open the screen that belongs to this permission. */
export const canView = (role: Role, p: Permission) => access(role, p) !== 'none';
/** Can change things (write buttons). Refund ceilings count as write access. The Edge Functions enforce the same table (`_shared/staff.ts`, and the refund ceiling in `refund-item`) from `app_metadata.app_role`; keep the two in step. */
export const canEdit = (role: Role, p: Permission) => { const a = access(role, p); return a === 'full' || typeof a === 'object'; };

// Customers are not a row in the table: whoever can see orders can see the people who placed them.
const SECTION_PERMISSION: Record<SectionKey, Permission | null> = {
  dashboard: null, reports: 'reports', insights: 'reports', operations: 'orders', orders: 'orders', riders: 'orders', refunds: 'refunds', support: 'support', products: 'products', inventory: 'stock',
  customers: 'orders', offers: 'offers', delivery: 'offers', team: 'team',
};
export const canOpen = (role: Role, section: SectionKey) => { const p = SECTION_PERMISSION[section]; return p === null || canView(role, p); };

/**
 * The role from the verified JWT. `app_role` is issued by the backend's custom access token hook (A1).
 * shortcut: until that hook ships, the legacy app_metadata.role = 'admin' is treated as super_admin; delete the
 * fallback once every account carries app_role. Anything else (customers, riders) returns null: not staff.
 */
export function roleFromClaims(claims: Record<string, any> | null | undefined): Role | null {
  const r = claims?.app_role ?? claims?.app_metadata?.app_role; // top-level once an access token hook issues it; app_metadata (set server-side) until then
  if (typeof r === 'string' && (ROLES as readonly string[]).includes(r)) return r as Role;
  return claims?.app_metadata?.role === 'admin' ? 'super_admin' : null;
}
