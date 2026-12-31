import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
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
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  LifeBuoy,
  PhoneCall,
  Plus,
  Users,
} from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime } from '@utkarsh/contracts';
import {
  AccessibleModal,
  ActivityTimeline,
  DataTable,
  DateTimePicker,
  DetailDrawer,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useCreateStaffTaskMutation,
  useGetStaffDashboardQuery,
  useGetStaffLeadDetailQuery,
  useGetStaffLeadsQuery,
  useGetStaffSupportTicketsQuery,
  useGetStaffTasksQuery,
  useLogStaffContactAttemptMutation,
  useUpdateStaffTaskMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

export function StaffDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useGetStaffDashboardQuery();
  const { data: leadsData } = useGetStaffLeadsQuery({ limit: 8 });
  const { data: ticketsData } = useGetStaffSupportTicketsQuery({ limit: 8 });

  if (isLoading) {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <LoadingSkeleton variant="cards" />
        <LoadingSkeleton variant="table" rows={4} />
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Unable to load staff workspace')}
        onRetry={refetch}
      />
    );
  }

  const kpis = data?.data?.kpis;
  const tasks = data?.data?.tasks ?? [];
  const leads = leadsData?.data?.items ?? [];
  const openTickets = (ticketsData?.data?.items ?? []).filter(
    (t) => !['RESOLVED', 'CLOSED'].includes(t.status)
  );
  const completedTasksCount = tasks.filter((t) => t.status === 'DONE' || t.status === 'COMPLETED').length;

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <PageHeader
        title="My Staff Workspace"
        subtitle="Daily call queue, scheduled follow-ups, assigned tasks, and customer ticket handoffs."
        actions={
          <>
            <Link to="/staff/tasks" className="btn btn-outline btn-sm">
              <CalendarClock size={14} /> Daily Tasks
            </Link>
            <Link to="/staff/leads" className="btn btn-secondary btn-sm">
              <PhoneCall size={14} /> Open Call Queue
            </Link>
          </>
        }
      />

      <div className="uf-kpi-grid">
        <MetricCard
          label="Assigned Today"
          value={kpis?.assignedToday ?? 0}
          hint="Leads routed to your desk"
          icon={<Users size={16} />}
          tone="blue"
        />
        <MetricCard
          label="Pending / Follow-Ups"
          value={kpis?.pendingFollowUps ?? 0}
          hint={`${kpis?.contactedCount ?? 0} contacted today`}
          icon={<PhoneCall size={16} />}
          tone="accent"
        />
        <MetricCard
          label="Due / Overdue Tasks"
          value={kpis?.dueOrOverdueTasks ?? 0}
          hint={`${completedTasksCount} completed recently`}
          icon={<Clock size={16} />}
          tone={(kpis?.dueOrOverdueTasks ?? 0) > 0 ? 'warn' : 'success'}
        />
        <MetricCard
          label="Open Support Tickets"
          value={openTickets.length}
          hint="Assigned or active tickets"
          icon={<LifeBuoy size={16} />}
          tone={openTickets.length > 0 ? 'accent' : 'blue'}
        />
      </div>

      {/* Daily Quota & Workload Breakdown Chart */}
      <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <SectionHeader
            title="Daily Quota &amp; Workload Breakdown"
            subtitle="Live snapshot of your assigned leads, follow-ups, tasks, and support queue."
          />
          <span className="uf-badge uf-badge-info uf-tabular">
            {kpis?.assignedToday ?? 0} / {kpis?.dailyQuota ?? 10} Daily Quota
          </span>
        </div>
        <div style={{ width: '100%', height: 190 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={[
                { name: 'Assigned', count: kpis?.assignedToday ?? 0, fill: '#102D4D' },
                { name: 'Contacted', count: kpis?.contactedCount ?? 0, fill: '#104D78' },
                { name: 'Follow-Ups', count: kpis?.pendingFollowUps ?? 0, fill: '#EF8125' },
                { name: 'Due Tasks', count: kpis?.dueOrOverdueTasks ?? 0, fill: '#D97706' },
                { name: 'Tickets', count: openTickets.length, fill: '#0284C7' },
              ]}
              margin={{ top: 6, right: 12, left: -18, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#52677b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#52677b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: 'rgba(16, 77, 120, 0.06)' }}
                contentStyle={{ borderRadius: 10, border: '1px solid #d9e3eb', fontSize: 13 }}
              />
              <Bar dataKey="count" name="Count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                <Cell fill="#102D4D" />
                <Cell fill="#104D78" />
                <Cell fill="#EF8125" />
                <Cell fill="#D97706" />
                <Cell fill="#0284C7" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="uf-two-col">
        <div style={{ display: 'grid', gap: 10 }}>
          <SectionHeader
            title="Priority Assigned Leads"
            subtitle="Click a lead to record call outcome and schedule next follow-up."
            actions={
              <Link to="/staff/leads" className="btn btn-outline btn-sm">
                Full Queue
              </Link>
            }
          />
          <DataTable
            columns={[
              {
                key: 'lead',
                header: 'Applicant',
                render: (l) => (
                  <div>
                    <strong>{l.fullName}</strong>
                    <div className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
                      {l.referenceCode} &bull; {l.productName || l.productSlug || 'Loan'}
                    </div>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (l) => <StatusBadge status={l.status} />,
              },
              {
                key: 'action',
                header: '',
                align: 'right',
                render: (l) => (
                  <Link to={`/staff/leads/${l.id}`} className="btn btn-outline btn-sm">
                    Call <ArrowRight size={13} />
                  </Link>
                ),
              },
            ]}
            rows={leads}
            rowKey={(l) => l.id}
            emptyTitle="No assigned leads yet"
            emptyDescription="Leads allocated to you will appear here automatically."
          />
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <SectionHeader
            title="Upcoming Tasks"
            subtitle="Scheduled customer callbacks and follow-up actions."
            actions={
              <Link to="/staff/tasks" className="btn btn-outline btn-sm">
                Manage Tasks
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
                    <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{t.taskType}</div>
                  </div>
                ),
              },
              {
                key: 'dueAt',
                header: 'Due (IST)',
                render: (t) => <span className="uf-tabular">{formatIstDateTime(t.dueAt)}</span>,
              },
              {
                key: 'status',
                header: 'Status',
                render: (t) => <StatusBadge status={t.status} />,
              },
            ]}
            rows={tasks}
            rowKey={(t) => t.id}
            emptyTitle="No tasks assigned"
            emptyDescription="Follow-up reminders and operational tasks will appear here."
          />
        </div>
      </div>
    </div>
  );
}

export function StaffLeadsPage() {
  const { id: routeLeadId } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isFollowUpsView = pathname.includes('/follow-ups');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(isFollowUpsView ? 'FOLLOW_UP_SCHEDULED' : '');

  const { data, isLoading, isError, error, refetch } = useGetStaffLeadsQuery({ limit: 50 });
  const leads = useMemo(() => data?.data?.items ?? [], [data?.data?.items]);

  const [selectedLeadId, setSelectedLeadId] = useState(routeLeadId || null);
  React.useEffect(() => {
    if (routeLeadId) setSelectedLeadId(routeLeadId);
  }, [routeLeadId]);

  const activeLeadSummary = leads.find((l) => l.id === selectedLeadId) || null;
  const detailQuery = useGetStaffLeadDetailQuery(selectedLeadId, { skip: !selectedLeadId });
  const [logContact, { isLoading: saving }] = useLogStaffContactAttemptMutation();
  const [createTask] = useCreateStaffTaskMutation();

  const [disposition, setDisposition] = useState('REACHED');
  const [notes, setNotes] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.referenceCode.toLowerCase().includes(q) ||
        (l.productName || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, statusFilter]);

  const submitDisposition = async (advanceNext = false) => {
    if (!selectedLeadId) return;
    setErrorMsg('');
    setSavedNotice('');
    try {
      await logContact({
        id: selectedLeadId,
        disposition,
        notes: notes.trim() || undefined,
        nextFollowUpAt: nextFollowUp ? new Date(nextFollowUp).toISOString() : null,
      }).unwrap();
      setNotes('');
      setNextFollowUp('');
      setSavedNotice('Call outcome recorded.');

      if (advanceNext && filteredLeads.length > 1) {
        const idx = filteredLeads.findIndex((l) => l.id === selectedLeadId);
        const nextLead = filteredLeads[(idx + 1) % filteredLeads.length];
        if (nextLead && nextLead.id !== selectedLeadId) {
          setSelectedLeadId(nextLead.id);
          return;
        }
      }
      if (!advanceNext) {
        setSelectedLeadId(null);
        if (routeLeadId) navigate('/staff/leads');
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to record call attempt'));
    }
  };

  const leadDetail = detailQuery.data?.data?.lead;

  const columns = [
    {
      key: 'ref',
      header: 'Reference',
      sortable: true,
      sortValue: (l) => l.referenceCode,
      render: (l) => <strong className="uf-tabular">{l.referenceCode}</strong>,
    },
    {
      key: 'applicant',
      header: 'Applicant & Contact',
      sortable: true,
      sortValue: (l) => l.fullName,
      render: (l) => (
        <div>
          <strong>{l.fullName}</strong>
          <div className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
            {l.phoneMasked} &bull; {l.source}
          </div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product & Amount',
      sortable: true,
      sortValue: (l) => l.requestedAmountPaise || 0,
      render: (l) => (
        <div>
          <div>{l.productName || '—'}</div>
          <strong className="uf-tabular" style={{ fontSize: 12.5 }}>
            {l.requestedAmountPaise ? formatInrFromPaise(l.requestedAmountPaise) : '—'}
          </strong>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (l) => l.status,
      render: (l) => <StatusBadge status={l.status} />,
    },
    {
      key: 'followUp',
      header: 'Next Follow-Up (IST)',
      render: (l) => (
        <span className="uf-tabular" style={{ fontSize: 12.5 }}>
          {l.nextFollowUpAt ? formatIstDateTime(l.nextFollowUpAt) : 'Not scheduled'}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Workspace',
      align: 'right',
      render: (l) => (
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => {
            setErrorMsg('');
            setSavedNotice('');
            setSelectedLeadId(l.id);
          }}
        >
          <PhoneCall size={14} /> Open &amp; Call
        </button>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title={isFollowUpsView ? 'Scheduled Follow-Ups Queue' : 'My Assigned Leads Workspace'}
        subtitle="Rapidly review applicant details, log call dispositions, schedule follow-ups, and step through leads."
      />

      <FilterBar>
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search lead name, reference, or loan type..."
            ariaLabel="Search assigned leads"
          />
        </div>
        <select
          aria-label="Filter leads by stage"
          className="form-select"
          style={{ width: 'auto', minWidth: 190 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Assigned Leads</option>
          <option value="ASSIGNED">Newly Assigned</option>
          <option value="CONTACT_ATTEMPTED">Contact Attempted</option>
          <option value="CONTACTED">Contacted</option>
          <option value="FOLLOW_UP_SCHEDULED">Follow-Up Scheduled</option>
          <option value="INTERESTED">Interested</option>
        </select>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load assigned leads')}
          onRetry={refetch}
        />
      )}

      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={filteredLeads}
          rowKey={(l) => l.id}
          emptyTitle="No leads matching filter"
          emptyDescription="Only leads explicitly assigned to you appear here."
        />
      )}

      <DetailDrawer
        open={Boolean(selectedLeadId)}
        title={activeLeadSummary ? `Lead ${activeLeadSummary.referenceCode}` : 'Lead Workspace'}
        subtitle={
          leadDetail
            ? `${leadDetail.fullName} • ${leadDetail.phoneFull || leadDetail.phoneMasked}`
            : activeLeadSummary?.fullName
        }
        onClose={() => {
          setSelectedLeadId(null);
          if (routeLeadId) navigate('/staff/leads');
        }}
      >
        {savedNotice && <div className="uf-banner-compliance">{savedNotice}</div>}
        {errorMsg && <ErrorState message={errorMsg} />}

        {(leadDetail || activeLeadSummary) && (
          <div
            style={{
              padding: 12,
              borderRadius: 8,
              background: 'var(--uf-bg)',
              border: '1px solid var(--uf-border)',
              display: 'grid',
              gap: 6,
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{(leadDetail || activeLeadSummary).fullName}</strong>
              <StatusBadge status={(leadDetail || activeLeadSummary).status} />
            </div>
            <div className="uf-tabular">
              <strong>Phone:</strong> {leadDetail?.phoneFull || activeLeadSummary?.phoneMasked}
            </div>
            <div>
              <strong>Product / Amount:</strong> {(leadDetail || activeLeadSummary).productName || 'Unspecified'} &bull;{' '}
              <span className="uf-tabular">
                {(leadDetail || activeLeadSummary).requestedAmountPaise
                  ? formatInrFromPaise((leadDetail || activeLeadSummary).requestedAmountPaise)
                  : '—'}
              </span>
            </div>
            <div>
              <strong>Source:</strong> {(leadDetail || activeLeadSummary).source}
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitDisposition(false);
          }}
          style={{ display: 'grid', gap: 10 }}
        >
          <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>Record Call Disposition</strong>
          <FormField id="dispSelect" label="Call Outcome" required>
            <select id="dispSelect" className="form-select" value={disposition} onChange={(e) => setDisposition(e.target.value)}>
              <option value="REACHED">Reached / Spoken</option>
              <option value="CALLBACK_REQUESTED">Callback Requested</option>
              <option value="NOT_REACHED">Not Reached / No Answer</option>
              <option value="NOT_INTERESTED">Not Interested</option>
              <option value="WRONG_NUMBER">Wrong Number</option>
              <option value="OPT_OUT">Customer Opt-Out (DNC)</option>
            </select>
          </FormField>

          <FormField id="dispNext" label="Schedule Next Follow-Up (Optional)">
            <DateTimePicker
              id="dispNext"
              value={nextFollowUp}
              onChange={setNextFollowUp}
              placeholder="Pick follow-up date & time"
              ariaLabel="Schedule next follow-up"
            />
          </FormField>

          <FormField id="dispNotes" label="Notes">
            <textarea
              id="dispNotes"
              rows={3}
              className="form-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summary of conversation..."
            />
          </FormField>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" disabled={saving} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
              {saving ? 'Saving...' : 'Save Contact Attempt'}
            </button>
            {filteredLeads.length > 1 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitDisposition(true)}
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
              >
                Save &amp; Next Lead <ArrowRight size={14} />
              </button>
            )}
          </div>
        </form>

        {/* Quick Task Creator inside Lead Drawer */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (quickTaskTitle.trim().length < 3 || !selectedLeadId) return;
            await createTask({
              title: quickTaskTitle.trim(),
              leadId: selectedLeadId,
              dueAt: new Date(Date.now() + 86_400_000).toISOString(),
              priority: 'MEDIUM',
              taskType: 'FOLLOW_UP_CALL',
            });
            setQuickTaskTitle('');
            setSavedNotice('Follow-up task added for tomorrow.');
          }}
          style={{ paddingTop: 12, borderTop: '1px solid var(--uf-border)', display: 'grid', gap: 8 }}
        >
          <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>Quick Follow-Up Task</strong>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="form-input"
              placeholder="Add reminder task for this lead..."
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
            />
            <button type="submit" disabled={quickTaskTitle.trim().length < 3} className="btn btn-outline btn-sm">
              Add
            </button>
          </div>
        </form>

        {leadDetail?.contactAttempts && leadDetail.contactAttempts.length > 0 && (
          <div style={{ paddingTop: 12, borderTop: '1px solid var(--uf-border)' }}>
            <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)', display: 'block', marginBottom: 8 }}>
              Previous Contact History
            </strong>
            <ActivityTimeline
              items={leadDetail.contactAttempts.map((c) => ({
                id: c.id,
                title: c.disposition.replace(/_/g, ' '),
                subtitle: c.notes || `Logged by ${c.staffName}`,
                timestamp: formatIstDateTime(c.contactedAt),
              }))}
            />
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}

export function StaffTasksPage() {
  const { data, isLoading, isError, error, refetch } = useGetStaffTasksQuery({ limit: 50 });
  const [createTask, { isLoading: creating }] = useCreateStaffTaskMutation();
  const [updateTask] = useUpdateStaffTaskMutation();

  const [filterTab, setFilterTab] = useState('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [priority, setPriority] = useState('MEDIUM');

  const items = useMemo(() => data?.data?.items ?? [], [data?.data?.items]);
  const nowMs = Date.now();

  const filteredTasks = useMemo(() => {
    return items.filter((t) => {
      const isDone = t.status === 'DONE' || t.status === 'COMPLETED';
      if (filterTab === 'OPEN') return !isDone;
      if (filterTab === 'OVERDUE') return !isDone && new Date(t.dueAt).getTime() < nowMs;
      if (filterTab === 'COMPLETED') return isDone;
      return true;
    });
  }, [items, filterTab, nowMs]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    await createTask({
      title,
      dueAt: dueAt ? new Date(dueAt).toISOString() : new Date(Date.now() + 86400000).toISOString(),
      priority,
      taskType: 'FOLLOW_UP_CALL',
    }).unwrap();
    setTitle('');
    setShowCreate(false);
  };

  const columns = [
    {
      key: 'title',
      header: 'Task',
      sortable: true,
      sortValue: (t) => t.title,
      render: (t) => (
        <div>
          <strong>{t.title}</strong>
          <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{t.taskType}</div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => <span className="uf-badge uf-badge-warn">{t.priority}</span>,
    },
    {
      key: 'dueAt',
      header: 'Due (IST)',
      sortable: true,
      sortValue: (t) => t.dueAt,
      render: (t) => {
        const isOverdue = !['DONE', 'COMPLETED'].includes(t.status) && new Date(t.dueAt).getTime() < nowMs;
        return (
          <span className="uf-tabular" style={{ color: isOverdue ? 'var(--uf-error-fg)' : 'inherit', fontWeight: isOverdue ? 600 : 400 }}>
            {formatIstDateTime(t.dueAt)} {isOverdue ? '(Overdue)' : ''}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (t) =>
        t.status !== 'DONE' && t.status !== 'COMPLETED' ? (
          <button
            type="button"
            onClick={() => void updateTask({ id: t.id, status: 'DONE' })}
            className="btn btn-outline btn-sm"
          >
            <CheckCircle2 size={14} /> Mark Done
          </button>
        ) : (
          <span style={{ fontSize: 12, color: 'var(--uf-muted)' }}>Completed</span>
        ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="My Follow-Up Tasks &amp; Calendar"
        subtitle="Manage daily callbacks, overdue follow-ups, and scheduled verification tasks."
        actions={
          <button type="button" onClick={() => setShowCreate(true)} className="btn btn-secondary btn-sm">
            <Plus size={15} /> New Task
          </button>
        }
      />

      <div className="uf-tabs" role="tablist" aria-label="Task queue filter">
        {[
          { key: 'ALL', label: `All (${items.length})` },
          { key: 'OPEN', label: 'Pending' },
          { key: 'OVERDUE', label: 'Overdue' },
          { key: 'COMPLETED', label: 'Completed' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={filterTab === tab.key}
            className={`uf-tab-btn ${filterTab === tab.key ? 'active' : ''}`}
            onClick={() => setFilterTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load staff tasks')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={filteredTasks}
          rowKey={(t) => t.id}
          emptyTitle="No tasks matching filter"
          emptyDescription="Create follow-up tasks directly from here or any assigned lead."
        />
      )}

      <AccessibleModal open={showCreate} title="Create Follow-Up Task" onClose={() => setShowCreate(false)}>
        <form onSubmit={handleCreateTask} style={{ display: 'grid', gap: 12 }}>
          <FormField id="taskTitle" label="Task Title" required>
            <input id="taskTitle" className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} />
          </FormField>
          <FormField id="taskPriority" label="Priority">
            <select id="taskPriority" className="form-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </FormField>
          <FormField id="taskDue" label="Due Date & Time">
            <DateTimePicker
              id="taskDue"
              value={dueAt}
              onChange={setDueAt}
              placeholder="Pick due date & time"
              ariaLabel="Task due date and time"
            />
          </FormField>
          <button type="submit" disabled={creating} className="btn btn-secondary w-full">
            {creating ? 'Creating...' : 'Save Task'}
          </button>
        </form>
      </AccessibleModal>
    </div>
  );
}
