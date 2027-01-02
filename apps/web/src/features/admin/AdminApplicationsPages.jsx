import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { generateFilledApplicationPdf } from '../../utils/generateFilledApplicationPdf';
import {
  ArrowLeft,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Lock,
  MessageSquarePlus,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime } from '@utkarsh/contracts';
import {
  AccessibleModal,
  ActivityTimeline,
  ApplicationStatusTracker,
  DataTable,
  DocumentChecklist,
  EmptyState,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useAddAdminApplicationNoteMutation,
  useGetAdminApplicationDetailQuery,
  useGetAdminApplicationsQuery,
  useGetAdminCustomerDetailQuery,
  useGetAdminPaymentsQuery,
  useGetAdminSupportTicketsQuery,
  useRecordAdminLenderOutcomeMutation,
  useRequestAdminApplicationInfoMutation,
  useReviewAdminDocumentMutation,
  useTransitionAdminApplicationMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

const CASE_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'customer', label: 'Customer Details' },
  { key: 'application', label: 'Application Details' },
  { key: 'documents', label: 'Documents' },
  { key: 'staff', label: 'Assigned Staff' },
  { key: 'communications', label: 'Communication History' },
  { key: 'transactions', label: 'Verified Transactions' },
  { key: 'tickets', label: 'Support Tickets' },
  { key: 'activity', label: 'Activity Timeline' },
];

export function AdminApplicationsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [productSlug, setProductSlug] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 25;

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setOffset(0);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useGetAdminApplicationsQuery({
    limit,
    offset,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status ? { status } : {}),
    ...(productSlug ? { productSlug } : {}),
  });

  const items = data?.data?.items ?? [];
  const total = data?.meta?.pagination?.total ?? items.length;

  const columns = [
    {
      key: 'reference',
      header: 'App Ref',
      sortable: true,
      sortValue: (a) => a.referenceCode,
      render: (a) => <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>{a.referenceCode}</strong>,
    },
    {
      key: 'applicant',
      header: 'Applicant',
      sortable: true,
      sortValue: (a) => a.customerName,
      render: (a) => (
        <div>
          <strong>{a.customerName}</strong>
          <div className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{a.customerMobileMasked}</div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product & Amount',
      sortable: true,
      sortValue: (a) => a.requestedAmountPaise,
      render: (a) => (
        <div>
          <div>{a.productTitle}</div>
          <strong className="uf-tabular" style={{ fontSize: 12.5 }}>
            {formatInrFromPaise(a.requestedAmountPaise)}
          </strong>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Stage',
      sortable: true,
      sortValue: (a) => a.status,
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: 'completeness',
      header: 'Completeness',
      render: (a) => <span className="uf-tabular">{a.completenessPercent}%</span>,
    },
    {
      key: 'staff',
      header: 'Assigned Staff',
      render: (a) => a.assignedStaffName || <span style={{ color: 'var(--uf-muted)' }}>Unassigned</span>,
    },
    {
      key: 'updated',
      header: 'Updated (IST)',
      sortable: true,
      sortValue: (a) => a.updatedAt,
      render: (a) => <span className="uf-tabular" style={{ fontSize: 12.5 }}>{formatIstDateTime(a.updatedAt)}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (a) => (
        <Link to={`/admin/applications/${a.id}`} className="btn btn-outline btn-sm">
          <Eye size={14} /> Open Case
        </Link>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Applications &amp; Case Review Queue"
        subtitle="Inspect submissions, verify completeness, request customer clarifications, and record lender decisions."
      />

      <FilterBar>
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search reference code or customer name..."
            ariaLabel="Search applications"
          />
        </div>
        <select
          aria-label="Filter applications by status"
          className="form-select"
          style={{ width: 'auto', minWidth: 180 }}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All Stages</option>
          <option value="DRAFT">Draft</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="INTAKE_REVIEW">Intake Review</option>
          <option value="DOCUMENTS_REQUIRED">Documents Required</option>
          <option value="READY_FOR_AUTHORIZED_LENDER">Ready for Lender</option>
          <option value="SENT_TO_LENDER">Sent to Lender</option>
          <option value="LENDER_CONFIRMED_APPROVED">Approved</option>
          <option value="LENDER_CONFIRMED_DECLINED">Rejected</option>
          <option value="CLOSED">Closed</option>
        </select>
        <select
          aria-label="Filter applications by product"
          className="form-select"
          style={{ width: 'auto', minWidth: 170 }}
          value={productSlug}
          onChange={(e) => {
            setProductSlug(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All Products</option>
          <option value="msme-loan">MSME Loan</option>
          <option value="personal-loan">Personal Loan</option>
          <option value="home-loan">Home Loan</option>
          <option value="business-loan">Business Loan</option>
        </select>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={6} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load applications')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(a) => a.id}
          emptyTitle="No customer applications matching filter"
          emptyDescription="Submitted customer applications and active drafts appear here."
          pagination={{ total, limit, offset, onOffsetChange: setOffset }}
        />
      )}
    </div>
  );
}

export function AdminApplicationReviewPage() {
  const { id } = useParams();
  const { data, isLoading, isError, error, refetch } = useGetAdminApplicationDetailQuery(id);
  const app = data?.data?.application;

  const { data: customerDetailRes } = useGetAdminCustomerDetailQuery(app?.customerId, {
    skip: !app?.customerId,
  });
  const { data: paymentsRes } = useGetAdminPaymentsQuery(
    { search: app?.referenceCode, limit: 20 },
    { skip: !app?.referenceCode }
  );
  const { data: ticketsRes } = useGetAdminSupportTicketsQuery(
    { search: app?.referenceCode, limit: 20 },
    { skip: !app?.referenceCode }
  );

  const [addNote, { isLoading: addingNote }] = useAddAdminApplicationNoteMutation();
  const [requestInfo, { isLoading: requestingInfo }] = useRequestAdminApplicationInfoMutation();
  const [transitionStatus, { isLoading: transitioning }] = useTransitionAdminApplicationMutation();
  const [recordOutcome, { isLoading: recordingOutcome }] = useRecordAdminLenderOutcomeMutation();
  const [reviewDoc, { isLoading: reviewingDoc }] = useReviewAdminDocumentMutation();

  const [tab, setTab] = useState('overview');
  const [noteVis, setNoteVis] = useState('INTERNAL_ONLY');
  const [noteBody, setNoteBody] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [unifiedAction, setUnifiedAction] = useState('INTAKE_REVIEW');
  const [actionRemark, setActionRemark] = useState('');
  const [sanctionRupees, setSanctionRupees] = useState('');
  const [selectedReuploadDocIds, setSelectedReuploadDocIds] = useState([]);
  const [actionSuccess, setActionSuccess] = useState('');
  const [docNotice, setDocNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);

  if (isLoading) return <LoadingSkeleton variant="detail" rows={5} />;
  if (isError || !app) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Unable to load application case')}
        onRetry={refetch}
      />
    );
  }

  const handleAddNote = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await addNote({ id: app.id, visibility: noteVis, body: noteBody }).unwrap();
      setNoteBody('');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to add note'));
    }
  };

  const handleInfoRequest = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await requestInfo({ id: app.id, requestType: 'MISSING_INFORMATION', messageToCustomer: infoMsg }).unwrap();
      setInfoMsg('');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to send request'));
    }
  };

  const handleUnifiedAction = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setActionSuccess('');
    const remark = actionRemark.trim();
    if (remark.length < 3) {
      setErrorMsg('Please enter a brief remark / reason (minimum 3 characters).');
      return;
    }
    try {
      if (unifiedAction === 'APPROVED' || unifiedAction === 'DECLINED') {
        await recordOutcome({
          id: app.id,
          outcome: unifiedAction,
          evidenceReference: remark,
          sanctionAmountPaise:
            unifiedAction === 'APPROVED' && sanctionRupees
              ? Math.round(Number(sanctionRupees) * 100)
              : null,
        }).unwrap();
        setActionSuccess(
          unifiedAction === 'APPROVED'
            ? 'Application marked APPROVED. Customer has been notified.'
            : 'Application marked REJECTED. Customer has been notified.'
        );
      } else {
        await transitionStatus({
          id: app.id,
          toStatus: unifiedAction,
          reason: remark,
          expectedVersion: app.version,
        }).unwrap();
        if (unifiedAction === 'DOCUMENTS_REQUIRED') {
          if (selectedReuploadDocIds.length > 0) {
            for (const docId of selectedReuploadDocIds) {
              await reviewDoc({
                id: docId,
                decision: 'REJECTED',
                reasonSafe: remark,
              }).unwrap().catch(() => {});
            }
          }
          const pickedLabels = documents
            .filter((d) => selectedReuploadDocIds.includes(d.id))
            .map((d) => (d.requirementCode || d.documentCategory || '').replace(/_/g, ' '));
          const customerMsg = pickedLabels.length
            ? `Please re-upload: ${pickedLabels.join(', ')}. ${remark}`
            : remark;
          await requestInfo({
            id: app.id,
            requestType: 'DOCUMENT_REUPLOAD',
            messageToCustomer: customerMsg,
          }).unwrap().catch(() => {});
          setSelectedReuploadDocIds([]);
        }
        setActionSuccess(`Application status updated to ${unifiedAction.replace(/_/g, ' ')}.`);
      }
      setActionRemark('');
      setSanctionRupees('');
      await refetch();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to update application status'));
    }
  };

  const linkedPayments = paymentsRes?.data?.items ?? [];
  const linkedTickets = ticketsRes?.data?.items ?? [];
  const customerProfile = customerDetailRes?.data?.customer;
  const customerApps = customerDetailRes?.data?.applications ?? [];
  const notes = app.notes ?? app.internalNotes ?? [];
  const steps = app.steps ?? [];
  const documents = app.documents ?? [];
  const infoRequests = app.requests ?? app.infoRequests ?? [];
  const statusHistory = app.statusHistory ?? app.timeline ?? [];
  const customerSafeNotes = notes.filter((n) => n.visibility === 'CUSTOMER_SAFE');

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title={`${app.referenceCode} • ${app.productTitle}`}
        subtitle={`${app.customerName} (${app.customerMobileMasked}) • Requested ${formatInrFromPaise(app.requestedAmountPaise)}`}
        actions={
          <>
            <StatusBadge status={app.status} />
            <button
              type="button"
              disabled={pdfLoading}
              className="btn btn-primary btn-sm"
              onClick={async () => {
                setPdfLoading(true);
                setErrorMsg('');
                try {
                  const payloads = {};
                  for (const s of steps) payloads[s.stepKey] = s.payload || {};
                  const sigDoc = documents.find(
                    (d) =>
                      d.requirementCode === 'APPLICANT_SIGNATURE' &&
                      ['UPLOADED', 'VERIFIED', 'AVAILABLE_FOR_REVIEW'].includes(d.status)
                  );
                  const sigUrl = sigDoc ? `/api/v1/admin/documents/${sigDoc.id}/download` : '';
                  const blobUrl = await generateFilledApplicationPdf({
                    application: app,
                    stepPayloads: payloads,
                    bankDetails: payloads.bank_details || null,
                    signatureDataUrl: sigUrl,
                  });
                  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
                  setPdfUrl(blobUrl);
                } catch (err) {
                  setErrorMsg(err?.message || 'Unable to generate filled PDF.');
                } finally {
                  setPdfLoading(false);
                }
              }}
            >
              <FileText size={14} /> {pdfLoading ? 'Generating...' : 'Filled PDF'}
            </button>
            <Link to="/admin/applications" className="btn btn-outline btn-sm">
              <ArrowLeft size={14} /> Applications Queue
            </Link>
          </>
        }
      />

      <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
        <ApplicationStatusTracker status={app.status} />

        <div className="uf-tabs" role="tablist" aria-label="Case management sections">
          {CASE_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`uf-tab-btn ${tab === t.key ? 'active' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      {tab === 'overview' && (
        <div className="uf-two-col">
          <div className="uf-card" style={{ display: 'grid', gap: 16 }}>
            <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Application Action &amp; Decision</h3>

            {actionSuccess && (
              <div style={{ padding: '10px 14px', borderRadius: 8, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13 }}>
                {actionSuccess}
              </div>
            )}

            <form
              onSubmit={handleUnifiedAction}
              style={{
                display: 'grid',
                gap: 12,
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--uf-border)',
                background: 'var(--uf-surface-subtle)',
              }}
            >
              <FormField id="admUnifiedAction" label="Select Action / Status" required>
                <select
                  id="admUnifiedAction"
                  className="form-select"
                  value={unifiedAction}
                  onChange={(e) => setUnifiedAction(e.target.value)}
                >
                  <option value="INTAKE_REVIEW">Move to Under Review</option>
                  <option value="DOCUMENTS_REQUIRED">Request Documents / Re-upload</option>
                  <option value="APPROVED">Approve Loan Application</option>
                  <option value="DECLINED">Reject Loan Application</option>
                  <option value="CLOSED">Close Application</option>
                </select>
              </FormField>

              {unifiedAction === 'DOCUMENTS_REQUIRED' && documents.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid #fed7aa',
                    background: '#fff7ed',
                  }}
                >
                  <strong style={{ fontSize: 12.5, color: '#9a3412' }}>
                    Select which document(s) customer needs to re-upload:
                  </strong>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {documents.map((d) => {
                      const checked = selectedReuploadDocIds.includes(d.id);
                      const label = (d.requirementCode || d.documentCategory || 'DOCUMENT').replace(/_/g, ' ');
                      return (
                        <label
                          key={d.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 13,
                            color: '#0f172a',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedReuploadDocIds((prev) => [...prev, d.id]);
                              } else {
                                setSelectedReuploadDocIds((prev) => prev.filter((id) => id !== d.id));
                              }
                            }}
                          />
                          <span><strong>{label}</strong> ({d.status})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <FormField
                id="admActionRemark"
                label={unifiedAction === 'DOCUMENTS_REQUIRED' ? 'Message to Customer (Which document is needed)' : 'Remark / Audit Reason'}
                required
              >
                <textarea
                  id="admActionRemark"
                  rows={2}
                  className="form-textarea"
                  placeholder={
                    unifiedAction === 'DOCUMENTS_REQUIRED'
                      ? 'e.g. PAN Card photo is blur, please upload a clear copy.'
                      : unifiedAction === 'APPROVED'
                        ? 'e.g. Approved after document verification.'
                        : 'Enter remark or reason...'
                  }
                  value={actionRemark}
                  onChange={(e) => setActionRemark(e.target.value)}
                  required
                  minLength={3}
                />
              </FormField>

              {unifiedAction === 'APPROVED' && (
                <FormField id="admApprovedAmt" label="Approved Amount in INR (Optional)">
                  <input
                    id="admApprovedAmt"
                    className="form-input uf-tabular"
                    type="number"
                    min={1}
                    placeholder="e.g. 500000"
                    value={sanctionRupees}
                    onChange={(e) => setSanctionRupees(e.target.value)}
                  />
                </FormField>
              )}

              <button
                type="submit"
                disabled={transitioning || recordingOutcome}
                className="btn btn-sm"
                style={{
                  background:
                    unifiedAction === 'APPROVED'
                      ? '#065f46'
                      : unifiedAction === 'DECLINED'
                        ? '#991b1b'
                        : unifiedAction === 'DOCUMENTS_REQUIRED'
                          ? '#c2410c'
                          : '#102d4d',
                  color: '#ffffff',
                  border: 'none',
                  padding: '9px 14px',
                  fontWeight: 600,
                }}
              >
                {transitioning || recordingOutcome
                  ? 'Updating...'
                  : unifiedAction === 'APPROVED'
                    ? 'Approve Loan Application'
                    : unifiedAction === 'DECLINED'
                      ? 'Reject Loan Application'
                      : unifiedAction === 'DOCUMENTS_REQUIRED'
                        ? 'Request Documents from Customer'
                        : unifiedAction === 'CLOSED'
                          ? 'Close Application'
                          : 'Move to Under Review'}
              </button>
            </form>
          </div>

          <div className="uf-card" style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
            <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Case Notes &amp; Payment Compliance</h3>
            <div className="uf-banner-compliance">
              <strong>Payment Policy:</strong> No payment due &bull; Verified transactions only.
            </div>
            <form onSubmit={handleAddNote} style={{ display: 'grid', gap: 8 }}>
              <select aria-label="Note visibility" className="form-select" value={noteVis} onChange={(e) => setNoteVis(e.target.value)}>
                <option value="INTERNAL_ONLY">Internal Only (Never visible to customer)</option>
                <option value="CUSTOMER_SAFE">Customer-Safe Note</option>
              </select>
              <textarea rows={2} className="form-textarea" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} required placeholder="Add case note..." />
              <button type="submit" disabled={addingNote} className="btn btn-outline btn-sm">
                <MessageSquarePlus size={14} /> Add Note
              </button>
            </form>

            <div style={{ display: 'grid', gap: 8 }}>
              {notes.length === 0 ? (
                <EmptyState title="No notes yet" />
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      fontSize: 13.5,
                      borderLeft: n.visibility === 'INTERNAL_ONLY' ? '4px solid #b45309' : '4px solid var(--uf-blue)',
                      background: n.visibility === 'INTERNAL_ONLY' ? '#fffbeb' : '#f1f6fb',
                    }}
                  >
                    <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
                      {n.visibility === 'INTERNAL_ONLY' && <Lock size={12} />}
                      {n.visibility} &bull; {n.authorName || 'Officer'}
                    </div>
                    <div>{n.body}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'customer' && (
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Customer Profile &amp; Relationship Summary</h3>
          <div className="grid md-grid-3 gap-3" style={{ fontSize: 13.5 }}>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>Applicant Name</div>
              <strong>{customerProfile?.fullName || app.customerName}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>Mobile</div>
              <strong className="uf-tabular">{customerProfile?.mobileMasked || app.customerMobileMasked}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>Email (Masked)</div>
              <strong>{customerProfile?.emailMasked || app.customerEmailMasked || '—'}</strong>
            </div>
          </div>
          {customerApps.length > 0 && (
            <div style={{ borderTop: '1px solid var(--uf-border)', paddingTop: 12 }}>
              <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>
                Other Applications by Customer ({customerApps.length})
              </strong>
              <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                {customerApps.map((ca) => (
                  <div key={ca.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--uf-border)' }}>
                    <Link to={`/admin/applications/${ca.id}`}>
                      <strong className="uf-tabular">{ca.referenceCode}</strong> • {ca.productTitle}
                    </Link>
                    <StatusBadge status={ca.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'application' && (() => {
        const bankStep = steps.find((s) => s.stepKey === 'bank_details');
        const bankInfo = bankStep?.payload || null;
        return (
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          {bankInfo && (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid #a7f3d0',
                background: '#ecfdf5',
                display: 'grid',
                gap: 10,
              }}
            >
              <strong style={{ fontSize: 14, color: '#065f46' }}>
                Disbursement Bank Details (Customer Submitted)
              </strong>
              <div className="grid md-grid-3 gap-3" style={{ fontSize: 13 }}>
                <div>
                  <div style={{ fontSize: 11.5, color: '#047857' }}>Account Holder Name</div>
                  <strong>{bankInfo.accountHolderName}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: '#047857' }}>Account Number</div>
                  <strong className="uf-tabular">{bankInfo.accountNumber}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: '#047857' }}>IFSC Code</div>
                  <strong className="uf-tabular">{bankInfo.ifscCode}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: '#047857' }}>Bank &amp; Branch</div>
                  <strong>{bankInfo.bankName} — {bankInfo.branchName}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: '#047857' }}>Account Type</div>
                  <strong>{bankInfo.accountType}</strong>
                </div>
              </div>
            </div>
          )}
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Submitted Application Data</h3>
          {steps.length === 0 ? (
            <EmptyState title="No saved steps yet" />
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {steps
                .filter((s) => !['submissionSnapshot', 'submission_snapshot'].includes(s.stepKey))
                .map((s) => {
                  const entries = Object.entries(s.payload || {});
                  return (
                    <div
                      key={s.id}
                      style={{
                        padding: 14,
                        borderRadius: 10,
                        border: '1px solid var(--uf-border)',
                        background: 'var(--uf-bg)',
                        display: 'grid',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>
                          {s.stepKey.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim().toUpperCase()}
                        </strong>
                        <StatusBadge status={s.isComplete ? 'VERIFIED' : 'PENDING'} label={s.isComplete ? 'Completed' : 'In Progress'} />
                      </div>
                      <div className="grid md-grid-3 gap-3" style={{ fontSize: 13 }}>
                        {entries.map(([k, v]) => (
                          <div key={k}>
                            <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>{k}</div>
                            <strong style={{ wordBreak: 'break-word' }}>
                              {v === null || v === undefined || v === ''
                                ? '—'
                                : typeof v === 'object'
                                  ? JSON.stringify(v)
                                  : String(v)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
        );
      })()}

      {tab === 'documents' && (
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Uploaded Documents &amp; Verification</h3>
            <span className="uf-tabular" style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
              {documents.length} document{documents.length === 1 ? '' : 's'} attached
            </span>
          </div>
          {docNotice && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13 }}>
              {docNotice}
            </div>
          )}
          {documents.length === 0 ? (
            <EmptyState
              title="No documents uploaded yet"
              description="Documents uploaded by the customer in Step 5 or the Documents tab will appear here for review."
            />
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {documents.map((d) => {
                const canView = ['UPLOADED', 'AVAILABLE_FOR_REVIEW', 'VERIFIED', 'REJECTED'].includes(d.status);
                const canReview = ['UPLOADED', 'AVAILABLE_FOR_REVIEW'].includes(d.status);
                return (
                  <div
                    key={d.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 12,
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid var(--uf-border)',
                      background: '#fff',
                    }}
                  >
                    <div style={{ display: 'grid', gap: 3, minWidth: 200, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>
                          {(d.requirementCode || d.documentCategory || 'DOCUMENT').replace(/_/g, ' ')}
                        </strong>
                        <StatusBadge status={d.status} />
                      </div>
                      <span className="uf-tabular" style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
                        {d.originalFilename || d.requirementCode} {d.mimeType ? `• ${d.mimeType}` : ''}
                      </span>
                      {d.rejectionReasonSafe && (
                        <span style={{ fontSize: 12, color: '#b91c1c' }}>
                          Remark: {d.rejectionReasonSafe}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {canView && (
                        <a
                          href={`/api/v1/admin/documents/${d.id}/download`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textDecoration: 'none' }}
                        >
                          <ExternalLink size={13} /> View
                        </a>
                      )}
                      {canReview && (
                        <>
                          <button
                            type="button"
                            disabled={reviewingDoc}
                            className="btn btn-outline btn-sm"
                            style={{ color: '#065f46', borderColor: '#a7f3d0' }}
                            onClick={async () => {
                              setDocNotice('');
                              setErrorMsg('');
                              try {
                                await reviewDoc({ id: d.id, decision: 'VERIFIED', reasonSafe: 'Document verified' }).unwrap();
                                setDocNotice(`${d.requirementCode} marked VERIFIED.`);
                                await refetch();
                              } catch (err) {
                                setErrorMsg(getApiErrorMessage(err, 'Unable to verify document'));
                              }
                            }}
                          >
                            <FileCheck2 size={13} /> Verify
                          </button>
                          <button
                            type="button"
                            disabled={reviewingDoc}
                            className="btn btn-outline btn-sm"
                            style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                            onClick={async () => {
                              const reason = window.prompt(
                                `Why is ${d.requirementCode} rejected? (Customer will see this message and re-upload)`,
                                'Blur or unclear copy — please upload a new clear document.'
                              );
                              if (reason === null) return;
                              setDocNotice('');
                              setErrorMsg('');
                              try {
                                await reviewDoc({
                                  id: d.id,
                                  decision: 'REJECTED',
                                  reasonSafe: reason.trim() || 'Please re-upload a clearer copy.',
                                }).unwrap();
                                setDocNotice(`${d.requirementCode} marked FAILED/REJECTED. Customer prompted to re-upload.`);
                                await refetch();
                              } catch (err) {
                                setErrorMsg(getApiErrorMessage(err, 'Unable to reject document'));
                              }
                            }}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'staff' && (
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Assigned Case Owner &amp; Lead Attribution</h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>Assigned Staff Officer</div>
              <strong style={{ fontSize: 16, color: 'var(--uf-navy)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <UserCheck size={16} /> {app.assignedStaffName || 'Unassigned'}
              </strong>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {app.leadId && (
                <Link to={`/admin/leads/${app.leadId}`} className="btn btn-outline btn-sm">
                  View Source Lead
                </Link>
              )}
              <Link to="/admin/allocations" className="btn btn-outline btn-sm">
                Manage Allocations
              </Link>
            </div>
          </div>
        </div>
      )}

      {tab === 'communications' && (
        <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Customer Clarification Requests &amp; Safe Notes</h3>
          {infoRequests.length === 0 && customerSafeNotes.length === 0 ? (
            <EmptyState title="No customer communications recorded yet" />
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {infoRequests.map((r) => (
                <div key={r.id} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--uf-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong style={{ fontSize: 13 }}>{r.requestType}</strong>
                    <StatusBadge status={r.status} />
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5 }}>{r.messageToCustomer}</p>
                  {r.customerResponse && (
                    <div style={{ marginTop: 8, padding: '8px 10px', background: '#f0fdf4', borderRadius: 6, fontSize: 13 }}>
                      <strong>Customer Response:</strong> {r.customerResponse}
                    </div>
                  )}
                </div>
              ))}
              {customerSafeNotes.map((n) => (
                <div key={n.id} style={{ padding: 10, borderRadius: 8, background: '#f1f6fb', fontSize: 13 }}>
                  <strong>Customer-Safe Note:</strong> {n.body}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'transactions' && (
        <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Verified Payment Transactions</h3>
          <div className="uf-banner-compliance">
            Utkarsh Finance charges zero intermediary application fee. Authorized partner fees, if enabled, appear strictly as verified transactions.
          </div>
          {linkedPayments.length === 0 ? (
            <EmptyState title="No payment due or recorded" description="No gateway transaction records are linked to this application." />
          ) : (
            <DataTable
              columns={[
                { key: 'ref', header: 'Pay Ref', render: (p) => <strong className="uf-tabular">{p.referenceCode}</strong> },
                { key: 'cat', header: 'Category', render: (p) => p.category },
                { key: 'amt', header: 'Amount', render: (p) => <strong className="uf-tabular">{formatInrFromPaise(p.amountPaise)}</strong> },
                { key: 'st', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
                { key: 'dt', header: 'Recorded (IST)', render: (p) => <span className="uf-tabular">{formatIstDateTime(p.createdAt)}</span> },
              ]}
              rows={linkedPayments}
              rowKey={(p) => p.id}
            />
          )}
        </div>
      )}

      {tab === 'tickets' && (
        <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Related Support Tickets</h3>
          <DataTable
            columns={[
              { key: 'ref', header: 'Ticket Ref', render: (t) => <strong className="uf-tabular">{t.referenceCode}</strong> },
              { key: 'sub', header: 'Subject', render: (t) => t.subject },
              { key: 'st', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
              {
                key: 'open',
                header: 'Workspace',
                align: 'right',
                render: (t) => (
                  <Link to={`/admin/support/${t.id}`} className="btn btn-outline btn-sm">
                    Open Thread
                  </Link>
                ),
              },
            ]}
            rows={linkedTickets}
            rowKey={(t) => t.id}
            emptyTitle="No linked support tickets"
            emptyDescription="Tickets referencing this application code will appear here."
          />
        </div>
      )}

      {tab === 'activity' && (
        <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Case Activity &amp; Audit Timeline</h3>
          {statusHistory.length === 0 ? (
            <EmptyState title="No status transitions logged yet" />
          ) : (
            <ActivityTimeline
              items={statusHistory.map((h) => ({
                id: h.id,
                title: `${h.toStatus.replace(/_/g, ' ')} • by ${h.actorName || 'System'}`,
                subtitle: h.reason || h.customerSafeNote,
                timestamp: formatIstDateTime(h.createdAt),
                badgeStatus: h.toStatus,
              }))}
            />
          )}
        </div>
      )}

      <div className="uf-banner-compliance">
        <ShieldCheck size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 6 }} />
        Approval recorded only on lender confirmation. | No guaranteed approval. | No mandatory processing fee.
      </div>
      <AccessibleModal
        isOpen={Boolean(pdfUrl)}
        title={`Filled Loan Application — ${app.referenceCode}`}
        onClose={() => {
          if (pdfUrl) URL.revokeObjectURL(pdfUrl);
          setPdfUrl('');
        }}
        size="lg"
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
              <ExternalLink size={13} /> Open Full Tab
            </a>
            <a href={pdfUrl} download={`Utkarsh_Loan_Application_${app.referenceCode}.pdf`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
              Download PDF
            </a>
          </div>
          {pdfUrl && (
            <iframe
              title="Filled Loan Application PDF"
              src={pdfUrl}
              style={{ width: '100%', height: '68vh', border: '1px solid var(--uf-border)', borderRadius: 8 }}
            />
          )}
        </div>
      </AccessibleModal>
    </div>
  );
}
