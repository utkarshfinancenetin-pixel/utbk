import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  Lock,
  MessageSquare,
  Play,
  Send,
  UserCheck,
} from 'lucide-react';
import { formatIstDateTime } from '@utkarsh/contracts';
import { ProfileView } from '../profile/ProfileView';
import {
  ActivityTimeline,
  DataTable,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useAssignAdminSupportTicketMutation,
  useEscalateStaffSupportTicketMutation,
  useGetAdminStaffQuery,
  useGetAdminSupportTicketDetailQuery,
  useGetAdminSupportTicketsQuery,
  useGetMeQuery,
  useGetStaffSupportTicketDetailQuery,
  useGetStaffSupportTicketsQuery,
  usePostAdminSupportInternalNoteMutation,
  usePostAdminSupportMessageMutation,
  usePostStaffSupportInternalNoteMutation,
  usePostStaffSupportMessageMutation,
  useRunSupportSlaSweepMutation,
  useTransitionAdminSupportTicketMutation,
  useUpdateMeMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

function buildTicketColumns(basePath) {
  return [
    {
      key: 'ref',
      header: 'Ticket Ref',
      sortable: true,
      sortValue: (t) => t.referenceCode,
      render: (t) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>{t.referenceCode}</strong>
          {t.slaBreached && <span className="uf-badge uf-badge-error">SLA BREACHED</span>}
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject & Customer',
      render: (t) => (
        <div>
          <strong>{t.subject}</strong>
          <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
            {t.customerName} &bull; {t.category.replace(/_/g, ' ')}
          </div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => <span className="uf-badge uf-badge-neutral">{t.priority}</span>,
    },
    {
      key: 'assignee',
      header: 'Assignee',
      render: (t) => t.assignedStaffName || <span style={{ color: 'var(--uf-muted)' }}>Unassigned</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (t) => t.status,
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'sla',
      header: 'SLA Due (IST)',
      render: (t) => <span className="uf-tabular" style={{ fontSize: 12.5 }}>{formatIstDateTime(t.slaDueAt)}</span>,
    },
    {
      key: 'open',
      header: 'Action',
      align: 'right',
      render: (t) => (
        <Link to={`${basePath}/${t.id}`} className="btn btn-outline btn-sm">
          Open Workspace
        </Link>
      ),
    },
  ];
}

export function StaffSupportQueuePage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const { data, isLoading, isError, error, refetch } = useGetStaffSupportTicketsQuery({
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  });

  const items = data?.data?.items || [];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Assigned Support Queue"
        subtitle="Handle customer replies separately from private internal investigation notes."
      />

      <FilterBar>
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search ticket ref or customer..."
            ariaLabel="Search staff support tickets"
          />
        </div>
        <select aria-label="Filter by status" className="form-select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="WAITING_FOR_CUSTOMER">Waiting For Customer</option>
          <option value="ESCALATED">Escalated</option>
          <option value="RESOLVED">Resolved</option>
        </select>
        <select aria-label="Filter by priority" className="form-select" style={{ width: 'auto' }} value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load support tickets')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={buildTicketColumns('/staff/support')}
          rows={items}
          rowKey={(t) => t.id}
          emptyTitle="No assigned tickets"
          emptyDescription="Tickets assigned to you appear here automatically."
        />
      )}
    </div>
  );
}

export function AdminSupportQueuePage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [slaOnly, setSlaOnly] = useState(false);

  const { data, isLoading, isError, error, refetch } = useGetAdminSupportTicketsQuery({
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(slaOnly ? { slaBreachedOnly: true } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const [runSlaSweep, { isLoading: sweeping }] = useRunSupportSlaSweepMutation();
  const [sweepNotice, setSweepNotice] = useState('');

  const items = data?.data?.items || [];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Admin Support Desk &amp; SLA Queue"
        subtitle="Monitor customer SLA adherence, escalate unresolved threads, and assign tickets."
        actions={
          <button
            type="button"
            disabled={sweeping}
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              const res = await runSlaSweep().unwrap();
              setSweepNotice(`SLA Sweep completed: ${res?.data?.breachedCount ?? 0} breached tickets marked.`);
            }}
          >
            <Play size={14} /> {sweeping ? 'Scanning SLA...' : 'Run SLA Sweep'}
          </button>
        }
      />

      {sweepNotice && <div className="uf-banner-compliance">{sweepNotice}</div>}

      <FilterBar>
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search ticket ref, subject, or customer..."
            ariaLabel="Search admin support queue"
          />
        </div>
        <select aria-label="Filter by status" className="form-select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="WAITING_FOR_CUSTOMER">Waiting For Customer</option>
          <option value="ESCALATED">Escalated</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
        <select aria-label="Filter by priority" className="form-select" style={{ width: 'auto' }} value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
          <input type="checkbox" checked={slaOnly} onChange={(e) => setSlaOnly(e.target.checked)} />
          SLA Breached Only
        </label>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load support queue')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={buildTicketColumns('/admin/support')}
          rows={items}
          rowKey={(t) => t.id}
          emptyTitle="No support tickets matching filter"
        />
      )}
    </div>
  );
}

export function SupportTicketWorkspacePage({ mode = 'staff' }) {
  const { ticketId } = useParams();
  const isAdmin = mode === 'admin';
  const staffQuery = useGetStaffSupportTicketDetailQuery(ticketId, { skip: isAdmin });
  const adminQuery = useGetAdminSupportTicketDetailQuery(ticketId, { skip: !isAdmin });
  const staffListQuery = useGetAdminStaffQuery(undefined, { skip: !isAdmin });

  const [postStaffMsg] = usePostStaffSupportMessageMutation();
  const [postAdminMsg] = usePostAdminSupportMessageMutation();
  const [postStaffNote] = usePostStaffSupportInternalNoteMutation();
  const [postAdminNote] = usePostAdminSupportInternalNoteMutation();
  const [assignTicket] = useAssignAdminSupportTicketMutation();
  const [transitionTicket] = useTransitionAdminSupportTicketMutation();
  const [escalateTicket] = useEscalateStaffSupportTicketMutation();

  const [replyBody, setReplyBody] = useState('');
  const [replyNextStatus, setReplyNextStatus] = useState('IN_PROGRESS');
  const [internalBody, setInternalBody] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [targetStatus, setTargetStatus] = useState('CLOSED');
  const [statusReason, setStatusReason] = useState('');
  const [escalateReason, setEscalateReason] = useState('');
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');

  const q = isAdmin ? adminQuery : staffQuery;
  const staffOptions = useMemo(() => staffListQuery.data?.data?.staff || [], [staffListQuery.data]);

  const ticket = q.data?.data?.ticket;
  if (q.isLoading) return <LoadingSkeleton variant="detail" rows={5} />;
  if (q.isError || !ticket) {
    return (
      <ErrorState
        message={getApiErrorMessage(q.error, 'Ticket could not be loaded.')}
        onRetry={q.refetch}
      />
    );
  }

  const allMessages = ticket.messages || [];
  const messages = allMessages.filter((m) => m.messageType !== 'INTERNAL_NOTE');
  const internalNotes = allMessages.filter((m) => m.messageType === 'INTERNAL_NOTE');
  const history = ticket.statusHistory || [];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title={`${ticket.referenceCode} • ${ticket.subject}`}
        subtitle={`Customer: ${ticket.customerName || ticket.publicContactName || 'Applicant'} • Category: ${ticket.category.replace(/_/g, ' ')} • Priority: ${ticket.priority}`}
        actions={
          <>
            {ticket.slaBreached && <span className="uf-badge uf-badge-error">SLA BREACHED</span>}
            <StatusBadge status={ticket.status} />
            <Link to={isAdmin ? '/admin/support' : '/staff/support'} className="btn btn-outline btn-sm">
              <ArrowLeft size={14} /> Support Queue
            </Link>
          </>
        }
      />

      {notice && <div className="uf-banner-compliance">{notice}</div>}
      {err && <ErrorState message={err} />}

      <div className="uf-dashboard-split">
        {/* Left Main Thread: Customer-Visible Messages & Composer */}
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
            <h3 style={{ margin: 0, color: 'var(--uf-navy)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <MessageSquare size={17} /> Customer-Visible Conversation
            </h3>

            <div style={{ display: 'grid', gap: 10 }}>
              {messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: '1px solid var(--uf-border)',
                    background: (m.senderRole || m.authorRole) === 'CUSTOMER' ? '#f8fafc' : '#f1f6fb',
                    borderLeft: (m.senderRole || m.authorRole) === 'CUSTOMER' ? '3px solid var(--uf-orange)' : '3px solid var(--uf-navy)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <strong style={{ color: 'var(--uf-navy)' }}>
                      {m.senderName || m.authorName || 'Operations'} ({m.senderRole || m.authorRole || 'STAFF'})
                    </strong>
                    <span className="uf-tabular" style={{ color: 'var(--uf-muted)' }}>
                      {formatIstDateTime(m.createdAt)}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 14, whiteSpace: 'pre-wrap' }}>{m.body}</p>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setNotice('');
                setErr('');
                try {
                  const fn = isAdmin ? postAdminMsg : postStaffMsg;
                  await fn({ id: ticket.id, body: replyBody, nextStatus: replyNextStatus }).unwrap();
                  setReplyBody('');
                  setNotice('Customer-visible reply sent cleanly.');
                } catch (e2) {
                  setErr(getApiErrorMessage(e2, 'Could not send customer reply.'));
                }
              }}
              style={{ display: 'grid', gap: 10, paddingTop: 12, borderTop: '1px solid var(--uf-border)' }}
            >
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>Send Public Reply to Customer</strong>
                <select
                  aria-label="Update status on reply"
                  className="form-select"
                  style={{ width: 'auto', minWidth: 200 }}
                  value={replyNextStatus}
                  onChange={(e) => setReplyNextStatus(e.target.value)}
                >
                  <option value="IN_PROGRESS">Keep In Progress</option>
                  <option value="WAITING_FOR_CUSTOMER">Set Waiting For Customer</option>
                  <option value="RESOLVED">Mark Resolved</option>
                </select>
              </div>
              <textarea
                rows={3}
                required
                className="form-textarea"
                placeholder="Write a clear, helpful customer update..."
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm" style={{ justifySelf: 'start' }}>
                <Send size={14} /> Send Reply to Customer
              </button>
            </form>
          </div>

          {/* Strictly Isolated Private Internal Notes */}
          <div
            className="uf-card"
            style={{
              display: 'grid',
              gap: 12,
              background: '#fffaf3',
              borderColor: '#f5d0a9',
              borderLeft: '4px solid #b45309',
            }}
          >
            <h3 style={{ margin: 0, color: '#92400e', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Lock size={16} /> Private Internal Notes (Hidden from Customer)
            </h3>

            <div style={{ display: 'grid', gap: 8 }}>
              {internalNotes.length === 0 ? (
                <div style={{ fontSize: 13, color: '#92400e' }}>No private investigation notes yet.</div>
              ) : (
                internalNotes.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: '10px 12px',
                      background: '#ffffff',
                      borderRadius: 8,
                      border: '1px solid #f5d0a9',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <strong style={{ color: '#92400e' }}>{n.senderName || n.authorName || 'Internal Officer'}</strong>
                      <span className="uf-tabular" style={{ color: 'var(--uf-muted)' }}>
                        {formatIstDateTime(n.createdAt)}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{n.body}</p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setNotice('');
                setErr('');
                try {
                  const fn = isAdmin ? postAdminNote : postStaffNote;
                  await fn({ id: ticket.id, body: internalBody }).unwrap();
                  setInternalBody('');
                  setNotice('Private internal note saved.');
                } catch (e2) {
                  setErr(getApiErrorMessage(e2, 'Could not save internal note.'));
                }
              }}
              style={{ display: 'grid', gap: 8 }}
            >
              <textarea
                rows={2}
                required
                className="form-textarea"
                placeholder="Internal handoff or investigation note (never visible to customer)..."
                value={internalBody}
                onChange={(e) => setInternalBody(e.target.value)}
              />
              <button type="submit" className="btn btn-outline btn-sm" style={{ justifySelf: 'start' }}>
                <Lock size={14} /> Save Internal Note
              </button>
            </form>
          </div>
        </div>

        {/* Right Controls Rail */}
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="uf-card" style={{ display: 'grid', gap: 10 }}>
            <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>Ticket Controls &amp; Ownership</strong>
            <div style={{ fontSize: 13, color: 'var(--uf-muted)' }}>
              Assigned Officer: <strong style={{ color: 'var(--uf-navy)' }}>{ticket.assignedStaffName || 'Unassigned'}</strong>
            </div>
            <div className="uf-tabular" style={{ fontSize: 13, color: 'var(--uf-muted)' }}>
              SLA Due: <strong style={{ color: 'var(--uf-navy)' }}>{formatIstDateTime(ticket.slaDueAt)}</strong>
            </div>

            {!isAdmin && (
              <div style={{ paddingTop: 10, borderTop: '1px solid var(--uf-border)', display: 'grid', gap: 8 }}>
                <strong style={{ fontSize: 13, color: 'var(--uf-navy)' }}>Escalate Ticket</strong>
                <input
                  className="form-input"
                  placeholder="Escalation justification..."
                  value={escalateReason}
                  onChange={(e) => setEscalateReason(e.target.value)}
                />
                <button
                  type="button"
                  disabled={escalateReason.trim().length < 3}
                  className="btn btn-outline btn-sm"
                  onClick={async () => {
                    setNotice('');
                    setErr('');
                    try {
                      await escalateTicket({ id: ticket.id, reason: escalateReason.trim() }).unwrap();
                      setEscalateReason('');
                      setNotice('Ticket escalated to admin compliance lead.');
                    } catch (e2) {
                      setErr(getApiErrorMessage(e2, 'Escalation failed.'));
                    }
                  }}
                >
                  <AlertOctagon size={14} /> Escalate to Admin
                </button>
              </div>
            )}

            {isAdmin && (
              <div style={{ display: 'grid', gap: 12, paddingTop: 10, borderTop: '1px solid var(--uf-border)' }}>
                <div style={{ display: 'grid', gap: 6 }}>
                  <strong style={{ fontSize: 13, color: 'var(--uf-navy)' }}>Assign Support Officer</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select
                      aria-label="Select support staff assignee"
                      className="form-select"
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                    >
                      <option value="">Select staff...</option>
                      {staffOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.role})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={async () => {
                        if (!assigneeId) return;
                        setNotice('');
                        setErr('');
                        try {
                          await assignTicket({ id: ticket.id, assignedStaffId: assigneeId }).unwrap();
                          setNotice('Ticket assignee updated.');
                        } catch (e2) {
                          setErr(getApiErrorMessage(e2, 'Assignment failed.'));
                        }
                      }}
                    >
                      <UserCheck size={14} /> Assign
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setNotice('');
                    setErr('');
                    try {
                      await transitionTicket({ id: ticket.id, toStatus: targetStatus, reason: statusReason }).unwrap();
                      setStatusReason('');
                      setNotice(`Status updated to ${targetStatus}.`);
                    } catch (e2) {
                      setErr(getApiErrorMessage(e2, 'Transition blocked by workflow guard.'));
                    }
                  }}
                  style={{ display: 'grid', gap: 6, paddingTop: 10, borderTop: '1px solid var(--uf-border)' }}
                >
                  <strong style={{ fontSize: 13, color: 'var(--uf-navy)' }}>Manual Status Transition</strong>
                  <select className="form-select" value={targetStatus} onChange={(e) => setTargetStatus(e.target.value)}>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="WAITING_FOR_CUSTOMER">WAITING_FOR_CUSTOMER</option>
                    <option value="ESCALATED">ESCALATED</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                  <input
                    className="form-input"
                    required
                    minLength={3}
                    placeholder="Reason / audit justification"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                  />
                  <button type="submit" className="btn btn-outline btn-sm">
                    <CheckCircle2 size={14} /> Transition Status
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="uf-card" style={{ display: 'grid', gap: 10 }}>
            <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>Resolution &amp; Audit History</strong>
            {history.length === 0 ? (
              <span style={{ fontSize: 13, color: 'var(--uf-muted)' }}>No transitions logged yet.</span>
            ) : (
              <ActivityTimeline
                items={history.map((h) => ({
                  id: h.id,
                  title: h.toStatus.replace(/_/g, ' '),
                  subtitle: h.reason || null,
                  timestamp: formatIstDateTime(h.createdAt),
                  badgeStatus: h.toStatus,
                }))}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StaffProfilePage() {
  return <ProfileView variant="staff" />;
}
