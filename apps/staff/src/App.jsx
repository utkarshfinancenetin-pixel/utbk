import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LoadingState } from '@utkarsh/ui';
import { PORTAL_ROLE_GROUPS, STAFF_NAV } from '../../web/src/constants';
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
const StaffDashboardPage = lazy(() =>
  import('../../web/src/features/staff/StaffWorkspacePages').then((m) => ({ default: m.StaffDashboardPage }))
);
const StaffLeadsPage = lazy(() =>
  import('../../web/src/features/staff/StaffWorkspacePages').then((m) => ({ default: m.StaffLeadsPage }))
);
const StaffTasksPage = lazy(() =>
  import('../../web/src/features/staff/StaffWorkspacePages').then((m) => ({ default: m.StaffTasksPage }))
);
const StaffSupportQueuePage = lazy(() =>
  import('../../web/src/features/support/StaffAdminSupportPages').then((m) => ({ default: m.StaffSupportQueuePage }))
);
const SupportTicketWorkspacePage = lazy(() =>
  import('../../web/src/features/support/StaffAdminSupportPages').then((m) => ({ default: m.SupportTicketWorkspacePage }))
);
const StaffProfilePage = lazy(() =>
  import('../../web/src/features/support/StaffAdminSupportPages').then((m) => ({ default: m.StaffProfilePage }))
);
const NotificationsPage = lazy(() =>
  import('../../web/src/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);

function App() {
  return (
    <Router>
      <Suspense fallback={<div style={{ padding: '3rem' }}><LoadingState message="Loading Staff Portal..." /></div>}>
        <Routes>
          <Route path="/auth" element={<AuthLayout variant="staff" />}>
            <Route index element={<Navigate to="login" replace />} />
            <Route
              path="login"
              element={
                <LoginPage
                  variant="staff"
                  postLoginRoute="/staff/dashboard"
                  portalTitle="Staff Portal"
                />
              }
            />
            <Route path="recover" element={<RecoverPage />} />
            <Route path="accept-invite" element={<AcceptInvitePage />} />
          </Route>

          <Route
            path="/staff"
            element={
              <RequirePortalAuth
                allowedRoles={PORTAL_ROLE_GROUPS.STAFF}
                portalBadge="Internal Operations"
                portalTitle="Staff Workspace"
                navItems={STAFF_NAV}
              />
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StaffDashboardPage />} />
            <Route path="leads" element={<StaffLeadsPage />} />
            <Route path="leads/:id" element={<StaffLeadsPage />} />
            <Route path="follow-ups" element={<StaffLeadsPage />} />
            <Route path="tasks" element={<StaffTasksPage />} />
            <Route path="support" element={<StaffSupportQueuePage />} />
            <Route path="support/:ticketId" element={<SupportTicketWorkspacePage mode="staff" />} />
            <Route path="profile" element={<StaffProfilePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="*" element={<Navigate to="/staff/dashboard" replace />} />
          </Route>

          <Route path="/" element={<Navigate to="/staff/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/staff/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
