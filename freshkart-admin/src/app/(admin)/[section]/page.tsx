import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ComponentType } from 'react';
import { CustomersView } from '@/features/customers/components/CustomersView';
import { DashboardView } from '@/features/dashboard/components/DashboardView';
import { DeliveryView } from '@/features/delivery/components/DeliveryView';
import { InventoryView } from '@/features/inventory/components/InventoryView';
import { OffersView } from '@/features/offers/components/OffersView';
import { OrdersView } from '@/features/orders/components/OrdersView';
import { ProductsView } from '@/features/products/components/ProductsView';
import { RefundsView } from '@/features/refunds/components/RefundsView';
import type { SectionKey } from '@/features/registry';
import { ReportsView } from '@/features/reports/components/ReportsView';
import { RidersView } from '@/features/riders/components/RidersView';
import { TeamView } from '@/features/team/components/TeamView';
import { requireStaff } from '@/lib/auth';
import { canOpen } from '@/lib/rbac';

const VIEWS: Record<SectionKey, ComponentType> = {
  dashboard: DashboardView, reports: ReportsView, orders: OrdersView, riders: RidersView, refunds: RefundsView,
  products: ProductsView, inventory: InventoryView, customers: CustomersView, offers: OffersView, delivery: DeliveryView, team: TeamView,
};

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const View = VIEWS[section as SectionKey];
  if (!View) notFound();
  // Hiding the sidebar link is not access control: check the role again here, on the server.
  const { role } = await requireStaff();
  if (!canOpen(role, section as SectionKey)) {
    return (
      <div className="grid place-items-center py-s6 text-center">
        <div className="max-w-sm">
          <h1 className="text-title-lg">You do not have access to this section</h1>
          <p className="mb-s2 mt-s1 text-body text-ink-muted">Your role cannot open it. Ask a super admin if you need it.</p>
          <Link href="/dashboard" className="fk-btn fk-btn--primary inline-flex no-underline">Go to dashboard</Link>
        </div>
      </div>
    );
  }
  return <View />;
}
