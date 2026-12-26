// Same groups and order as the design's sidebar (Sidebar.dc.html).
export const GROUPS = [
  { label: 'Overview', items: [{ key: 'dashboard', label: 'Dashboard', icon: 'home' }, { key: 'reports', label: 'Reports', icon: 'receipt' }, { key: 'insights', label: 'Sales insights', icon: 'chart' }] },
  { label: 'Operations', items: [{ key: 'orders', label: 'Orders', icon: 'package' }, { key: 'riders', label: 'Delivery partners', icon: 'truck' }, { key: 'refunds', label: 'Refunds & returns', icon: 'rupee' }, { key: 'operations', label: 'Operations health', icon: 'pulse' }, { key: 'support', label: 'Support', icon: 'chat' }] },
  { label: 'Catalogue', items: [{ key: 'products', label: 'Products', icon: 'tag' }, { key: 'inventory', label: 'Inventory & stock', icon: 'grid' }] },
  { label: 'Growth', items: [{ key: 'customers', label: 'Customers', icon: 'user' }, { key: 'offers', label: 'Offers & coupons', icon: 'percent' }] },
  { label: 'Settings', items: [{ key: 'delivery', label: 'Delivery & service', icon: 'clock' }, { key: 'team', label: 'Team & roles', icon: 'shield' }] },
] as const;

type Item = { readonly key: SectionKey; readonly label: string; readonly icon: string };
export type SectionKey = (typeof GROUPS)[number]['items'][number]['key'];
export const SECTIONS: readonly Item[] = GROUPS.flatMap((g) => g.items as readonly Item[]);
