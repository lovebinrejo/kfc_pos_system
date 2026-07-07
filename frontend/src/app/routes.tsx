import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { Permission } from '@pos/shared';
import { RequireStaffAuth } from '@/staff/guards/RequireStaffAuth';
import { RequirePermission } from '@/staff/guards/RequirePermission';
import { StaffShell } from '@/staff/layout/StaffShell';
import StaffLoginPage from '@/staff/pages/StaffLoginPage';
import StaffPinLoginPage from '@/staff/pages/StaffPinLoginPage';
import DashboardPage from '@/staff/pages/DashboardPage';
import UsersPage from '@/staff/pages/UsersPage';
import ProductsPage from '@/staff/pages/ProductsPage';
import CategoriesPage from '@/staff/pages/CategoriesPage';
import ModifierGroupsPage from '@/staff/pages/ModifierGroupsPage';
import TaxGroupsPage from '@/staff/pages/TaxGroupsPage';
import TablesPage from '@/staff/pages/TablesPage';
import CashDeskPage from '@/staff/pages/CashDeskPage';
import POSPage from '@/staff/pages/POSPage';
import KDSPage from '@/staff/pages/KDSPage';
import IngredientsPage from '@/staff/pages/IngredientsPage';
import PurchasingPage from '@/staff/pages/PurchasingPage';
import StockAuditsPage from '@/staff/pages/StockAuditsPage';
import StockTransfersPage from '@/staff/pages/StockTransfersPage';
import DiscountsPage from '@/staff/pages/DiscountsPage';
import LoyaltyTiersPage from '@/staff/pages/LoyaltyTiersPage';
import GiftCardsPage from '@/staff/pages/GiftCardsPage';
import SegmentsPage from '@/staff/pages/SegmentsPage';
import CampaignsPage from '@/staff/pages/CampaignsPage';
import QuotationsPage from '@/staff/pages/QuotationsPage';
import ReturnsPage from '@/staff/pages/ReturnsPage';
import AttendancePage from '@/staff/pages/AttendancePage';
import ExpensesPage from '@/staff/pages/ExpensesPage';
import AccountingLedgerPage from '@/staff/pages/AccountingLedgerPage';
import BranchesPage from '@/staff/pages/BranchesPage';
import ReportsPage from '@/staff/pages/ReportsPage';
import FeedbackPage from '@/staff/pages/FeedbackPage';
import AuditLogPage from '@/staff/pages/AuditLogPage';
import TerminalsPage from '@/staff/pages/TerminalsPage';
import RolesPage from '@/staff/pages/RolesPage';
import DisplayBoardPage from '@/pages/DisplayBoardPage';
import CustomerLoginPage from '@/customer/pages/CustomerLoginPage';
import MenuPage from '@/customer/pages/MenuPage';
import LoyaltyPage from '@/customer/pages/LoyaltyPage';
import OffersPage from '@/customer/pages/OffersPage';
import OrderHistoryPage from '@/customer/pages/OrderHistoryPage';
import ProfilePage from '@/customer/pages/ProfilePage';
import { CustomerShell } from '@/customer/layout/CustomerShell';
import { RequireCustomerAuth } from '@/customer/guards/RequireCustomerAuth';

function RootRedirect() {
  const status = useAuthStore((s) => s.status);
  return <Navigate to={status === 'authenticated' ? '/staff/dashboard' : '/staff/login'} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route path="/staff/login" element={<StaffLoginPage />} />
      <Route path="/staff/pin-login" element={<StaffPinLoginPage />} />
      <Route
        path="/staff/dashboard"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <DashboardPage />
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/team"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.USER_MANAGE}>
                <UsersPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/products"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.PRODUCT_MANAGE}>
                <ProductsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/categories"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.PRODUCT_MANAGE}>
                <CategoriesPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/modifier-groups"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.PRODUCT_MANAGE}>
                <ModifierGroupsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/tax-groups"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.PRODUCT_MANAGE}>
                <TaxGroupsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/tables"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <TablesPage />
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/cash-desk"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <CashDeskPage />
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/pos"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.ORDER_CREATE}>
                <POSPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/kds"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.KDS_ACCESS}>
                <KDSPage />  
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/ingredients"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.INVENTORY_MANAGE}>
                <IngredientsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/purchasing"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.INVENTORY_MANAGE}>
                <PurchasingPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/stock-audits"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.INVENTORY_MANAGE}>
                <StockAuditsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/stock-transfers"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.INVENTORY_MANAGE}>
                <StockTransfersPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/discounts"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.DISCOUNT_MANAGE}>
                <DiscountsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/loyalty-tiers"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.DISCOUNT_MANAGE}>
                <LoyaltyTiersPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/gift-cards"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.DISCOUNT_MANAGE}>
                <GiftCardsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/segments"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.CAMPAIGN_MANAGE}>
                <SegmentsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/campaigns"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.CAMPAIGN_MANAGE}>
                <CampaignsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/quotations"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.ORDER_MANAGE}>
                <QuotationsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/returns"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.ORDER_MANAGE}>
                <ReturnsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/attendance"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <AttendancePage />
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route
        path="/staff/expenses"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.EXPENSE_MANAGE}>
                <ExpensesPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/accounting-ledger"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.REPORTS_VIEW}>
                <AccountingLedgerPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/branches"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.BRANCH_MANAGE}>
                <BranchesPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/reports"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.REPORTS_VIEW}>
                <ReportsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/feedback"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.REPORTS_VIEW}>
                <FeedbackPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/audit-log"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.REPORTS_VIEW}>
                <AuditLogPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/terminals"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.BRANCH_MANAGE}>
                <TerminalsPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />
      <Route
        path="/staff/roles"
        element={
          <RequireStaffAuth>
            <StaffShell>
              <RequirePermission permission={Permission.USER_MANAGE}>
                <RolesPage />
              </RequirePermission>
            </StaffShell>
          </RequireStaffAuth>
        }
      />

      <Route path="/order/login" element={<CustomerLoginPage />} />
      <Route
        path="/order/menu"
        element={
          <RequireCustomerAuth>
            <CustomerShell>
              <MenuPage />
            </CustomerShell>
          </RequireCustomerAuth>
        }
      />
      <Route
        path="/order/loyalty"
        element={
          <RequireCustomerAuth>
            <CustomerShell>
              <LoyaltyPage />
            </CustomerShell>
          </RequireCustomerAuth>
        }
      />
      <Route
        path="/order/offers"
        element={
          <RequireCustomerAuth>
            <CustomerShell>
              <OffersPage />
            </CustomerShell>
          </RequireCustomerAuth>
        }
      />
      <Route
        path="/order/history"
        element={
          <RequireCustomerAuth>
            <CustomerShell>
              <OrderHistoryPage />
            </CustomerShell>
          </RequireCustomerAuth>
        }
      />
      <Route
        path="/order/profile"
        element={
          <RequireCustomerAuth>
            <CustomerShell>
              <ProfilePage />
            </CustomerShell>
          </RequireCustomerAuth>
        }
      />

      <Route path="/display" element={<DisplayBoardPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
