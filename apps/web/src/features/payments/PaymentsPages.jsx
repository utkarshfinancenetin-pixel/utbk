import React, { useState } from 'react';
import { CheckCircle2, CreditCard, ExternalLink, FileCheck2, FolderLock, Printer, ShieldCheck, UploadCloud } from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime } from '@utkarsh/contracts';
import {
  DataTable,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  PrintableDocumentSlip,
  SectionHeader,
  StatusBadge,
} from '@utkarsh/ui';
import { COMPANY_CONFIG } from '../../data/companyConfig';
import { getApiErrorMessage } from '../../errors';
import {
  useGetAdminDocumentsQuery,
  useGetAdminPaymentsQuery,
  useGetCustomerApplicationsQuery,
  useGetCustomerDocumentRequirementsQuery,
  useGetCustomerPaymentsQuery,
  useReconcileAdminPaymentMutation,
  useReviewAdminDocumentMutation,
  useUploadCustomerDocumentMutation,
} from '../../api/baseApi';

export function CustomerPaymentsPage() {
  const { data, isLoading, isError, error, refetch } = useGetCustomerPaymentsQuery();
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  if (isLoading) return <LoadingSkeleton variant="detail" rows={4} />;
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Unable to load payment records.')}
        onRetry={refetch}
      />
    );
  }

  const payload = data?.data;
  const payments = payload?.payments || [];
  const receipts = payload?.receipts || [];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Payments &amp; Verified Receipts"
        subtitle={payload?.noPaymentDueMessage || 'No intermediary submission or tracking fee required.'}
      />

      <div className="uf-kpi-grid">
        <MetricCard
          label="Payment Due"
          value="₹0"
          hint="No advance intermediary charge"
          icon={<CreditCard size={16} />}
          tone="success"
        />
        <MetricCard
          label="Verified Receipts"
          value={receipts.length}
          hint="Tamper-evident lender records"
          icon={<Printer size={16} />}
          tone="blue"
        />
        <MetricCard
          label="Payment Gateway Mode"
          value={payload?.paymentCollectionEnabled ? 'Authorized Lender Mode' : 'Disabled (Default Safe)'}
          hint="Regulated KFS terms apply"
          icon={<ShieldCheck size={16} />}
          tone="blue"
        />
      </div>

      <SectionHeader title="Payment Transaction Ledger" />
      <DataTable
        columns={[
          { key: 'ref', header: 'Reference', render: (p) => <strong className="uf-tabular">{p.referenceCode}</strong> },
          { key: 'app', header: 'Application', render: (p) => <span className="uf-tabular">{p.applicationReferenceCode}</span> },
          { key: 'cat', header: 'Category', render: (p) => p.category },
          { key: 'amt', header: 'Amount', render: (p) => <strong className="uf-tabular">{formatInrFromPaise(p.amountPaise)}</strong> },
          { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
          { key: 'date', header: 'Date (IST)', render: (p) => <span className="uf-tabular">{formatIstDateTime(p.createdAt)}</span> },
        ]}
        rows={payments}
        rowKey={(p) => p.id}
        emptyTitle="No payment due"
        emptyDescription="You have no active or historical fee transactions. Approved loan fees, if any, are disclosed directly by the regulated lending partner via a Key Fact Statement (KFS)."
      />

      {receipts.length > 0 && (
        <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Verified Payment Receipts</h3>
          {receipts.map((r) => (
            <div
              key={r.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                padding: '10px 0',
                borderBottom: '1px solid var(--uf-border)',
              }}
            >
              <div>
                <strong className="uf-tabular">{r.receiptNumber}</strong> &bull; {r.applicationReferenceCode} &bull;{' '}
                <strong className="uf-tabular">{formatInrFromPaise(r.amountPaise)}</strong>
                <div className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
                  Issued {formatIstDateTime(r.issuedAt)}
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedReceipt(r)}>
                <Printer size={14} /> View / Print Receipt
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedReceipt && (
        <PrintableDocumentSlip
          documentKind="VERIFIED_RECEIPT"
          referenceCode={selectedReceipt.receiptNumber}
          title="Verified Payment Receipt"
          issuedAtIst={formatIstDateTime(selectedReceipt.issuedAt)}
          legalEntityName={COMPANY_CONFIG.legalEntityName}
          udyamNumber={COMPANY_CONFIG.udyamNumber}
          applicantName={selectedReceipt.applicantName}
          fields={[
            { label: 'Application Ref', value: selectedReceipt.applicationReferenceCode },
            { label: 'Fee Category', value: selectedReceipt.category },
            { label: 'Verified Amount', value: formatInrFromPaise(selectedReceipt.amountPaise) },
            { label: 'Currency', value: selectedReceipt.currency },
            { label: 'Lender / Dest Ref', value: selectedReceipt.providerAccountRefMasked || 'Authorized Lender Account' },
            { label: 'Template Version', value: selectedReceipt.templateVersion },
          ]}
          disclaimer="This verified receipt acknowledges a recorded payment transaction only. Payment does NOT constitute loan sanction, approval, or disbursement guarantee."
        />
      )}
    </div>
  );
}

const CUSTOMER_DOC_SLOTS = [
  { key: 'PAN_CARD', category: 'KYC', title: 'PAN Card', required: true, hint: 'Clear photo or PDF of your Permanent Account Number card' },
  { key: 'AADHAAR_CARD', category: 'KYC', title: 'Aadhaar Card', required: true, hint: 'Front & back copy (PDF/JPG/PNG) for identity & address check' },
  { key: 'BANK_STATEMENT', category: 'BANKING', title: 'Bank Statement (6–12 Months)', required: true, hint: 'Primary bank account statement in PDF format' },
  { key: 'INCOME_PROOF', category: 'INCOME', title: 'Income Proof — 3 Year ITR', required: false, hint: 'Latest 3 years ITR acknowledgement, salary slips, or Form 16 (Optional)' },
  { key: 'BUSINESS_PROOF', category: 'BUSINESS', title: 'Business / Udyam / GST Proof', required: false, hint: 'Udyam certificate, GST registration, or shop license (if applicable)' },
  { key: 'APPLICANT_SIGNATURE', category: 'KYC', title: 'Applicant Handwritten Signature', required: false, hint: 'Sign on plain white paper & upload photo (PNG/JPG) — attached directly on your PDF form' },
];

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ACCEPTED_DOC_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function CustomerDocumentsPage() {
  const { data, isLoading, isError, error, refetch } = useGetCustomerApplicationsQuery({ limit: 50 });
  const [uploadDocument] = useUploadCustomerDocumentMutation();
  const apps = data?.data?.items || [];
  const [selectedAppId, setSelectedAppId] = useState('');
  const [uploadingKey, setUploadingKey] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadNotice, setUploadNotice] = useState('');

  const activeApp = apps.find((a) => a.id === selectedAppId) || apps[0] || null;
  const {
    data: docRes,
    isFetching: docsFetching,
    refetch: refetchDocs,
  } = useGetCustomerDocumentRequirementsQuery(activeApp?.id, {
    skip: !activeApp?.id,
  });

  const serverDocs = docRes?.data?.documents || [];
  const docByCode = new Map(serverDocs.map((d) => [d.requirementCode, d]));

  const handleFileChange = async (slot, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setUploadError('');
    setUploadNotice('');
    if (!file || !activeApp) return;

    if (!ACCEPTED_DOC_TYPES.includes(file.type)) {
      setUploadError(`${slot.title}: Only PDF, PNG, or JPG files are allowed.`);
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setUploadError(`${slot.title}: File size must be 5 MB or less.`);
      return;
    }

    setUploadingKey(slot.key);
    try {
      const contentBase64 = await fileToBase64(file);
      await uploadDocument({
        applicationId: activeApp.id,
        requirementCode: slot.key,
        documentCategory: slot.category,
        originalFileName: file.name,
        mimeType: file.type,
        contentBase64,
      }).unwrap();
      setUploadNotice(`${slot.title} uploaded securely to server storage.`);
      await refetchDocs();
    } catch (err) {
      setUploadError(getApiErrorMessage(err, `Failed to upload ${slot.title}. Please try again.`));
    } finally {
      setUploadingKey('');
    }
  };

  if (isLoading) return <LoadingSkeleton variant="table" rows={4} />;
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load application documents.')}
        onRetry={refetch}
      />
    );
  }

  const uploadedCount = CUSTOMER_DOC_SLOTS.filter((s) => {
    const doc = docByCode.get(s.key);
    return doc && ['UPLOADED', 'VERIFIED', 'AVAILABLE_FOR_REVIEW'].includes(doc.status);
  }).length;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Documents &amp; KYC Uploads"
        subtitle="Upload your PAN, Aadhaar, bank statement, and supporting documents securely for verification."
      />

      <div className="uf-banner-compliance">
        <FolderLock size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 6 }} />
        <strong>Encrypted Server Storage:</strong> Files are validated on the server and stored privately for authorized review only. Supported formats: PDF, PNG, JPG (max 5 MB per file).
      </div>

      {uploadError && <ErrorState message={uploadError} />}
      {uploadNotice && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            fontSize: 13.5,
            fontWeight: 500,
          }}
        >
          {uploadNotice}
        </div>
      )}

      {!activeApp ? (
        <div className="uf-card" style={{ padding: '24px 20px', textAlign: 'center', color: 'var(--uf-muted)' }}>
          No active applications yet. Start a loan application to upload your KYC and supporting documents.
        </div>
      ) : (
        <>
          <div className="uf-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, padding: '14px 16px' }}>
            <div style={{ display: 'grid', gap: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--uf-muted)', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                Selected Application
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>{activeApp.referenceCode}</strong>
                <span style={{ fontSize: 13, color: 'var(--uf-muted)' }}>{activeApp.productTitle}</span>
                <StatusBadge status={activeApp.status} />
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="uf-tabular" style={{ fontSize: 13, fontWeight: 600, color: 'var(--uf-navy)' }}>
                {docsFetching ? 'Syncing...' : `${uploadedCount} / ${CUSTOMER_DOC_SLOTS.length} Uploaded`}
              </span>
              {apps.length > 1 && (
                <select
                  aria-label="Select application for document upload"
                  className="form-select"
                  style={{ width: 'auto', minWidth: 220 }}
                  value={activeApp.id}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                >
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.referenceCode} — {app.productTitle}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
            {CUSTOMER_DOC_SLOTS.map((slot) => {
              const doc = docByCode.get(slot.key);
              const isUploaded = doc && ['UPLOADED', 'VERIFIED', 'AVAILABLE_FOR_REVIEW'].includes(doc.status);
              const isVerified = doc?.status === 'VERIFIED';
              const isRejected = doc?.status === 'REJECTED';
              const isBusy = uploadingKey === slot.key;
              const inputId = `uf-doc-upload-${slot.key}`;
              return (
                <div
                  key={slot.key}
                  className="uf-card"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 14,
                    padding: '16px 18px',
                  }}
                >
                  <div style={{ display: 'grid', gap: 4, minWidth: 220, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14.5, color: 'var(--uf-navy)' }}>{slot.title}</strong>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: slot.required ? '#fef3c7' : '#f1f5f9',
                          color: slot.required ? '#92400e' : '#475569',
                        }}
                      >
                        {slot.required ? 'Required' : 'Optional'}
                      </span>
                      {isVerified && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11.5,
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: '#dcfce7',
                            color: '#166534',
                          }}
                        >
                          <CheckCircle2 size={12} /> Verified
                        </span>
                      )}
                      {isUploaded && !isVerified && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11.5,
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: '#dbeafe',
                            color: '#1e40af',
                          }}
                        >
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      )}
                      {isRejected && (
                        <StatusBadge status="REJECTED" label="Re-upload Needed" />
                      )}
                    </div>
                    <span style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>{slot.hint}</span>
                    {doc && isUploaded && (
                      <div className="uf-tabular" style={{ fontSize: 12.5, color: '#0f172a', marginTop: 2 }}>
                        <strong>{doc.originalFilename || slot.title}</strong> &bull; Uploaded {formatIstDateTime(doc.updatedAt || doc.createdAt)}
                      </div>
                    )}
                    {isRejected && doc?.rejectionReasonSafe && (
                      <div style={{ fontSize: 12.5, color: '#b91c1c', marginTop: 2 }}>
                        Reason: {doc.rejectionReasonSafe}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {doc && (isUploaded || isRejected) && (
                      <a
                        href={`/api/v1/customer/applications/${activeApp.id}/documents/${doc.id}/download`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
                      >
                        <ExternalLink size={14} /> View
                      </a>
                    )}
                    <input
                      id={inputId}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      disabled={isBusy}
                      style={{ display: 'none' }}
                      onChange={(e) => handleFileChange(slot, e)}
                    />
                    <label
                      htmlFor={inputId}
                      className={isUploaded ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm'}
                      style={{
                        cursor: isBusy ? 'wait' : 'pointer',
                        opacity: isBusy ? 0.65 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        margin: 0,
                      }}
                    >
                      <UploadCloud size={14} /> {isBusy ? 'Uploading...' : isUploaded ? 'Replace' : 'Upload'}
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <DataTable
            columns={[
              { key: 'ref', header: 'Application Ref', render: (a) => <strong className="uf-tabular">{a.referenceCode}</strong> },
              { key: 'product', header: 'Product', render: (a) => a.productTitle },
              { key: 'mode', header: 'Upload Mode', render: () => 'Direct Encrypted Upload' },
              { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
            ]}
            rows={apps}
            rowKey={(a) => a.id}
            emptyTitle="No active applications"
            emptyDescription="Start an application to upload your KYC and supporting documents."
          />
        </>
      )}
    </div>
  );
}

export function AdminPaymentsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const { data, isLoading, isError, error, refetch } = useGetAdminPaymentsQuery(statusFilter ? { status: statusFilter } : {});
  const [reconcile] = useReconcileAdminPaymentMutation();
  const [selectedId, setSelectedId] = useState('');
  const [targetStatus, setTargetStatus] = useState('RECONCILIATION_REQUIRED');
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [notice, setNotice] = useState('');
  const [errMsg, setErrMsg] = useState('');

  if (isLoading) return <LoadingSkeleton variant="table" rows={5} />;
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load payment records.')}
        onRetry={refetch}
      />
    );
  }

  const items = data?.data?.items || [];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Payment Records &amp; Reconciliation"
        subtitle="Transaction amounts are immutable. Operators cannot manually convert FAILED records to SUCCESS_VERIFIED."
      />

      <FilterBar>
        <select
          aria-label="Filter payments by state"
          className="form-select"
          style={{ width: 'auto', minWidth: 200 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All States</option>
          <option value="INITIATED">Initiated</option>
          <option value="PENDING">Pending</option>
          <option value="SUCCESS_VERIFIED">Success Verified</option>
          <option value="FAILED">Failed</option>
          <option value="RECONCILIATION_REQUIRED">Reconciliation Required</option>
          <option value="REFUNDED">Refunded</option>
        </select>
      </FilterBar>

      {notice && <div className="uf-banner-compliance">{notice}</div>}
      {errMsg && <ErrorState message={errMsg} />}

      <DataTable
        columns={[
          { key: 'ref', header: 'Pay Ref', render: (p) => <strong className="uf-tabular">{p.referenceCode}</strong> },
          {
            key: 'app',
            header: 'Applicant / Application',
            render: (p) => `${p.customerName} (${p.applicationReferenceCode})`,
          },
          { key: 'amount', header: 'Amount', render: (p) => <strong className="uf-tabular">{formatInrFromPaise(p.amountPaise)}</strong> },
          { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
          {
            key: 'provider',
            header: 'Provider Ref',
            render: (p) => `${p.provider} • ${p.providerTransactionIdMasked || 'Pending'}`,
          },
          {
            key: 'action',
            header: 'Action',
            align: 'right',
            render: (p) => (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedId(p.id)}>
                Reconcile
              </button>
            ),
          },
        ]}
        rows={items}
        rowKey={(p) => p.id}
        emptyTitle="No payment records"
        emptyDescription="Customer fee collection is disabled by default; only authorized gateway events create records."
      />

      {selectedId && (
        <form
          className="uf-card"
          style={{ display: 'grid', gap: 12, borderTop: '3px solid var(--uf-orange)' }}
          onSubmit={async (e) => {
            e.preventDefault();
            setNotice('');
            setErrMsg('');
            try {
              await reconcile({ id: selectedId, targetStatus, reason, evidenceReference: evidence }).unwrap();
              setNotice('Payment reconciliation audit recorded.');
              setSelectedId('');
              setReason('');
              setEvidence('');
            } catch (err) {
              setErrMsg(getApiErrorMessage(err, 'Reconciliation rejected by compliance guard.'));
            }
          }}
        >
          <h3 style={{ margin: 0, color: 'var(--uf-navy)' }}>Audit Reconciliation for Selected Payment</h3>
          <div className="grid md-grid-3 gap-3">
            <FormField id="recStatus" label="Target State">
              <select id="recStatus" className="form-select" value={targetStatus} onChange={(e) => setTargetStatus(e.target.value)}>
                <option value="RECONCILIATION_REQUIRED">RECONCILIATION_REQUIRED</option>
                <option value="REFUND_PENDING">REFUND_PENDING</option>
                <option value="REFUNDED">REFUNDED</option>
                <option value="FAILED">FAILED</option>
                <option value="DISPUTED">DISPUTED</option>
              </select>
            </FormField>
            <FormField id="recEvid" label="Bank / Settlement Reference" required>
              <input id="recEvid" className="form-input" required minLength={3} placeholder="Reference ID..." value={evidence} onChange={(e) => setEvidence(e.target.value)} />
            </FormField>
            <FormField id="recReason" label="Audit Justification" required>
              <input id="recReason" className="form-input" required minLength={4} placeholder="Justification..." value={reason} onChange={(e) => setReason(e.target.value)} />
            </FormField>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary btn-sm">Record Adjustment</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedId('')}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

export function AdminDocumentsPage() {
  const { data, isLoading, isError, error, refetch } = useGetAdminDocumentsQuery({});
  const [reviewDoc] = useReviewAdminDocumentMutation();
  const [notice, setNotice] = useState('');

  if (isLoading) return <LoadingSkeleton variant="table" rows={5} />;
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load documents.')}
        onRetry={refetch}
      />
    );
  }
  const docs = data?.data?.items || [];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Application Documents &amp; KYC Review"
        subtitle="Inspect uploaded customer documents directly from encrypted server storage and mark them verified or rejected."
      />

      {notice && <div className="uf-banner-compliance">{notice}</div>}

      <DataTable
        columns={[
          {
            key: 'app',
            header: 'Application',
            render: (d) => <strong className="uf-tabular">{d.applicationRef || d.applicationReferenceCode}</strong>,
          },
          {
            key: 'req',
            header: 'Requirement',
            render: (d) => `${d.requirementCode} (${d.documentCategory})`,
          },
          {
            key: 'mode',
            header: 'Handling Mode',
            render: () => 'Encrypted Vault (S3)',
          },
          {
            key: 'status',
            header: 'Status',
            render: (d) => <StatusBadge status={d.status} />,
          },
          {
            key: 'action',
            header: 'Review Action',
            align: 'right',
            render: (d) => (
              <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {['UPLOADED', 'AVAILABLE_FOR_REVIEW', 'VERIFIED', 'REJECTED'].includes(d.status) && (
                  <a
                    href={`/api/v1/admin/documents/${d.id}/download`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                  >
                    <ExternalLink size={14} /> View
                  </a>
                )}
                {['UPLOADED', 'AVAILABLE_FOR_REVIEW'].includes(d.status) && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        await reviewDoc({ id: d.id, decision: 'VERIFIED', reasonSafe: 'Document verified' }).unwrap();
                        setNotice(`${d.requirementCode} marked VERIFIED.`);
                      }}
                    >
                      <FileCheck2 size={14} /> Verify
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                      onClick={async () => {
                        await reviewDoc({ id: d.id, decision: 'REJECTED', reasonSafe: 'Please re-upload a clearer copy.' }).unwrap();
                        setNotice(`${d.requirementCode} marked REJECTED.`);
                      }}
                    >
                      Reject
                    </button>
                  </>
                )}
              </div>
            ),
          },
        ]}
        rows={docs}
        rowKey={(d) => d.id}
        emptyTitle="No document items"
        emptyDescription="Customer uploads appear here automatically for verification."
      />
    </div>
  );
}
