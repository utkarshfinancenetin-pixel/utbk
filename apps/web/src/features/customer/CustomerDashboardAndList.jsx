import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  ChevronRight,
  Clock,
  CreditCard,
  FileCheck2,
  FilePlus2,
  FolderLock,
  LifeBuoy,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime } from '@utkarsh/contracts';
import {
  ApplicationStatusTracker,
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  MetricCard,
  AccessibleModal,
  PageHeader,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useGetCustomerApplicationsQuery,
  useGetCustomerDashboardQuery,
  useGetCustomerPaymentsQuery,
  useGetMeQuery,
  useGetNotificationsQuery,
  useUpdateMeMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

function getResumeStep(app) {
  try {
    const saved = Number(window.localStorage.getItem(`uf_last_step_${app.id}`));
    if (saved >= 1 && saved <= 6) return saved;
  } catch {
    // ignore storage failure
  }
  const serverStep = Number(app.currentStep);
  if (serverStep >= 1 && serverStep <= 6) return serverStep;
  return 1;
}

export function CustomerDashboardPage() {
  const { data: meData, refetch: refetchMe } = useGetMeQuery();
  const [updateMe, { isLoading: savingProfile }] = useUpdateMeMutation();
  const { data, isLoading, isError, error, refetch } = useGetCustomerDashboardQuery();
  const { data: paymentsData } = useGetCustomerPaymentsQuery();
  const { data: notifData } = useGetNotificationsQuery({ limit: 4 });

  const user = meData?.data?.user;
  const needsProfileCompletion = Boolean(
    user &&
      (!user.mobile ||
        !user.fullName ||
        user.fullName.trim().toLowerCase() === 'applicant' ||
        user.fullName.trim().toLowerCase().startsWith('user '))
  );
  const [profileDismissed, setProfileDismissed] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileError, setProfileError] = useState('');

  const handleSaveBasicDetails = async (e) => {
    e.preventDefault();
    setProfileError('');
    const cleanName = (profileName || user?.fullName || '').trim();
    const digits = (profilePhone || user?.mobile || '').replace(/\D/g, '').slice(-10);
    if (cleanName.length < 2) {
      setProfileError('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setProfileError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    try {
      await updateMe({ fullName: cleanName, phone: digits }).unwrap();
      await refetchMe();
      setProfileDismissed(true);
    } catch (err) {
      setProfileError(getApiErrorMessage(err, 'Could not save details. Please try again.'));
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <LoadingSkeleton variant="cards" />
        <LoadingSkeleton variant="table" rows={3} />
      </div>
    );
  }
  if (isError) {
    return <ErrorState message={getApiErrorMessage(error, 'Unable to load customer dashboard')} onRetry={refetch} />;
  }

  const dash = data?.data;
  const apps = dash?.applications ?? [];
  const receipts = paymentsData?.data?.receipts ?? [];
  const notifications = notifData?.data?.items ?? [];
  const unreadCount = notifData?.data?.unreadCount ?? 0;

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <AccessibleModal
        isOpen={needsProfileCompletion && !profileDismissed}
        title="Complete Your Basic Details"
        onClose={() => setProfileDismissed(true)}
        size="sm"
      >
        <form onSubmit={handleSaveBasicDetails} style={{ display: 'grid', gap: 14 }}>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--uf-muted)', lineHeight: 1.5 }}>
            Add your full name and 10-digit mobile number so we can send OTP, WhatsApp status updates, and assist with your loan application.
          </p>
          {profileError && <ErrorState message={profileError} />}
          <FormField id="modalFullName" label="Full Name" required>
            <input
              id="modalFullName"
              className="form-input"
              placeholder="e.g. Amit Sharma"
              value={profileName || (user?.fullName && user.fullName.toLowerCase() !== 'applicant' ? user.fullName : '')}
              onChange={(e) => setProfileName(e.target.value)}
              required
            />
          </FormField>
          <FormField id="modalMobile" label="Mobile Number (10 digits)" required hint="Used for WhatsApp alerts & OTP verification">
            <input
              id="modalMobile"
              type="tel"
              className="form-input uf-tabular"
              placeholder="9876543210"
              maxLength={10}
              value={profilePhone || (user?.mobile ? user.mobile.replace(/\D/g, '').slice(-10) : '')}
              onChange={(e) => setProfilePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              required
            />
          </FormField>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setProfileDismissed(true)}>
              Later
            </button>
            <button type="submit" disabled={savingProfile} className="btn btn-secondary btn-sm">
              {savingProfile ? 'Saving...' : 'Save Details'}
            </button>
          </div>
        </form>
      </AccessibleModal>
      <PageHeader
        title={`Welcome, ${user?.fullName || 'Applicant'}`}
        subtitle="Track active loan applications, respond to verification queries, and review verified records."
        actions={
          <>
            <Link to="/customer/support" className="btn btn-outline btn-sm">
              <LifeBuoy size={15} /> Help &amp; Support
            </Link>
            <Link to="/customer/applications/new" className="btn btn-secondary btn-sm">
              <FilePlus2 size={15} /> Apply New Loan
            </Link>
          </>
        }
      />

      <div className="uf-kpi-grid">
        <MetricCard
          label="Active Applications"
          value={dash?.activeApplicationsCount ?? 0}
          hint="In draft, intake review, or lender handoff"
          icon={<FileCheck2 size={16} />}
          tone="blue"
        />
        <MetricCard
          label="Pending Actions"
          value={dash?.pendingActionsCount ?? 0}
          hint={(dash?.pendingActionsCount ?? 0) > 0 ? 'Requires completion or clarification' : 'All steps up to date'}
          icon={<Clock size={16} />}
          tone={(dash?.pendingActionsCount ?? 0) > 0 ? 'accent' : 'success'}
        />
        <MetricCard
          label="Payment Due"
          value="₹0"
          hint="Zero mandatory intermediary fee"
          icon={<CreditCard size={16} />}
          tone="success"
        />
        <MetricCard
          label="Unread Alerts"
          value={unreadCount}
          hint="Real-time status & support notices"
          icon={<Bell size={16} />}
          tone={unreadCount > 0 ? 'accent' : 'blue'}
        />
      </div>

      <div className="uf-dashboard-split">
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <SectionHeader
            title="Application Progress"
            subtitle="Resume saved drafts or inspect authorized lender tracking milestones."
            actions={
              apps.length > 0 ? (
                <Link to="/customer/applications" className="btn btn-outline btn-sm">
                  View All ({apps.length})
                </Link>
              ) : null
            }
          />

          {apps.length === 0 ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div
                className="uf-card"
                style={{
                  padding: '28px 24px',
                  borderTop: '3px solid var(--uf-orange)',
                  display: 'grid',
                  gap: 18,
                  justifyItems: 'center',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: 'var(--uf-orange-tint, #FFF4EB)',
                    color: 'var(--uf-orange)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Sparkles size={22} />
                </div>
                <div style={{ maxWidth: 420 }}>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--uf-navy)' }}>
                    Start Your Loan Application
                  </h3>
                  <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--uf-muted)', lineHeight: 1.55 }}>
                    Save progress across steps, resume anytime on desktop or mobile, and submit with zero mandatory intermediary fee.
                  </p>
                </div>
                <Link to="/customer/applications/new" className="btn btn-secondary">
                  <FilePlus2 size={15} /> Start Your First Application
                </Link>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 10,
                }}
              >
                {[
                  { step: '01', title: 'Save Draft', desc: 'Pick product, amount & tenure in under 2 min.' },
                  { step: '02', title: 'Intake Review', desc: 'Our desk verifies details & flags any gaps.' },
                  { step: '03', title: 'Lender Handoff', desc: 'Track status updates live with full privacy.' },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="uf-card"
                    style={{ padding: '14px 16px', display: 'grid', gap: 4 }}
                  >
                    <span className="uf-tabular" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--uf-orange)' }}>
                      STEP {item.step}
                    </span>
                    <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>{item.title}</strong>
                    <span style={{ fontSize: 12, color: 'var(--uf-muted)', lineHeight: 1.45 }}>{item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {apps.map((app) => {
                const isDraft = app.status === 'DRAFT';
                const needsDocs = app.status === 'DOCUMENTS_REQUIRED';
                const targetUrl = isDraft
                  ? `/customer/applications/${app.id}/edit/${getResumeStep(app)}`
                  : needsDocs
                    ? `/customer/applications/${app.id}/edit/5`
                    : `/customer/applications/${app.id}/track`;
                const actionLabel = isDraft
                  ? 'Continue Application'
                  : needsDocs
                    ? 'Upload Documents'
                    : 'View Tracking';

                return (
                  <div key={app.id} className="uf-card" style={{ display: 'grid', gap: 14 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: 12,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span
                            className="uf-tabular"
                            style={{ fontSize: 12, fontWeight: 700, color: 'var(--uf-orange)' }}
                          >
                            {app.referenceCode}
                          </span>
                          <StatusBadge status={app.status} label={app.displayInfo?.label} />
                        </div>
                        <h3 style={{ margin: '4px 0 2px', color: 'var(--uf-navy)', fontSize: 17 }}>
                          {app.productTitle}
                        </h3>
                        <p className="uf-tabular" style={{ margin: 0, fontSize: 13, color: 'var(--uf-muted)' }}>
                          Requested Amount: <strong>{formatInrFromPaise(app.requestedAmountPaise)}</strong> &bull; Next Owner:{' '}
                          {app.displayInfo?.nextActionOwner || 'APPLICANT'}
                        </p>
                      </div>

                      <Link to={targetUrl} className="btn btn-secondary btn-sm">
                        {actionLabel} <ArrowRight size={14} />
                      </Link>
                    </div>

                    {app.status === 'DRAFT' && (
                      <div style={{ display: 'grid', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--uf-muted)' }}>
                          <span>Form Completion</span>
                          <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>
                            {app.completenessPercent ?? 0}%
                          </strong>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: '#eef3f7', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.min(100, Math.max(8, app.completenessPercent ?? 0))}%`,
                              height: '100%',
                              background: 'var(--uf-orange)',
                            }}
                          />
                        </div>
                      </div>
                    )}

                    <ApplicationStatusTracker status={app.status} />

                    {app.status === 'DOCUMENTS_REQUIRED' && (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: 'var(--uf-warn-bg)',
                          color: 'var(--uf-warn-fg)',
                          fontSize: 12.5,
                          fontWeight: 600,
                        }}
                      >
                        Pending action requested: Please review the clarification request and submit updated details.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Account Readiness Rail */}
        <div style={{ display: 'grid', gap: 14, minWidth: 0, alignContent: 'start' }}>
          <SectionHeader
            title="Account &amp; Readiness"
            subtitle="Document handling, verified receipts, and updates."
          />

          <div className="uf-card" style={{ padding: 0, overflow: 'hidden' }}>
            <Link
              to="/customer/documents"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: '16px 18px',
                borderBottom: '1px solid var(--uf-border)',
                textDecoration: 'none',
                color: 'inherit',
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: 'var(--uf-blue-tint, #EBF2F8)',
                  color: 'var(--uf-blue)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <FolderLock size={17} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>Document Uploads</strong>
                  <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: '#EBF2F8', color: '#104D78', whiteSpace: 'nowrap' }}>
                    Upload Ready
                  </span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--uf-muted)', lineHeight: 1.45 }}>
                  Upload PAN, Aadhaar, bank statements &amp; required KYC files securely.
                </p>
              </div>
              <ChevronRight size={16} style={{ color: 'var(--uf-subtle)', marginTop: 2, flexShrink: 0 }} />
            </Link>

            <Link
              to="/customer/payments"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: '16px 18px',
                borderBottom: '1px solid var(--uf-border)',
                textDecoration: 'none',
                color: 'inherit',
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: '#ECFDF5',
                  color: '#065F46',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <CreditCard size={17} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>Payments &amp; Receipts</strong>
                  <span className="uf-tabular" style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: '#ECFDF5', color: '#065F46', whiteSpace: 'nowrap' }}>
                    {receipts.length > 0 ? `${receipts.length} Receipt${receipts.length > 1 ? 's' : ''}` : '₹0 Due'}
                  </span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--uf-muted)', lineHeight: 1.45 }}>
                  {receipts.length > 0
                    ? `${receipts.length} verified transaction receipt(s) recorded.`
                    : 'Zero advance or mandatory intermediary fee.'}
                </p>
              </div>
              <ChevronRight size={16} style={{ color: 'var(--uf-subtle)', marginTop: 2, flexShrink: 0 }} />
            </Link>

            <div style={{ padding: '16px 18px', display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: unreadCount > 0 ? 'var(--uf-orange-tint, #FFF4EB)' : '#F2F5F9',
                    color: unreadCount > 0 ? 'var(--uf-orange)' : 'var(--uf-muted)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Bell size={17} />
                </div>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>Recent Notifications</strong>
                  <Link to="/customer/notifications" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--uf-blue)' }}>
                    Inbox
                  </Link>
                </div>
              </div>
              {notifications.length === 0 ? (
                <p style={{ margin: 0, paddingLeft: 48, fontSize: 12.5, color: 'var(--uf-muted)', lineHeight: 1.45 }}>
                  Status milestones and ticket replies appear here in real time.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {notifications.slice(0, 3).map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--uf-border)',
                        background: n.readAt ? '#ffffff' : '#fffaf4',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--uf-navy)' }}>{n.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--uf-muted)', marginTop: 2 }}>{n.message}</div>
                      <div className="uf-tabular" style={{ fontSize: 11, color: 'var(--uf-subtle)', marginTop: 4 }}>
                        {formatIstDateTime(n.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              padding: '16px 18px',
              borderRadius: 12,
              background: 'linear-gradient(135deg, #102D4D 0%, #1B3F66 100%)',
              color: '#ffffff',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div>
              <strong style={{ fontSize: 14, color: '#ffffff' }}>Need Help or Grievance Support?</strong>
              <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'rgba(255,255,255,0.82)', lineHeight: 1.4 }}>
                Raise a free support ticket with full response history.
              </p>
            </div>
            <Link
              to="/customer/support"
              className="btn btn-sm"
              style={{
                background: '#EF8125',
                color: '#ffffff',
                border: 'none',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              <LifeBuoy size={14} /> Support
            </Link>
          </div>
        </div>
      </div>

      <div className="uf-banner-compliance">
        <ShieldCheck size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 6 }} />
        <strong>Customer Protection Notice:</strong> Submission or tracking of an application does NOT guarantee sanction or disbursement. Credit underwriting is conducted exclusively by authorized lending partners.
      </div>
    </div>
  );
}

export function CustomerApplicationsListPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { data, isLoading, isError, error, refetch } = useGetCustomerApplicationsQuery({ limit: 50 });

  const allItems = useMemo(() => data?.data?.items ?? [], [data?.data?.items]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((app) => {
      if (statusFilter && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.referenceCode.toLowerCase().includes(q) ||
        app.productTitle.toLowerCase().includes(q) ||
        app.status.toLowerCase().includes(q)
      );
    });
  }, [allItems, search, statusFilter]);

  const columns = [
    {
      key: 'reference',
      header: 'Application Ref',
      sortable: true,
      sortValue: (a) => a.referenceCode,
      render: (a) => (
        <div>
          <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>{a.referenceCode}</strong>
          <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{a.productTitle}</div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Requested Amount',
      sortable: true,
      sortValue: (a) => a.requestedAmountPaise,
      render: (a) => (
        <span className="uf-tabular" style={{ fontWeight: 600 }}>
          {formatInrFromPaise(a.requestedAmountPaise)}
        </span>
      ),
    },
    {
      key: 'progress',
      header: 'Progress',
      sortable: true,
      sortValue: (a) => a.completenessPercent ?? 0,
      render: (a) => (
        <div style={{ minWidth: 96 }}>
          <div className="uf-tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--uf-navy)', marginBottom: 4 }}>
            {a.completenessPercent ?? 0}%
          </div>
          <div style={{ height: 5, borderRadius: 999, background: '#eef3f7', overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.min(100, a.completenessPercent ?? 0)}%`,
                height: '100%',
                background: a.status === 'DRAFT' ? 'var(--uf-orange)' : 'var(--uf-blue)',
              }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (a) => a.status,
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: 'updated',
      header: 'Last Updated (IST)',
      sortable: true,
      sortValue: (a) => a.updatedAt,
      render: (a) => (
        <span className="uf-tabular" style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
          {formatIstDateTime(a.updatedAt)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (a) => {
        const isDraft = a.status === 'DRAFT';
        const needsDocs = a.status === 'DOCUMENTS_REQUIRED';
        const to = isDraft
          ? `/customer/applications/${a.id}/edit/${getResumeStep(a)}`
          : needsDocs
            ? `/customer/applications/${a.id}/edit/5`
            : `/customer/applications/${a.id}/track`;
        const label = isDraft
          ? 'Continue Application'
          : needsDocs
            ? 'Upload Documents'
            : 'Track';
        return (
          <Link to={to} className="btn btn-outline btn-sm">
            {label}
          </Link>
        );
      },
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="My Loan Applications"
        subtitle="Manage saved drafts, review submitted applications, and monitor lender milestones."
        actions={
          <Link to="/customer/applications/new" className="btn btn-secondary btn-sm">
            <FilePlus2 size={15} /> Apply New Loan
          </Link>
        }
      />

      <FilterBar>
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by reference or loan product..."
            ariaLabel="Search applications"
          />
        </div>
        <select
          aria-label="Filter applications by status"
          className="form-select"
          style={{ width: 'auto', minWidth: 180 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="INTAKE_REVIEW">Intake Review</option>
          <option value="DOCUMENTS_REQUIRED">Action Required</option>
          <option value="SENT_TO_LENDER">Sent to Lender</option>
          <option value="LENDER_CONFIRMED_APPROVED">Lender Confirmed Approved</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={4} />}
      {isError && (
        <ErrorState message={getApiErrorMessage(error, 'Unable to load applications')} onRetry={refetch} />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={filteredItems}
          rowKey={(a) => a.id}
          emptyTitle="No applications found"
          emptyDescription={
            search || statusFilter
              ? 'Adjust your search keyword or status filter.'
              : 'Create a new draft application to get started.'
          }
          emptyAction={
            <Link to="/customer/applications/new" className="btn btn-secondary btn-sm">
              Start New Application
            </Link>
          }
        />
      )}
    </div>
  );
}
