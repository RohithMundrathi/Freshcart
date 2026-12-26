'use client';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import type { ComponentType } from 'react';
import { CustomersView } from '@/features/customers/components/CustomersView';
import { DashboardView } from '@/features/dashboard/components/DashboardView';
import { DeliveryView } from '@/features/delivery/components/DeliveryView';
import { InsightsView } from '@/features/insights/components/InsightsView';
import { InventoryView } from '@/features/inventory/components/InventoryView';
import { OffersView } from '@/features/offers/components/OffersView';
import { OperationsView } from '@/features/operations/components/OperationsView';
import { OrdersView } from '@/features/orders/components/OrdersView';
import { ProductsView } from '@/features/products/components/ProductsView';
import { RefundsView } from '@/features/refunds/components/RefundsView';
import type { SectionKey } from '@/features/registry';
import { ReportsView } from '@/features/reports/components/ReportsView';
import { RidersView } from '@/features/riders/components/RidersView';
import { SupportView } from '@/features/support/components/SupportView';
import { TeamView } from '@/features/team/components/TeamView';
import { canOpen } from '@/lib/rbac';
import { useRole } from '@/ui/admin/RoleProvider';

const VIEWS: Record<SectionKey, ComponentType> = {
  dashboard: DashboardView, reports: ReportsView, insights: InsightsView, orders: OrdersView, riders: RidersView, refunds: RefundsView, operations: OperationsView, support: SupportView,
  products: ProductsView, inventory: InventoryView, customers: CustomersView, offers: OffersView, delivery: DeliveryView, team: TeamView,
};

/** One admin section. The role comes from StaffGate; hiding a section is UX only, RLS and the Edge Functions re-check. */
export function SectionView({ section }: { section: SectionKey }) {
  const role = useRole();
  const View = VIEWS[section];
  if (!canOpen(role, section)) {
    return (
      <EmptyState headingLevel={1} title="You do not have access to this section" description="Your role cannot open it. Ask a super admin if you need it."
        actions={<Button variant="primary" href="/dashboard/" label="Go to dashboard" />} />
    );
  }
  return <View />;
}
