import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { CUSTOMER_NAV, PORTAL_ROLE_GROUPS } from './constants';
import PublicLayout from './layouts/PublicLayout';
import AuthLayout from './layouts/AuthLayout';
import RequirePortalAuth from './features/auth/RequirePortalAuth';
import Home from './pages/Home';
import About from './pages/About';
import ApplyLoan from './pages/ApplyLoan';
import ThankYou from './pages/ThankYou';
import LoanDetails from './pages/LoanDetails';
import { LoansCatalogPage, LenderDisclosuresPage } from './features/public-site/PublicExtras';
import { LoadingState } from '@utkarsh/ui';
import './App.css';

const LoginPage = lazy(() =>
  import('./features/auth/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./features/auth/AuthPages').then((m) => ({ default: m.RegisterPage }))
);
const RecoverPage = lazy(() =>
  import('./features/auth/AuthPages').then((m) => ({ default: m.RecoverPage }))
);
const NotificationsPage = lazy(() =>
  import('./features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const CustomerDashboardPage = lazy(() =>
  import('./features/customer/CustomerDashboardAndList').then((m) => ({ default: m.CustomerDashboardPage }))
);
const CustomerApplicationsListPage = lazy(() =>
  import('./features/customer/CustomerDashboardAndList').then((m) => ({ default: m.CustomerApplicationsListPage }))
);
const NewCustomerApplicationPage = lazy(() =>
  import('./features/customer/CustomerApplicationWizard').then((m) => ({ default: m.NewCustomerApplicationPage }))
);
const CustomerApplicationWizardPage = lazy(() =>
  import('./features/customer/CustomerApplicationWizard').then((m) => ({ default: m.CustomerApplicationWizardPage }))
);
const CustomerApplicationTrackPage = lazy(() =>
  import('./features/customer/CustomerApplicationWizard').then((m) => ({ default: m.CustomerApplicationTrackPage }))
);
const CustomerSupportPage = lazy(() =>
  import('./features/support/CustomerSupportPages').then((m) => ({ default: m.CustomerSupportPage }))
);
const CustomerTicketDetailPage = lazy(() =>
  import('./features/support/CustomerSupportPages').then((m) => ({ default: m.CustomerTicketDetailPage }))
);
const CustomerProfilePage = lazy(() =>
  import('./features/privacy/PrivacyAndProfilePages').then((m) => ({ default: m.CustomerProfilePage }))
);
const CustomerPrivacyPage = lazy(() =>
  import('./features/privacy/PrivacyAndProfilePages').then((m) => ({ default: m.CustomerPrivacyPage }))
);
const CustomerPaymentsPage = lazy(() =>
  import('./features/payments/PaymentsPages').then((m) => ({ default: m.CustomerPaymentsPage }))
);
const CustomerDocumentsPage = lazy(() =>
  import('./features/payments/PaymentsPages').then((m) => ({ default: m.CustomerDocumentsPage }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <Suspense fallback={<div style={{ padding: '3rem' }}><LoadingState message="Loading view..." /></div>}>
        <Routes>
          {/* Customer Auth Layout (Web Domain) */}
          <Route path="/auth" element={<AuthLayout variant="customer" />}>
            <Route index element={<Navigate to="login" replace />} />
            <Route
              path="login"
              element={
                <LoginPage
                  variant="customer"
                  postLoginRoute="/customer/dashboard"
                  portalTitle="Utkarsh Portal"
                />
              }
            />
            <Route path="register" element={<RegisterPage />} />
            <Route
              path="verify"
              element={
                <LoginPage
                  variant="customer"
                  postLoginRoute="/customer/dashboard"
                  portalTitle="Utkarsh Portal"
                />
              }
            />
            <Route path="recover" element={<RecoverPage />} />
          </Route>

          {/* Customer Portal Layout (Web Domain) */}
          <Route
            path="/customer"
            element={
              <RequirePortalAuth
                allowedRoles={PORTAL_ROLE_GROUPS.CUSTOMER}
                portalBadge="Customer Portal"
                portalTitle="Loan Applications & Tracking"
                navItems={CUSTOMER_NAV}
              />
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<CustomerDashboardPage />} />
            <Route path="applications" element={<CustomerApplicationsListPage />} />
            <Route path="applications/new" element={<NewCustomerApplicationPage />} />
            <Route path="applications/:id/edit/:step" element={<CustomerApplicationWizardPage />} />
            <Route path="applications/:id/summary" element={<CustomerApplicationWizardPage />} />
            <Route path="applications/:id/track" element={<CustomerApplicationTrackPage />} />
            <Route path="documents" element={<CustomerDocumentsPage />} />
            <Route path="payments" element={<CustomerPaymentsPage />} />
            <Route path="support" element={<CustomerSupportPage />} />
            <Route path="support/:ticketId" element={<CustomerTicketDetailPage />} />
            <Route path="profile" element={<CustomerProfilePage />} />
            <Route path="privacy" element={<CustomerPrivacyPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="*" element={<Navigate to="/customer/dashboard" replace />} />
          </Route>

          {/* Preserved Public Website + SEO Aliases */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about-us" element={<About />} />
            <Route path="/about" element={<About />} />
            <Route path="/loans" element={<LoansCatalogPage />} />
            <Route path="/loans/:loanType" element={<LoanDetails />} />
            <Route path="/online-loan-apply" element={<ApplyLoan />} />
            <Route path="/apply" element={<ApplyLoan />} />
            <Route path="/thank-you" element={<ThankYou />} />
            <Route path="/lender-disclosures" element={<LenderDisclosuresPage />} />
            <Route path="/contact" element={<Navigate to="/contact-us" replace />} />
            <Route path="/help" element={<Navigate to="/contact-us" replace />} />
            <Route path="/grievance" element={<Navigate to="/contact-us" replace />} />
            <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
            <Route path="/terms" element={<Navigate to="/term-of-use" replace />} />
            <Route path="/:loanType" element={<LoanDetails />} />
          </Route>
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
