import React, { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Download,
  Eye,
  FileCheck2,
  LifeBuoy,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime } from '@utkarsh/contracts';
import {
  AccessibleModal,
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  SearchInput,
  SectionHeader,
  StatusBadge,
  DateRangePicker,
} from '@utkarsh/ui';
import { ADMIN_SETTINGS_LINKS } from '../../constants';
import { getApiErrorMessage } from '../../errors';
import {
  useCreateAdminProductMutation,
  useCreateAdminReportExportMutation,
  useGetAdminApplicationsQuery,
  useGetAdminCustomerDetailQuery,
  useGetAdminCustomersQuery,
  useGetAdminDashboardQuery,
  useGetAdminReportsQuery,
  useGetAdminSettingsOverviewQuery,
  useGetAdminTasksQuery,
  usePublishAdminFormVersionMutation,
  useRunAdminRetentionCleanupMutation,
  useUpdateAdminIntegrationMutation,
} from '../../api/baseApi';

function toUtcRangeIso(dateStr, endOfDay = false) {
  if (!dateStr) return undefined;
  return endOfDay ? `${dateStr}T23:59:59.999Z` : `${dateStr}T00:00:00.000Z`;
}

export function AdminDashboardPage() {
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [stateCode, setStateCode] = useState('');
  const [productSlug, setProductSlug] = useState('');

  const { data, isLoading, isError, error, refetch } = useGetAdminDashboardQuery({
    ...(dateRange.from ? { from: toUtcRangeIso(dateRange.from, false) } : {}),
    ...(dateRange.to ? { to: toUtcRangeIso(dateRange.to, true) } : {}),
    ...(stateCode ? { stateCode } : {}),
    ...(productSlug ? { productSlug } : {}),
  });

  const { data: recentAppsData } = useGetAdminApplicationsQuery({ limit: 6, offset: 0 });
  const { data: tasksData } = useGetAdminTasksQuery({ limit: 6, offset: 0 });

  if (isLoading) {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <LoadingSkeleton variant="cards" />
        <LoadingSkeleton variant="table" rows={5} />
      </div>
    );
  }
  if (isError || !data?.data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load executive overview analytics.')}
        onRetry={refetch}
      />
    );
  }

  const a = data.data;
  const k = a.kpis;
  const stateChartData = (a.leadsByState || []).map((s) => ({
    name: s.stateCode,
    label: `${s.stateName} (${s.stateCode})`,
    count: s.count,
  }));
  const productChartData = (a.applicationsByProduct || []).map((p) => ({
    name: p.productTitle,
    count: p.count,
  }));
  const funnelChartData = [
    { name: 'Captured', count: k.totalLeads, fill: '#102D4D' },
    { name: 'Assigned', count: k.assignedLeads + k.contactedUniqueLeads, fill: '#104D78' },
    { name: 'Contacted', count: k.contactedUniqueLeads, fill: '#0284C7' },
    { name: 'In Review', count: k.submittedApplications + k.lenderReviewCount, fill: '#EF8125' },
    { name: 'Approved', count: k.lenderConfirmedApproved, fill: '#059669' },
  ];
  const recentApps = recentAppsData?.data?.items ?? [];
  const operationalTasks = tasksData?.data?.items ?? [];
  const activeAppsTotal = (k.activeDraftApplications || 0) + (k.submittedApplications || 0) + (k.lenderReviewCount || 0);
  const pendingReviewCount = (k.documentsActionPending || 0) + (k.lenderReviewCount || 0);

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <PageHeader
        title="Executive Business Overview"
        subtitle={`Live operational aggregates (${a.timezone}) • Filtered by date, state, and loan product.`}
        actions={
          <Link to="/admin/reports" className="btn btn-outline btn-sm">
            <Download size={14} /> Audited Exports
          </Link>
        }
      />

      <FilterBar
        actions={
          (dateRange.from || dateRange.to || stateCode || productSlug) && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setDateRange({ from: '', to: '' });
                setStateCode('');
                setProductSlug('');
              }}
            >
              Reset Filters
            </button>
          )
        }
      >
        <DateRangePicker
          from={dateRange.from}
          to={dateRange.to}
          onChange={setDateRange}
        />
        <select
          aria-label="Filter dashboard by state"
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={stateCode}
          onChange={(e) => setStateCode(e.target.value)}
        >
          <option value="">All States</option>
          <option value="GJ">Gujarat (GJ)</option>
          <option value="UP">Uttar Pradesh (UP)</option>
          <option value="MH">Maharashtra (MH)</option>
          <option value="RJ">Rajasthan (RJ)</option>
          <option value="DL">Delhi (DL)</option>
        </select>
        <select
          aria-label="Filter dashboard by loan product"
          className="form-select"
          style={{ width: 'auto', minWidth: 170 }}
          value={productSlug}
          onChange={(e) => setProductSlug(e.target.value)}
        >
          <option value="">All Products</option>
          <option value="msme-loan">MSME Loan</option>
          <option value="personal-loan">Personal Loan</option>
          <option value="home-loan">Home Loan</option>
          <option value="business-loan">Business Loan</option>
        </select>
      </FilterBar>

      {/* Primary KPI Grid */}
      <motion.div
        className="uf-kpi-grid"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <MetricCard
          label="Total Leads"
          value={k.totalLeads}
          hint={`${k.newOrQueuedLeads} unassigned/queued • ${k.assignedLeads} assigned`}
          icon={<Users size={16} />}
          tone="blue"
        />
        <MetricCard
          label="Unassigned Queue"
          value={k.newOrQueuedLeads}
          hint={`${k.contactedUniqueLeads} contacted / progressed`}
          icon={<Clock size={16} />}
          tone={k.newOrQueuedLeads > 0 ? 'accent' : 'success'}
        />
        <MetricCard
          label="Active Applications"
          value={activeAppsTotal}
          hint={`${k.submittedApplications} submitted • ${k.activeDraftApplications} drafts`}
          icon={<FileCheck2 size={16} />}
          tone="blue"
        />
        <MetricCard
          label="Pending Reviews"
          value={pendingReviewCount}
          hint={`${k.documentsActionPending} info requested • ${k.lenderReviewCount} at lender`}
          icon={<Briefcase size={16} />}
          tone={pendingReviewCount > 0 ? 'accent' : 'success'}
        />
        <MetricCard
          label="Overdue Tasks"
          value={k.overdueTasks}
          hint="Follow-up callbacks requiring action"
          icon={<Clock size={16} />}
          tone={k.overdueTasks > 0 ? 'warn' : 'success'}
        />
        <MetricCard
          label="Open Support Tickets"
          value={k.openSupportTickets}
          hint="Customer helpdesk & SLA queue"
          icon={<LifeBuoy size={16} />}
          tone={k.openSupportTickets > 0 ? 'accent' : 'blue'}
        />
        <MetricCard
          label="Verified Lender Outcomes"
          value={`${k.lenderConfirmedApproved} / ${k.lenderConfirmedDeclined}`}
          hint="Confirmed Approved / Declined only"
          icon={<CheckCircle2 size={16} />}
          tone="success"
        />
        <MetricCard
          label="Verified Payments"
          value={formatInrFromPaise(k.verifiedPaymentsTotalPaise)}
          hint={`${k.verifiedPaymentsCount} verified transaction record(s)`}
          icon={<CreditCard size={16} />}
          tone="blue"
        />
      </motion.div>

      {/* State & Product Distribution + Lead Conversion Funnel (Recharts) */}
      <motion.div
        className="uf-two-col"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="uf-card" style={{ display: 'grid', gap: 16 }}>
          <SectionHeader title="Leads by State" subtitle="Regional concentration of captured enquiries." />
          {stateChartData.length === 0 ? (
            <EmptyState title="No regional leads matching filter" />
          ) : (
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stateChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#52677b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#52677b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(16, 77, 120, 0.06)' }}
                    contentStyle={{ borderRadius: 10, border: '1px solid #d9e3eb', boxShadow: '0 8px 24px rgba(16,45,77,0.08)', fontSize: 13 }}
                  />
                  <Bar dataKey="count" name="Leads" fill="#104D78" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--uf-border)', paddingTop: 14, display: 'grid', gap: 10 }}>
            <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>Loan-Type Distribution</strong>
            {productChartData.length === 0 ? (
              <span style={{ fontSize: 13, color: 'var(--uf-muted)' }}>No applications in selected filter.</span>
            ) : (
              <div style={{ width: '100%', height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={productChartData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: '#52677b', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fill: '#182c3d', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(239, 129, 37, 0.07)' }}
                      contentStyle={{ borderRadius: 10, border: '1px solid #d9e3eb', fontSize: 13 }}
                    />
                    <Bar dataKey="count" name="Applications" fill="#EF8125" radius={[0, 6, 6, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="uf-card" style={{ display: 'grid', gap: 16 }}>
          <SectionHeader
            title="Lead Conversion Funnel &amp; Channels"
            subtitle="Canonical pipeline stage totals and acquisition sources."
          />

          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#52677b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#52677b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(16, 45, 77, 0.05)' }}
                  contentStyle={{ borderRadius: 10, border: '1px solid #d9e3eb', boxShadow: '0 8px 24px rgba(16,45,77,0.08)', fontSize: 13 }}
                />
                <Bar dataKey="count" name="Count" radius={[6, 6, 0, 0]} maxBarSize={52}>
                  {funnelChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={{ borderTop: '1px solid var(--uf-border)', paddingTop: 14, display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>Leads by Acquisition Source</strong>
            {(a.leadsBySource || []).length === 0 ? (
              <span style={{ fontSize: 13, color: 'var(--uf-muted)' }}>No leads captured in selected filter.</span>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                {a.leadsBySource.map((src) => (
                  <div
                    key={src.source}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--uf-border)',
                      background: '#ffffff',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--uf-muted)' }}>{src.source}</div>
                    <div className="uf-tabular" style={{ fontSize: 18, fontWeight: 700, color: 'var(--uf-navy)' }}>
                      {src.count}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Recent Applications & Today's Operational Tasks */}
      <div className="uf-two-col">
        <div style={{ display: 'grid', gap: 10 }}>
          <SectionHeader
            title="Recent Applications"
            subtitle="Latest customer submissions & active drafts."
            actions={
              <Link to="/admin/applications" className="btn btn-outline btn-sm">
                View Queue
              </Link>
            }
          />
          <DataTable
            columns={[
              {
                key: 'ref',
                header: 'Reference',
                render: (app) => (
                  <div>
                    <strong className="uf-tabular">{app.referenceCode}</strong>
                    <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{app.customerName}</div>
                  </div>
                ),
              },
              {
                key: 'amount',
                header: 'Product / Amount',
                render: (app) => (
                  <div>
                    <div>{app.productTitle}</div>
                    <strong className="uf-tabular" style={{ fontSize: 12.5 }}>
                      {formatInrFromPaise(app.requestedAmountPaise)}
                    </strong>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (app) => <StatusBadge status={app.status} />,
              },
              {
                key: 'open',
                header: '',
                align: 'right',
                render: (app) => (
                  <Link to={`/admin/applications/${app.id}`} className="btn btn-outline btn-sm">
                    Open
                  </Link>
                ),
              },
            ]}
            rows={recentApps}
            rowKey={(app) => app.id}
            emptyTitle="No recent applications"
          />
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <SectionHeader
            title="Pending Operational Tasks"
            subtitle="Callbacks, document verifications, and scheduled follow-ups."
            actions={
              <Link to="/admin/tasks" className="btn btn-outline btn-sm">
                All Tasks
              </Link>
            }
          />
          <DataTable
            columns={[
              {
                key: 'title',
                header: 'Task',
                render: (t) => (
                  <div>
                    <strong>{t.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{t.assignedStaffName || 'Unassigned'}</div>
                  </div>
                ),
              },
              {
                key: 'dueAt',
                header: 'Due (IST)',
                render: (t) => (
                  <span className="uf-tabular" style={{ fontSize: 12.5 }}>
                    {formatIstDateTime(t.dueAt)}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (t) => <StatusBadge status={t.status} />,
              },
            ]}
            rows={operationalTasks}
            rowKey={(t) => t.id}
            emptyTitle="No pending operational tasks"
          />
        </div>
      </div>

      {/* Staff Capacity Table */}
      <div style={{ display: 'grid', gap: 10 }}>
        <SectionHeader
          title="Staff Daily Capacity &amp; Workload"
          subtitle="Real-time quota utilization across active operations officers."
          actions={
            <Link to="/admin/allocations" className="btn btn-outline btn-sm">
              Allocation Queue
            </Link>
          }
        />
        <DataTable
          columns={[
            {
              key: 'name',
              header: 'Staff Member',
              sortable: true,
              sortValue: (s) => s.fullName,
              render: (s) => <strong>{s.fullName}</strong>,
            },
            {
              key: 'availability',
              header: 'Availability',
              render: (s) => <StatusBadge status={s.availability} />,
            },
            {
              key: 'assigned',
              header: 'Daily Quota Utilization',
              render: (s) => {
                const pct = s.dailyQuota > 0 ? Math.min(100, Math.round((s.assignedToday / s.dailyQuota) * 100)) : 0;
                return (
                  <div style={{ minWidth: 150 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span className="uf-tabular"><strong>{s.assignedToday}</strong> / {s.dailyQuota}</span>
                      <span className="uf-tabular" style={{ color: 'var(--uf-muted)' }}>{pct}%</span>
                    </div>
                    <div className="uf-bar-track">
                      <div className={`uf-bar-fill ${pct >= 90 ? 'tone-accent' : ''}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'openTasks',
              header: 'Open Tasks',
              render: (s) => <span className="uf-tabular">{s.openTasks}</span>,
            },
          ]}
          rows={a.staffWorkload || []}
          rowKey={(s) => s.staffId}
          emptyTitle="No active staff profiles"
        />
      </div>
    </div>
  );
}

export function AdminCustomersPage() {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 25;
  const { data, isLoading, isError, error, refetch } = useGetAdminCustomersQuery({
    limit,
    offset,
    ...(search.trim() ? { search: search.trim() } : {}),
  });

  const items = data?.data?.items || [];
  const total = data?.meta?.pagination?.total ?? items.length;

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      sortable: true,
      sortValue: (c) => c.fullName,
      render: (c) => {
        const initials = String(c.fullName || 'U')
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('');
        return (
          <Link
            to={`/admin/customers/${c.id}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              textDecoration: 'none',
              color: 'var(--uf-navy)',
            }}
          >
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 999,
                background: 'var(--uf-blue-tint, #e8f1fb)',
                color: 'var(--uf-navy)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {initials}
            </span>
            <strong style={{ color: 'var(--uf-blue, #104d78)' }}>{c.fullName}</strong>
          </Link>
        );
      },
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (c) => (
        <div className="uf-tabular" style={{ display: 'grid', gap: 3, fontSize: 13 }}>
          {c.mobileMasked && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#0f172a' }}>
              <Phone size={13} style={{ color: 'var(--uf-muted)' }} /> {c.mobileMasked}
            </span>
          )}
          {c.emailMasked && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--uf-muted)' }}>
              <Mail size={13} style={{ color: 'var(--uf-muted)' }} /> {c.emailMasked}
            </span>
          )}
          {!c.mobileMasked && !c.emailMasked && <span style={{ color: 'var(--uf-muted)' }}>—</span>}
        </div>
      ),
    },
    {
      key: 'staff',
      header: 'Assigned Staff',
      render: (c) =>
        c.assignedStaffName ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '3px 9px',
              borderRadius: 999,
              background: '#ecfdf5',
              color: '#065f46',
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            <UserCheck size={13} /> {c.assignedStaffName}
          </span>
        ) : (
          <Link
            to="/admin/allocations"
            className="btn btn-outline btn-sm"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '3px 9px',
              fontSize: 12,
              color: '#9a3412',
              borderColor: '#fed7aa',
              background: '#fff7ed',
              textDecoration: 'none',
            }}
          >
            <UserPlus size={12} /> Assign Staff
          </Link>
        ),
    },
    {
      key: 'counts',
      header: 'Apps / Leads / Tickets',
      render: (c) => (
        <span className="uf-tabular" style={{ fontWeight: 600, color: 'var(--uf-navy)' }}>
          {c.applicationsCount} / {c.leadsCount} / {c.ticketsCount}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (c) => (
        <Link to={`/admin/customers/${c.id}`} className="btn btn-outline btn-sm">
          <Eye size={14} /> Inspect
        </Link>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Customer Directory"
        subtitle="Consolidated view of registered applicants, loan drafts, enquiries, and consent choices."
      />

      <FilterBar>
        <div style={{ minWidth: 240, flex: '1 1 280px' }}>
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setOffset(0);
            }}
            placeholder="Search customer name, phone, or email..."
            ariaLabel="Search customers"
          />
        </div>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Could not load customer directory.')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(c) => c.id}
          emptyTitle="No customers found"
          pagination={{ total, limit, offset, onOffsetChange: setOffset }}
        />
      )}
    </div>
  );
}

export function AdminCustomerDetailPage() {
  const { id } = useParams();
  const { data, isLoading, isError, error, refetch } = useGetAdminCustomerDetailQuery(id);

  if (isLoading) return <LoadingSkeleton variant="detail" rows={4} />;
  if (isError || !data?.data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Customer record not found.')}
        onRetry={refetch}
      />
    );
  }

  const { customer, applications, leads, tickets } = data.data;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title={customer.fullName}
        subtitle={`${customer.mobileMasked} • ${customer.emailMasked || 'No email'} • Preferred Language: ${customer.preferredLanguage}`}
        actions={
          <Link to="/admin/customers" className="btn btn-outline btn-sm">
            Back to Directory
          </Link>
        }
      />

      <div className="grid md-grid-3 gap-4">
        <div className="uf-card" style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
          <h3 style={{ margin: 0, fontSize: 15, color: 'var(--uf-navy)' }}>
            Applications ({applications.length})
          </h3>
          {applications.length === 0 ? (
            <EmptyState title="No applications" />
          ) : (
            applications.map((a) => (
              <div key={a.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--uf-border)', fontSize: 13 }}>
                <Link to={`/admin/applications/${a.id}`}>
                  <strong className="uf-tabular">{a.referenceCode}</strong>
                </Link>{' '}
                &bull; <StatusBadge status={a.status} />
                <div style={{ fontSize: 12, color: 'var(--uf-muted)', marginTop: 2 }}>{a.productTitle}</div>
              </div>
            ))
          )}
        </div>

        <div className="uf-card" style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
          <h3 style={{ margin: 0, fontSize: 15, color: 'var(--uf-navy)' }}>
            Linked Leads ({leads.length})
          </h3>
          {leads.length === 0 ? (
            <EmptyState title="No linked leads" />
          ) : (
            leads.map((l) => (
              <div key={l.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--uf-border)', fontSize: 13 }}>
                <Link to={`/admin/leads/${l.id}`}>
                  <strong className="uf-tabular">{l.referenceCode}</strong>
                </Link>{' '}
                &bull; {l.source} &bull; <StatusBadge status={l.status} />
              </div>
            ))
          )}
        </div>

        <div className="uf-card" style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
          <h3 style={{ margin: 0, fontSize: 15, color: 'var(--uf-navy)' }}>
            Support Tickets ({tickets.length})
          </h3>
          {tickets.length === 0 ? (
            <EmptyState title="No support tickets" />
          ) : (
            tickets.map((t) => (
              <div key={t.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--uf-border)', fontSize: 13 }}>
                <Link to={`/admin/support/${t.id}`}>
                  <strong className="uf-tabular">{t.referenceCode}</strong>
                </Link>{' '}
                &bull; <StatusBadge status={t.status} />
                <div style={{ fontSize: 12, color: 'var(--uf-muted)', marginTop: 2 }}>{t.subject}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const { data, isLoading, isError, error, refetch } = useGetAdminReportsQuery();
  const [createExport, { isLoading: exporting }] = useCreateAdminReportExportMutation();
  const [exportType, setExportType] = useState('LEADS');
  const [format, setFormat] = useState('CSV');
  const [latestFile, setLatestFile] = useState(null);

  if (isLoading) return <LoadingSkeleton variant="table" rows={5} />;
  if (isError) return <ErrorState message={getApiErrorMessage(error, 'Could not load reports.')} onRetry={refetch} />;
  const exportsList = data?.data?.exports || [];

  const handleExport = async () => {
    const res = await createExport({ exportType, format }).unwrap();
    const dl = res?.data;
    if (dl) {
      setLatestFile(dl);
      const blob = new Blob([dl.body], { type: dl.contentType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = dl.fileName;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Operational Reports &amp; Audited Exports"
        subtitle="CSV exports automatically neutralize formula injection (=, +, -, @) and mask sensitive phone digits."
      />

      <FilterBar>
        <select
          aria-label="Select dataset to export"
          className="form-select"
          style={{ width: 'auto', minWidth: 200 }}
          value={exportType}
          onChange={(e) => setExportType(e.target.value)}
        >
          <option value="LEADS">Leads CRM Export</option>
          <option value="APPLICATIONS">Applications Export</option>
          <option value="SUPPORT_TICKETS">Support Tickets Export</option>
          <option value="AUDIT_LOGS">Audit Logs Export</option>
        </select>
        <select
          aria-label="Select export format"
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          <option value="CSV">CSV (Formula-Safe)</option>
          <option value="JSON">JSON</option>
        </select>
        <button type="button" disabled={exporting} className="btn btn-secondary btn-sm" onClick={handleExport}>
          <Download size={14} /> {exporting ? 'Generating...' : 'Generate & Download Export'}
        </button>
      </FilterBar>

      {latestFile && (
        <div className="uf-banner-compliance">
          Generated <strong>{latestFile.fileName}</strong> ({latestFile.exportRecord?.rowCount} rows) and recorded in the security audit trail.
        </div>
      )}

      <SectionHeader title="Recent Export Audit History" />
      <DataTable
        columns={[
          { key: 'type', header: 'Export Dataset', render: (e) => <strong>{e.exportType}</strong> },
          { key: 'format', header: 'Format', render: (e) => <span className="uf-badge uf-badge-neutral">{e.format}</span> },
          { key: 'rows', header: 'Rows Exported', render: (e) => <span className="uf-tabular">{e.rowCount}</span> },
          { key: 'status', header: 'Status', render: (e) => <StatusBadge status={e.status} /> },
          { key: 'createdAt', header: 'Generated (IST)', render: (e) => <span className="uf-tabular">{formatIstDateTime(e.createdAt)}</span> },
        ]}
        rows={exportsList}
        rowKey={(e) => e.id}
        emptyTitle="No exports generated yet"
        emptyDescription="Generated CSV or JSON reports appear in this audit history."
      />
    </div>
  );
}

export function AdminSettingsPage() {
  const { pathname } = useLocation();
  const { data, isLoading, isError, error, refetch } = useGetAdminSettingsOverviewQuery();
  const [createProduct, { isLoading: savingProd }] = useCreateAdminProductMutation();
  const [publishForm, { isLoading: publishingForm }] = usePublishAdminFormVersionMutation();
  const [updateInt] = useUpdateAdminIntegrationMutation();
  const [runRetention, { isLoading: runningRet }] = useRunAdminRetentionCleanupMutation();

  const [newProd, setNewProd] = useState({
    slug: '',
    title: '',
    categoryValue: '',
    shortTag: '',
    minAmountPaise: 5000000,
    maxAmountPaise: 50000000,
    minTenureMonths: 12,
    maxTenureMonths: 60,
    rateSummary: '11.50% – 20.00% p.a.',
    aprSummary: '12.40% – 22.00% APR',
    processingFeeSummary: 'Up to 2.00% upon sanction',
    minCibilLabel: '650+ CIBIL Score',
  });
  const [formTarget, setFormTarget] = useState(null);
  const [formSteps, setFormSteps] = useState([
    { key: 'loan_request', title: 'Loan Request', required: true },
    { key: 'personal_contact', title: 'Personal & Contact Details', required: true },
    { key: 'address_geography', title: 'Address & Geography', required: true },
    { key: 'employment_financial', title: 'Employment / Business Details', required: true },
    { key: 'documents_review', title: 'Documents & Consent Review', required: true },
  ]);
  const [notice, setNotice] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const activeSection = useMemo(() => {
    if (pathname.includes('/forms')) return 'forms';
    if (pathname.includes('/locations')) return 'locations';
    if (pathname.includes('/integrations')) return 'integrations';
    if (pathname.includes('/security')) return 'security';
    if (pathname.includes('/compliance')) return 'compliance';
    return 'products';
  }, [pathname]);

  if (isLoading) return <LoadingSkeleton variant="detail" rows={5} />;
  if (isError || !data?.data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load governance settings.')}
        onRetry={refetch}
      />
    );
  }
  const s = data.data;

  const complianceGates = [
    {
      title: 'Regulatory Entity Role & Public Copy',
      detail: 'Confirm enquiry/facilitation, DSA, or regulated LSP/NBFC role and align marketing claims.',
      flag: null,
    },
    {
      title: 'Authorized Lender Agreements & KFS Policy',
      detail: 'Contracted lender partners, approved fee schedules, and borrower disclosures (/lender-disclosures).',
      flag: 'FEATURE_LENDER_HANDOFF',
    },
    {
      title: 'LSP Data Localization & Sensitive Documents',
      detail: 'Keep local borrower document uploads disabled until legal/partner approval and India-region bucket setup.',
      flag: 'FEATURE_SENSITIVE_DOCUMENTS',
    },
    {
      title: 'Intermediary Fee & Payment Routing Policy',
      detail: 'RBI Digital Lending Directions 2025: do not collect borrower intermediary fees.',
      flag: 'FEATURE_CUSTOMER_PAYMENT_COLLECTION',
    },
    {
      title: 'Production Communications (DLT SMS & Email)',
      detail: 'Requires DLT sender/template approval and verified SPF/DKIM/DMARC domain before enabling.',
      flag: 'FEATURE_REAL_SMS',
    },
  ];

  const getFlagEnabled = (flagKey) => {
    if (!flagKey) return false;
    return Boolean((s.featureFlags || []).find((f) => f.flagKey === flagKey)?.enabled);
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Platform Settings, Compliance Gates &amp; Governance"
        subtitle="Configure active loan products, versioned forms, integrations, compliance flags, and data retention."
      />

      <div className="uf-tabs" role="navigation" aria-label="Settings sections">
        {ADMIN_SETTINGS_LINKS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            className={`uf-tab-btn ${pathname === tab.to ? 'active' : ''}`}
            style={{ textDecoration: 'none' }}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {notice && <div className="uf-banner-compliance">{notice}</div>}
      {errMsg && <ErrorState message={errMsg} />}

      {activeSection === 'integrations' && (
        <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
          <SectionHeader
            title="External Adapter Status"
            subtitle="Manage sandbox vs active adapters for Meta Lead Ads, SMS, Email, Storage, Payments, and Google Sheets mirror."
          />
          {(s.integrations || []).map((i) => (
            <div
              key={i.provider}
              style={{
                padding: '10px 0',
                borderBottom: '1px solid var(--uf-border)',
                fontSize: 13,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong>{i.displayName}</strong>
                <div style={{ color: 'var(--uf-muted)' }}>Mode: {i.mode}</div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  setErrMsg('');
                  try {
                    await updateInt({ provider: i.provider, isEnabled: !i.isEnabled }).unwrap();
                    setNotice(`${i.provider} toggle updated.`);
                  } catch (err) {
                    setErrMsg(getApiErrorMessage(err, 'Integration update blocked by security gate.'));
                  }
                }}
              >
                {i.isEnabled ? 'Enabled (Disable)' : 'Disabled (Enable)'}
              </button>
            </div>
          ))}
        </div>
      )}

      {activeSection === 'security' && (
        <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
          <strong style={{ color: 'var(--uf-navy)', fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={16} /> Environment Security &amp; Feature Flags
          </strong>
          {(s.featureFlags || []).map((f) => (
            <div key={f.flagKey} style={{ padding: '8px 0', borderBottom: '1px solid var(--uf-border)', fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong>{f.flagKey}</strong>
                <StatusBadge status={f.enabled ? 'VERIFIED' : 'WITHDRAWN'} label={f.enabled ? 'ENABLED' : 'SAFE DISABLED'} />
              </div>
              <div style={{ color: 'var(--uf-muted)', marginTop: 2 }}>{f.description}</div>
            </div>
          ))}
          <div style={{ borderTop: '1px solid var(--uf-border)', paddingTop: 14, display: 'grid', gap: 10 }}>
            <strong style={{ color: 'var(--uf-navy)', fontSize: 14 }}>
              SDK Adapter Channels (SMS • Email • WhatsApp • S3)
            </strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              {[
                { name: 'AWS S3 Storage', sdk: '@aws-sdk/client-s3', env: 'DOCUMENT_STORAGE_PROVIDER=s3' },
                { name: 'Twilio SMS', sdk: 'twilio', env: 'SMS_PROVIDER=twilio' },
                { name: 'Resend Email', sdk: 'resend', env: 'EMAIL_PROVIDER=resend' },
                { name: 'Meta WhatsApp', sdk: 'Graph API v21.0', env: 'WHATSAPP_PROVIDER=meta' },
              ].map((ch) => (
                <div
                  key={ch.name}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--uf-border)',
                    background: 'var(--uf-surface-subtle)',
                    fontSize: 12.5,
                  }}
                >
                  <strong style={{ color: 'var(--uf-navy)', display: 'block' }}>{ch.name}</strong>
                  <div style={{ color: 'var(--uf-muted)', marginTop: 2 }}>SDK: <code>{ch.sdk}</code></div>
                  <div style={{ color: 'var(--uf-muted)', marginTop: 2 }}><code>{ch.env}</code></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeSection === 'compliance' && (
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          <SectionHeader
            title="RBI &amp; DPDP Compliance Release Gates"
            subtitle="Keep restricted production flags disabled until owner, legal counsel, and partner sign-offs are complete."
          />
          {complianceGates.map((gate) => {
            const isOn = getFlagEnabled(gate.flag);
            return (
              <div
                key={gate.title}
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--uf-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 260px' }}>
                  <strong style={{ color: 'var(--uf-navy)', fontSize: 14 }}>{gate.title}</strong>
                  <div style={{ fontSize: 13, color: 'var(--uf-muted)', marginTop: 2 }}>{gate.detail}</div>
                  {gate.flag && (
                    <code style={{ fontSize: 11.5, color: 'var(--uf-blue)', marginTop: 4, display: 'inline-block' }}>
                      {gate.flag}
                    </code>
                  )}
                </div>
                <StatusBadge
                  status={gate.flag ? (isOn ? 'VERIFIED' : 'WITHDRAWN') : 'OPEN'}
                  label={gate.flag ? (isOn ? 'ACTIVE' : 'SAFE GATED') : 'OWNER SIGN-OFF'}
                />
              </div>
            );
          })}
        </div>
      )}

      {activeSection === 'forms' && (
        <div className="uf-card" style={{ display: 'grid', gap: 16 }}>
          <SectionHeader
            title="Dynamic Application Form Versions"
            subtitle="Manage versioned multi-step schemas snapshotted into each customer application draft."
          />
          <DataTable
            columns={[
              {
                key: 'title',
                header: 'Product',
                render: (p) => (
                  <div>
                    <strong>{p.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{p.slug}</div>
                  </div>
                ),
              },
              {
                key: 'version',
                header: 'Current Version',
                render: (p) => <span className="uf-tabular">v{p.formVersion || 1}</span>,
              },
              {
                key: 'form',
                header: 'Status',
                render: (p) => <StatusBadge status={p.formStatus || 'PUBLISHED'} />,
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (p) => (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setErrMsg('');
                      setFormTarget(p);
                    }}
                  >
                    Publish New Version
                  </button>
                ),
              },
            ]}
            rows={s.products || []}
            rowKey={(p) => p.id}
          />
        </div>
      )}

      {activeSection === 'products' && (
        <div className="uf-card" style={{ display: 'grid', gap: 16 }}>
          <SectionHeader
            title="Active Loan Products &amp; Form Versions"
            subtitle="Published loan catalog thresholds synchronized with the customer wizard."
          />

          <DataTable
            columns={[
              {
                key: 'title',
                header: 'Product',
                render: (p) => (
                  <div>
                    <strong>{p.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{p.slug}</div>
                  </div>
                ),
              },
              {
                key: 'limits',
                header: 'Amount Range',
                render: (p) => (
                  <span className="uf-tabular">
                    {formatInrFromPaise(p.minAmountPaise)} – {formatInrFromPaise(p.maxAmountPaise)}
                  </span>
                ),
              },
              {
                key: 'tenure',
                header: 'Tenure',
                render: (p) => <span className="uf-tabular">{p.minTenureMonths}–{p.maxTenureMonths}m</span>,
              },
              { key: 'apr', header: 'APR Summary', render: (p) => p.aprSummary },
              {
                key: 'form',
                header: 'Form Version',
                render: (p) => <StatusBadge status={p.formStatus || 'PUBLISHED'} />,
              },
            ]}
            rows={s.products || []}
            rowKey={(p) => p.id}
          />

          <form
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: 10,
              borderTop: '1px solid var(--uf-border)',
              paddingTop: 14,
              alignItems: 'end',
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              setErrMsg('');
              try {
                await createProduct({
                  ...newProd,
                  minAmountPaise: Number(newProd.minAmountPaise),
                  maxAmountPaise: Number(newProd.maxAmountPaise),
                }).unwrap();
                setNotice(`Product "${newProd.title}" created with v1 PUBLISHED form schema.`);
                setNewProd((p) => ({ ...p, slug: '', title: '', categoryValue: '', shortTag: '' }));
              } catch (err) {
                setErrMsg(getApiErrorMessage(err, 'Unable to create product.'));
              }
            }}
          >
            <FormField id="npSlug" label="Slug" required>
              <input id="npSlug" className="form-input" required placeholder="e.g. gold-loan" value={newProd.slug} onChange={(e) => setNewProd((p) => ({ ...p, slug: e.target.value }))} />
            </FormField>
            <FormField id="npTitle" label="Title" required>
              <input id="npTitle" className="form-input" required placeholder="Gold Loan" value={newProd.title} onChange={(e) => setNewProd((p) => ({ ...p, title: e.target.value }))} />
            </FormField>
            <FormField id="npCat" label="Category" required>
              <input id="npCat" className="form-input" required placeholder="Secured" value={newProd.categoryValue} onChange={(e) => setNewProd((p) => ({ ...p, categoryValue: e.target.value }))} />
            </FormField>
            <FormField id="npTag" label="Short Tag" required>
              <input id="npTag" className="form-input" required placeholder="Quick Credit" value={newProd.shortTag} onChange={(e) => setNewProd((p) => ({ ...p, shortTag: e.target.value }))} />
            </FormField>
            <button type="submit" disabled={savingProd} className="btn btn-secondary btn-sm">
              Add Product
            </button>
          </form>
        </div>
      )}

      {activeSection === 'locations' && (
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          <SectionHeader
            title={`Serviceable Jurisdictions (${s.locations?.length || 0} States / UTs)`}
            subtitle="Regions enabled for cascading address selection across public enquiries and portal drafts."
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10 }}>
            {(s.locations || []).map((loc) => (
              <div
                key={loc.code}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--uf-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--uf-navy)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={13} /> {loc.name} ({loc.code})
                </span>
                <StatusBadge status={loc.isServiceable ? 'VERIFIED' : 'WITHDRAWN'} label={loc.isServiceable ? 'Active' : 'Paused'} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="uf-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <strong style={{ color: 'var(--uf-navy)', fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Database size={16} /> Retention &amp; Expired Token Cleanup Jobs
          </strong>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--uf-muted)' }}>
            Recent runs: {(s.retentionJobs || []).slice(0, 3).map((j) => `${j.jobType} (${j.affectedRows} purged)`).join(' • ') || 'None yet'}
          </p>
        </div>
        <button
          type="button"
          disabled={runningRet}
          className="btn btn-outline btn-sm"
          onClick={async () => {
            await runRetention().unwrap();
            setNotice('Retention cleanup completed and recorded.');
          }}
        >
          {runningRet ? 'Running...' : 'Run Retention Cleanup'}
        </button>
      </div>

      <AccessibleModal
        isOpen={Boolean(formTarget)}
        title={formTarget ? `Publish Form Version — ${formTarget.title}` : ''}
        onClose={() => setFormTarget(null)}
        size="lg"
      >
        {formTarget && (
          <form
            style={{ display: 'grid', gap: 14 }}
            onSubmit={async (e) => {
              e.preventDefault();
              setErrMsg('');
              try {
                await publishForm({
                  id: formTarget.id,
                  stepsSchema: { steps: formSteps },
                }).unwrap();
                setNotice(`New form version published for "${formTarget.title}".`);
                setFormTarget(null);
              } catch (err) {
                setErrMsg(getApiErrorMessage(err, 'Unable to publish form version.'));
              }
            }}
          >
            <p style={{ margin: 0, fontSize: 13, color: 'var(--uf-muted)' }}>
              Configure the steps included in the newly published version for <strong>{formTarget.title}</strong>. Existing drafts stay pinned to their snapshot version.
            </p>
            <div style={{ display: 'grid', gap: 8 }}>
              {formSteps.map((st, idx) => (
                <div
                  key={st.key}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr auto',
                    gap: 10,
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--uf-border)',
                  }}
                >
                  <div>
                    <input
                      className="form-input"
                      value={st.title}
                      required
                      aria-label={`Step title for ${st.key}`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormSteps((prev) => prev.map((item, i) => (i === idx ? { ...item, title: val } : item)));
                      }}
                    />
                    <code style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>{st.key}</code>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={st.required}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormSteps((prev) => prev.map((item, i) => (i === idx ? { ...item, required: checked } : item)));
                      }}
                    />
                    Required
                  </label>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setFormTarget(null)}>
                Cancel
              </button>
              <button type="submit" disabled={publishingForm} className="btn btn-secondary btn-sm">
                {publishingForm ? 'Publishing...' : 'Publish Version'}
              </button>
            </div>
          </form>
        )}
      </AccessibleModal>
    </div>
  );
}
