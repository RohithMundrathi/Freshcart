// Which staff roles (app_metadata.app_role) may call which admin functions. Mirrors PERMISSIONS in freshkart-admin/src/lib/rbac.ts.
export const STAFF = {
  orders: ['super_admin', 'operations'],
  products: ['super_admin', 'inventory'],
  offers: ['super_admin', 'operations'],
  support: ['super_admin', 'support'],
  refunds: ['super_admin', 'operations', 'support', 'finance'],
} as const;
export type StaffRole = string;

/** Largest single refund, in paise, for roles that have a ceiling. Roles missing here have none. */
export const REFUND_CEILING_PAISE: Record<string, number> = { operations: 50_000, support: 20_000 };
