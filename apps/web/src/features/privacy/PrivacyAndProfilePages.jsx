import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Mail, Shield, Trash2 } from 'lucide-react';
import { formatIstDateTime, maskPhone } from '@utkarsh/contracts';
import { ADMIN_SETTINGS_LINKS } from '../../constants';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  LoadingSkeleton,
  PageHeader,
  SectionHeader,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useCreateCustomerPrivacyRequestMutation,
  useGetAdminCommunicationsQuery,
  useGetAdminPrivacyRequestsQuery,
  useGetCustomerConsentsQuery,
  useGetCustomerPrivacyRequestsQuery,
  useGetMeQuery,
  useLogoutAllMutation,
  useProcessAdminPrivacyRequestMutation,
  useRevokeCustomerConsentMutation,
  useUpdateAdminCommunicationTemplateMutation,
  useUpdateCustomerPreferencesMutation,
  useUpdateMeMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';
import { ProfileView } from '../profile/ProfileView';

export function CustomerProfilePage() {
  return <ProfileView variant="customer" />;
}

export function CustomerPrivacyPage() {
  const consentsQuery = useGetCustomerConsentsQuery();
  const requestsQuery = useGetCustomerPrivacyRequestsQuery({});
  const [updatePrefs] = useUpdateCustomerPreferencesMutation();
  const [revokeConsent] = useRevokeCustomerConsentMutation();
  const [createRequest, { isLoading: submitting }] = useCreateCustomerPrivacyRequestMutation();

  const [reqType, setReqType] = useState('ACCESS');
  const [details, setDetails] = useState('');
  const [notice, setNotice] = useState('');

  if (consentsQuery.isLoading || requestsQuery.isLoading) {
    return <LoadingSkeleton variant="detail" rows={5} />;
  }
  if (consentsQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(consentsQuery.error, 'Could not load privacy settings.')}
        onRetry={consentsQuery.refetch}
      />
    );
  }

  const cData = consentsQuery.data?.data;
  const requests = requestsQuery.data?.data?.items || [];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Privacy Controls &amp; DPDP Consents"
        subtitle="Manage communication language, marketing opt-in, active data consents, and DPDP data rights requests."
      />

      {notice && (
        <div role="status" className="uf-banner-compliance" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <CheckCircle2 size={16} /> <span>{notice}</span>
        </div>
      )}

      <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
        <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Language &amp; Marketing Preferences</h3>
        <div className="grid md-grid-2 gap-4" style={{ alignItems: 'end' }}>
          <FormField id="prefLang" label="Preferred Communication Language">
            <select
              id="prefLang"
              className="form-select"
              value={cData?.preferredLanguage || 'en'}
              onChange={async (e) => {
                await updatePrefs({ preferredLanguage: e.target.value }).unwrap();
                setNotice('Language preference updated.');
              }}
            >
              <option value="en">English (en)</option>
              <option value="hi">हिन्दी (Hindi - hi)</option>
              <option value="gu">ગુજરાતી (Gujarati - gu)</option>
              <option value="mr">मराठी (Marathi - mr)</option>
            </select>
          </FormField>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 20, fontSize: 13.5, fontWeight: 500 }}>
            <input
              type="checkbox"
              checked={Boolean(cData?.marketingOptIn)}
              onChange={async (e) => {
                await updatePrefs({ marketingOptIn: e.target.checked }).unwrap();
                setNotice(
                  e.target.checked
                    ? 'Optional product marketing updates enabled.'
                    : 'Marketing updates opted out; linked lead outreach suppressed.'
                );
              }}
            />
            <span>Receive optional product updates (always revocable)</span>
          </label>
        </div>
      </div>

      <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0, color: 'var(--uf-navy)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Shield size={16} /> Versioned Consent Ledger
        </h3>
        {(cData?.consents || []).map((c) => (
          <div
            key={c.purpose}
            style={{
              padding: 14,
              borderRadius: 10,
              border: '1px solid var(--uf-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ maxWidth: 640 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ color: 'var(--uf-navy)' }}>{c.title}</strong>
                <span style={{ fontSize: 12, color: 'var(--uf-muted)' }}>({c.versionTag})</span>
                <StatusBadge status={c.granted ? 'VERIFIED' : 'WITHDRAWN'} label={c.granted ? 'Granted' : 'Revoked / Not Granted'} />
              </div>
              <p style={{ color: 'var(--uf-muted)', fontSize: 13, margin: '4px 0 0' }}>{c.contentSummary}</p>
            </div>
            {c.granted && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  await revokeConsent({ purpose: c.purpose, reason: 'Revoked via Customer Privacy Portal' }).unwrap();
                  setNotice(`Consent "${c.purpose}" revoked.`);
                }}
              >
                <Trash2 size={14} /> Revoke Consent
              </button>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await createRequest({ requestType: reqType, details }).unwrap();
          setDetails('');
          setNotice('Privacy request submitted to Data Protection & Grievance Desk.');
        }}
        className="uf-card"
        style={{ display: 'grid', gap: 14 }}
      >
        <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Submit Data Access / Correction / Erasure Request (DPDP)</h3>
        <div className="grid md-grid-2 gap-4">
          <FormField id="dpdpType" label="Request Type">
            <select id="dpdpType" className="form-select" value={reqType} onChange={(e) => setReqType(e.target.value)}>
              <option value="ACCESS">Access Personal Data Summary</option>
              <option value="CORRECTION">Data Correction Request</option>
              <option value="ERASURE">Data Deletion / Erasure</option>
              <option value="CONSENT_WITHDRAWAL">Full Consent Withdrawal</option>
            </select>
          </FormField>
          <FormField id="dpdpDetails" label="Request Description" required>
            <input
              id="dpdpDetails"
              type="text"
              required
              minLength={5}
              className="form-input"
              placeholder="Describe your request details..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </FormField>
        </div>
        <div>
          <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
            {submitting ? 'Submitting...' : 'Submit Privacy Request'}
          </button>
        </div>
      </form>

      <SectionHeader title="My Privacy Requests" />
      <DataTable
        columns={[
          { key: 'ref', header: 'Reference', render: (r) => <strong className="uf-tabular">{r.referenceCode}</strong> },
          { key: 'type', header: 'Request Type', render: (r) => r.requestType },
          { key: 'details', header: 'Details', render: (r) => r.details },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'res', header: 'Resolution', render: (r) => r.resolutionNote || 'Pending review' },
        ]}
        rows={requests}
        rowKey={(r) => r.id}
        emptyTitle="No privacy requests filed"
        emptyDescription="Submitted DPDP data requests appear here with resolution history."
      />
    </div>
  );
}

export function AdminConsentsPrivacyPage() {
  const { pathname } = useLocation();
  const { data, isLoading, isError, error, refetch } = useGetAdminPrivacyRequestsQuery({});
  const [processRequest] = useProcessAdminPrivacyRequestMutation();
  const [notes, setNotes] = useState({});
  const [msg, setMsg] = useState('');

  if (isLoading) return <LoadingSkeleton variant="table" rows={5} />;
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load privacy requests.')}
        onRetry={refetch}
      />
    );
  }

  const items = data?.data?.items || [];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Consents &amp; DPDP Privacy Request Queue"
        subtitle="Review borrower access, correction, consent withdrawal, and erasure requests with mandatory audit resolution notes."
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

      {msg && <div className="uf-banner-compliance">{msg}</div>}

      {items.length === 0 ? (
        <EmptyState title="No privacy requests" description="No DPDP privacy requests queued." />
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {items.map((r) => (
            <div key={r.id} className="uf-card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong className="uf-tabular">{r.referenceCode}</strong>
                  <span>&bull; {r.customerName}</span>
                  <span>&bull; {r.requestType}</span>
                  <StatusBadge status={r.status} />
                </div>
                <span className="uf-tabular" style={{ color: 'var(--uf-muted)', fontSize: 12.5 }}>
                  {formatIstDateTime(r.createdAt)}
                </span>
              </div>
              <div style={{ fontSize: 14 }}>{r.details}</div>
              {r.status === 'SUBMITTED' || r.status === 'IN_REVIEW' ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Audit resolution note..."
                    value={notes[r.id] || ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [r.id]: e.target.value }))}
                    style={{ flex: '1 1 220px' }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={async () => {
                      await processRequest({
                        id: r.id,
                        status: 'COMPLETED',
                        resolutionNote: notes[r.id] || 'Processed in compliance with DPDP retention policy',
                      }).unwrap();
                      setMsg(`${r.referenceCode} marked COMPLETED.`);
                    }}
                  >
                    Complete Request
                  </button>
                </div>
              ) : (
                <div style={{ color: 'var(--uf-muted)', fontSize: 13 }}>Resolution: {r.resolutionNote}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminCommunicationsPage() {
  const { pathname } = useLocation();
  const { data, isLoading, isError, error, refetch } = useGetAdminCommunicationsQuery({});
  const [updateTemplate] = useUpdateAdminCommunicationTemplateMutation();
  const [feedback, setFeedback] = useState('');

  if (isLoading) return <LoadingSkeleton variant="table" rows={5} />;
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load communication settings.')}
        onRetry={refetch}
      />
    );
  }

  const templates = data?.data?.templates || [];
  const deliveries = data?.data?.deliveries || [];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Communication Templates &amp; Delivery Registry"
        subtitle="Manage approved notification templates and monitor transactional SMS/email outbox logs."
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

      {feedback && <div className="uf-banner-compliance">{feedback}</div>}

      <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
        <SectionHeader
          title={`Registered Templates (${templates.length})`}
          subtitle="Approval required before templates dispatch automated outbound communications."
        />
        {templates.map((t) => (
          <div
            key={t.id}
            style={{
              padding: 12,
              borderRadius: 8,
              border: '1px solid var(--uf-border)',
              display: 'grid',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Mail size={14} style={{ color: 'var(--uf-blue)' }} />
                <strong>{t.templateKey}</strong>
                <span style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
                  ({t.channel} &bull; {t.locale} &bull; v{t.version})
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <StatusBadge status={t.status === 'APPROVED' ? 'VERIFIED' : 'OPEN'} label={t.status} />
                {t.status !== 'APPROVED' && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={async () => {
                      await updateTemplate({ id: t.id, status: 'APPROVED' }).unwrap();
                      setFeedback(`${t.templateKey} approved.`);
                    }}
                  >
                    Approve
                  </button>
                )}
              </div>
            </div>
            {t.subject && <div style={{ fontSize: 13 }}><strong>Subject:</strong> {t.subject}</div>}
            <div style={{ color: 'var(--uf-muted)', fontSize: 13 }}>{t.bodyTemplate}</div>
          </div>
        ))}
      </div>

      <SectionHeader title={`Recent Delivery Attempts (${deliveries.length})`} />
      <DataTable
        columns={[
          { key: 'tpl', header: 'Template', render: (d) => <strong>{d.templateKey}</strong> },
          { key: 'ch', header: 'Channel', render: (d) => d.channel },
          { key: 'prov', header: 'Provider', render: (d) => d.provider },
          { key: 'st', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
          { key: 'ts', header: 'Timestamp (IST)', render: (d) => <span className="uf-tabular">{formatIstDateTime(d.createdAt)}</span> },
        ]}
        rows={deliveries}
        rowKey={(d) => d.id}
        emptyTitle="No delivery attempts logged yet"
        emptyDescription="Transactional SMS/Email jobs emitted by the outbox worker appear here."
      />
    </div>
  );
}
