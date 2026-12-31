import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, MessageSquare, Plus, RotateCcw, Send } from 'lucide-react';
import { formatIstDateTime } from '@utkarsh/contracts';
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
  useCreateCustomerSupportTicketMutation,
  useGetCustomerApplicationsQuery,
  useGetCustomerSupportTicketDetailQuery,
  useGetCustomerSupportTicketsQuery,
  usePostCustomerSupportMessageMutation,
  useReopenCustomerSupportTicketMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

const CATEGORIES = [
  { value: 'APPLICATION_STATUS', label: 'Application Status Query' },
  { value: 'DOCUMENT_GUIDANCE', label: 'Document / Lender Checklist Guidance' },
  { value: 'ACCESS_LOGIN', label: 'Account Access & Verification' },
  { value: 'PAYMENT_QUERY', label: 'Payment / Fee Transparency Query' },
  { value: 'INCORRECT_DETAILS', label: 'Correction of Submitted Details' },
  { value: 'PRIVACY_CONSENT', label: 'Privacy & Consent Query' },
  { value: 'COMPLAINT', label: 'Complaint / Grievance' },
  { value: 'OTHER', label: 'Other Support' },
];

export function CustomerSupportPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { data, isLoading, isError, error, refetch } = useGetCustomerSupportTicketsQuery(
    statusFilter ? { status: statusFilter } : {}
  );
  const { data: appsRes } = useGetCustomerApplicationsQuery({ limit: 50 });
  const [createTicket, { isLoading: creating }] = useCreateCustomerSupportTicketMutation();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    category: 'APPLICATION_STATUS',
    subject: '',
    message: '',
    applicationId: '',
    priority: 'MEDIUM',
  });
  const [errorMsg, setErrorMsg] = useState('');

  const applications = appsRes?.data?.items || [];
  const rawTickets = useMemo(() => data?.data?.items || [], [data?.data?.items]);
  const tickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawTickets;
    return rawTickets.filter(
      (t) =>
        t.referenceCode.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [rawTickets, search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await createTicket({
        category: form.category,
        subject: form.subject,
        message: form.message,
        priority: form.priority,
        applicationId: form.applicationId || null,
      }).unwrap();
      setForm({ category: 'APPLICATION_STATUS', subject: '', message: '', applicationId: '', priority: 'MEDIUM' });
      setShowForm(false);
      if (res?.data?.ticket?.id) {
        navigate(`/customer/support/${res.data.ticket.id}`);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to submit support ticket. Please check inputs.'));
    }
  };

  const columns = [
    {
      key: 'ref',
      header: 'Ticket Ref',
      sortable: true,
      sortValue: (t) => t.referenceCode,
      render: (t) => <strong className="uf-tabular">{t.referenceCode}</strong>,
    },
    {
      key: 'subject',
      header: 'Subject & Category',
      render: (t) => (
        <div>
          <strong>{t.subject}</strong>
          <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
            {t.category.replace(/_/g, ' ')} {t.applicationReferenceCode ? `• ${t.applicationReferenceCode}` : ''}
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
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (t) => t.status,
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: 'updated',
      header: 'Updated (IST)',
      render: (t) => <span className="uf-tabular">{formatIstDateTime(t.updatedAt)}</span>,
    },
    {
      key: 'action',
      header: 'Thread',
      align: 'right',
      render: (t) => (
        <Link to={`/customer/support/${t.id}`} className="btn btn-outline btn-sm">
          <MessageSquare size={14} /> Open
        </Link>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Support &amp; Grievance Helpdesk"
        subtitle="Customer support is 100% free. Track ticket replies and resolution history securely."
        actions={
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowForm((v) => !v)}>
            <Plus size={15} /> {showForm ? 'Close Form' : 'Raise Support Ticket'}
          </button>
        }
      />

      <div
        style={{
          padding: '10px 14px',
          borderRadius: 10,
          background: '#fffbeb',
          border: '1px solid #fde68a',
          color: '#92400e',
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          fontSize: 13.5,
        }}
      >
        <AlertTriangle size={18} style={{ flexShrink: 0 }} />
        <span>
          <strong>Safety Reminder:</strong> Do not enter Aadhaar numbers, bank passwords, PINs, or OTPs inside support messages. Never pay advance fees.
        </span>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="uf-card" style={{ display: 'grid', gap: 12, borderTop: '3px solid var(--uf-orange)' }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>New Support Request</h3>
          {errorMsg && <ErrorState message={errorMsg} />}

          <div className="grid md-grid-3 gap-4">
            <FormField id="supCat" label="Category" required>
              <select id="supCat" className="form-select" value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </FormField>

            <FormField id="supApp" label="Linked Application (Optional)">
              <select id="supApp" className="form-select" value={form.applicationId} onChange={(e) => setForm((p) => ({ ...p, applicationId: e.target.value }))}>
                <option value="">None / General Question</option>
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.referenceCode} ({a.productTitle})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="supPri" label="Priority">
              <select id="supPri" className="form-select" value={form.priority} onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent (Grievance)</option>
              </select>
            </FormField>
          </div>

          <FormField id="supSubj" label="Subject" required>
            <input
              id="supSubj"
              type="text"
              required
              minLength={4}
              maxLength={200}
              className="form-input"
              placeholder="Brief summary of your question or grievance"
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
            />
          </FormField>

          <FormField id="supMsg" label="Description" required>
            <textarea
              id="supMsg"
              rows={4}
              required
              minLength={5}
              maxLength={3000}
              className="form-textarea"
              placeholder="Explain how we can help without sharing sensitive credentials..."
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
            />
          </FormField>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" disabled={creating} className="btn btn-secondary">
              {creating ? 'Submitting...' : 'Submit Ticket'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <FilterBar>
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search ticket ref or subject..."
            ariaLabel="Search tickets"
          />
        </div>
        <select
          aria-label="Filter tickets by status"
          className="form-select"
          style={{ width: 'auto', minWidth: 190 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="WAITING_FOR_CUSTOMER">Waiting For Your Reply</option>
          <option value="RESOLVED">Resolved</option>
          <option value="REOPENED">Reopened</option>
          <option value="CLOSED">Closed</option>
        </select>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={4} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load support tickets')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={tickets}
          rowKey={(t) => t.id}
          emptyTitle="No support tickets yet"
          emptyDescription="Use Raise Support Ticket above anytime to contact our free helpdesk and follow replies here."
        />
      )}
    </div>
  );
}

export function CustomerTicketDetailPage() {
  const { ticketId } = useParams();
  const { data, isLoading, isError, error, refetch } = useGetCustomerSupportTicketDetailQuery(ticketId);
  const [postMessage, { isLoading: sending }] = usePostCustomerSupportMessageMutation();
  const [reopenTicket, { isLoading: reopening }] = useReopenCustomerSupportTicketMutation();
  const [reply, setReply] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [err, setErr] = useState('');

  const ticket = data?.data?.ticket;
  if (isLoading) return <LoadingSkeleton variant="detail" rows={5} />;
  if (isError || !ticket) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Ticket could not be loaded.')}
        onRetry={refetch}
      />
    );
  }

  const messages = (ticket.messages || []).filter((m) => m.messageType !== 'INTERNAL_NOTE');
  const history = ticket.statusHistory || [];
  const canReply = ticket.status !== 'CLOSED';
  const canReopen = ticket.status === 'RESOLVED' || ticket.status === 'CLOSED';

  const handleReply = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await postMessage({ id: ticket.id, body: reply }).unwrap();
      setReply('');
    } catch (e2) {
      setErr(getApiErrorMessage(e2, 'Could not post reply.'));
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title={`${ticket.referenceCode} • ${ticket.subject}`}
        subtitle={`Category: ${ticket.category.replace(/_/g, ' ')} • Priority: ${ticket.priority} • SLA Target: ${formatIstDateTime(ticket.slaDueAt)}`}
        actions={
          <>
            <StatusBadge status={ticket.status} />
            <Link to="/customer/support" className="btn btn-outline btn-sm">
              <ArrowLeft size={14} /> Back to Tickets
            </Link>
          </>
        }
      />

      {err && <ErrorState message={err} />}

      <div className="uf-dashboard-split">
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Conversation History</h3>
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
                    {m.senderName || m.authorName || 'Applicant'} ({m.senderRole || m.authorRole || 'CUSTOMER'})
                  </strong>
                  <span className="uf-tabular" style={{ color: 'var(--uf-muted)' }}>
                    {formatIstDateTime(m.createdAt)}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 14, whiteSpace: 'pre-wrap' }}>{m.body}</p>
              </div>
            ))}
          </div>

          {canReply && (
            <form onSubmit={handleReply} style={{ display: 'grid', gap: 10, paddingTop: 12, borderTop: '1px solid var(--uf-border)' }}>
              <FormField id="custReplyBox" label="Add Follow-Up Message">
                <textarea
                  id="custReplyBox"
                  rows={3}
                  required
                  minLength={1}
                  maxLength={3000}
                  className="form-textarea"
                  placeholder="Write your reply here (do not share Aadhaar numbers, PINs, or OTPs)..."
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                />
              </FormField>
              <button type="submit" disabled={sending} className="btn btn-primary btn-sm" style={{ justifySelf: 'start' }}>
                <Send size={14} /> {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>

        <div style={{ display: 'grid', gap: 14 }}>
          <div className="uf-card" style={{ display: 'grid', gap: 10 }}>
            <strong style={{ color: 'var(--uf-navy)', fontSize: 14 }}>Resolution &amp; Status Timeline</strong>
            {history.length === 0 ? (
              <span style={{ fontSize: 13, color: 'var(--uf-muted)' }}>Ticket opened at {formatIstDateTime(ticket.createdAt)}.</span>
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

          {canReopen && (
            <div className="uf-card" style={{ display: 'grid', gap: 10 }}>
              <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>Need further clarification?</strong>
              <input
                className="form-input"
                placeholder="Reason to reopen ticket (min 3 chars)"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
              />
              <button
                type="button"
                disabled={reopening || reopenReason.trim().length < 3}
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  setErr('');
                  try {
                    await reopenTicket({ id: ticket.id, reason: reopenReason.trim() }).unwrap();
                    setReopenReason('');
                  } catch (e2) {
                    setErr(getApiErrorMessage(e2, 'Could not reopen ticket.'));
                  }
                }}
              >
                <RotateCcw size={14} /> Reopen Ticket
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
