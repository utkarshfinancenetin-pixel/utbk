import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LoadingState } from '@utkarsh/ui';
import { ADMIN_NAV, PORTAL_ROLE_GROUPS } from '../../web/src/constants';
import AuthLayout from '../../web/src/layouts/AuthLayout';
import RequirePortalAuth from '../../web/src/features/auth/RequirePortalAuth';
import '../../web/src/App.css';

const LoginPage = lazy(() =>
  import('../../web/src/features/auth/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const RecoverPage = lazy(() =>
  import('../../web/src/features/auth/AuthPages').then((m) => ({ default: m.RecoverPage }))
);
const AcceptInvitePage = lazy(() =>
  import('../../web/src/features/auth/AuthPages').then((m) => ({ default: m.AcceptInvitePage }))
);
const AdminDashboardPage = lazy(() =>
  import('../../web/src/features/admin/AdminDashboardReportsSettingsPages').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminLeadsPage = lazy(() =>
  import('../../web/src/features/admin/AdminLeadsPage').then((m) => ({ default: m.AdminLeadsPage }))
);
const AdminCustomersPage = lazy(() =>
  import('../../web/src/features/admin/AdminDashboardReportsSettingsPages').then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminCustomerDetailPage = lazy(() =>
  import('../../web/src/features/admin/AdminDashboardReportsSettingsPages').then((m) => ({ default: m.AdminCustomerDetailPage }))
);
const AdminApplicationsPage = lazy(() =>
  import('../../web/src/features/admin/AdminApplicationsPages').then((m) => ({ default: m.AdminApplicationsPage }))
);
const AdminApplicationReviewPage = lazy(() =>
  import('../../web/src/features/admin/AdminApplicationsPages').then((m) => ({ default: m.AdminApplicationReviewPage }))
);
const AdminDocumentsPage = lazy(() =>
  import('../../web/src/features/payments/PaymentsPages').then((m) => ({ default: m.AdminDocumentsPage }))
);
const AdminStaffPage = lazy(() =>
  import('../../web/src/features/admin/AdminStaffAllocationPages').then((m) => ({ default: m.AdminStaffPage }))
);
const AdminRolesPage = lazy(() =>
  import('../../web/src/features/admin/AdminStaffAllocationPages').then((m) => ({ default: m.AdminRolesPage }))
);
const AdminAllocationsPage = lazy(() =>
  import('../../web/src/features/admin/AdminStaffAllocationPages').then((m) => ({ default: m.AdminAllocationsPage }))
);
const AdminTasksPage = lazy(() =>
  import('../../web/src/features/admin/AdminStaffAllocationPages').then((m) => ({ default: m.AdminTasksPage }))
);
const AdminPaymentsPage = lazy(() =>
  import('../../web/src/features/payments/PaymentsPages').then((m) => ({ default: m.AdminPaymentsPage }))
);
const AdminSupportQueuePage = lazy(() =>
  import('../../web/src/features/support/StaffAdminSupportPages').then((m) => ({ default: m.AdminSupportQueuePage }))
);
const SupportTicketWorkspacePage = lazy(() =>
  import('../../web/src/features/support/StaffAdminSupportPages').then((m) => ({ default: m.SupportTicketWorkspacePage }))
);
const AdminReportsPage = lazy(() =>
  import('../../web/src/features/admin/AdminDashboardReportsSettingsPages').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('../../web/src/features/admin/AdminDashboardReportsSettingsPages').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminCommunicationsPage = lazy(() =>
  import('../../web/src/features/privacy/PrivacyAndProfilePages').then((m) => ({ default: m.AdminCommunicationsPage }))
);
const AdminConsentsPrivacyPage = lazy(() =>
  import('../../web/src/features/privacy/PrivacyAndProfilePages').then((m) => ({ default: m.AdminConsentsPrivacyPage }))
);
const AdminAuditPage = lazy(() =>
  import('../../web/src/features/admin/AdminAuditPage').then((m) => ({ default: m.AdminAuditPage }))
);
const NotificationsPage = lazy(() =>
  import('../../web/src/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const ProfileView = lazy(() =>
  import('../../web/src/features/profile/ProfileView').then((m) => ({ default: m.ProfileView }))
);

function App() {
  return (
    <Router>
      <Suspense fallback={<div style={{ padding: '3rem' }}><LoadingState message="Loading Admin Portal..." /></div>}>
        <Routes>
          <Route path="/auth" element={<AuthLayout variant="admin" />}>
            <Route index element={<Navigate to="login" replace />} />
            <Route
              path="login"
              element={
                <LoginPage
                  variant="admin"
                  postLoginRoute="/admin/dashboard"
                  portalTitle="Admin Portal"
                />
              }
            />
            <Route path="recover" element={<RecoverPage />} />
            <Route path="accept-invite" element={<AcceptInvitePage />} />
          </Route>

          <Route
            path="/admin"
            element={
              <RequirePortalAuth
                allowedRoles={PORTAL_ROLE_GROUPS.ADMIN}
                portalBadge="Central Control"
                portalTitle="Admin & Compliance Portal"
                navItems={ADMIN_NAV}
              />
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="leads" element={<AdminLeadsPage />} />
            <Route path="leads/:id" element={<AdminLeadsPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="customers/:id" element={<AdminCustomerDetailPage />} />
            <Route path="applications" element={<AdminApplicationsPage />} />
            <Route path="applications/:id" element={<AdminApplicationReviewPage />} />
            <Route path="documents" element={<AdminDocumentsPage />} />
            <Route path="staff" element={<AdminStaffPage />} />
            <Route path="staff/:id" element={<AdminStaffPage />} />
            <Route path="roles" element={<AdminRolesPage />} />
            <Route path="allocations" element={<AdminAllocationsPage />} />
            <Route path="tasks" element={<AdminTasksPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="support" element={<AdminSupportQueuePage />} />
            <Route path="support/:ticketId" element={<SupportTicketWorkspacePage mode="admin" />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="profile" element={<ProfileView variant="admin" />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings/products" element={<AdminSettingsPage />} />
            <Route path="settings/forms" element={<AdminSettingsPage />} />
            <Route path="settings/locations" element={<AdminSettingsPage />} />
            <Route path="settings/integrations" element={<AdminSettingsPage />} />
            <Route path="settings/security" element={<AdminSettingsPage />} />
            <Route path="settings/compliance" element={<AdminSettingsPage />} />
            <Route path="settings/communications" element={<AdminCommunicationsPage />} />
            <Route path="settings/consents" element={<AdminConsentsPrivacyPage />} />
            <Route path="settings/audit" element={<AdminAuditPage />} />
            <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
          </Route>

          <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
