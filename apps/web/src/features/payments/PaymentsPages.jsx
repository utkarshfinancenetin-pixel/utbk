import React, { useState } from 'react';
import { CreditCard, FileCheck2, FolderLock, Printer, ShieldCheck } from 'lucide-react';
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
  useGetCustomerPaymentsQuery,
  useReconcileAdminPaymentMutation,
  useReviewAdminDocumentMutation,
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

export function CustomerDocumentsPage() {
  const { data, isLoading, isError, error, refetch } = useGetCustomerApplicationsQuery({ limit: 50 });
  if (isLoading) return <LoadingSkeleton variant="table" rows={4} />;
  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load application documents.')}
        onRetry={refetch}
      />
    );
  }
  const apps = data?.data?.items || [];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Document Vault &amp; Verification Policy"
        subtitle="Default safe policy: Sensitive KYC and bank statements are routed directly to the regulated lending partner's portal upon handoff."
      />

      <div className="uf-banner-compliance">
        <FolderLock size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 6 }} />
        <strong>Privacy-First Verification:</strong> Raw Aadhaar, PAN PDFs, and bank statements are never stored here unnecessarily. Documents are shared directly with the regulated lending partner during official verification handoff.
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
          gap: 12,
        }}
      >
        {[
          { title: 'Identity & Address KYC', detail: 'PAN, Aadhaar, or Passport / Voter ID (submitted at lender portal)' },
          { title: 'Income Proof', detail: 'Recent salary slips, Form 16, or audited ITR for business loans' },
          { title: 'Banking Records', detail: 'Latest 6–12 months primary bank statement during verification' },
          { title: 'Business / Property Docs', detail: 'Udyam / GST registration or property papers where applicable' },
        ].map((item) => (
          <div key={item.title} className="uf-card" style={{ display: 'grid', gap: 5, padding: '14px 16px' }}>
            <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>{item.title}</strong>
            <span style={{ fontSize: 12.5, color: 'var(--uf-muted)', lineHeight: 1.45 }}>{item.detail}</span>
          </div>
        ))}
      </div>

      <DataTable
        columns={[
          { key: 'ref', header: 'Application Ref', render: (a) => <strong className="uf-tabular">{a.referenceCode}</strong> },
          { key: 'product', header: 'Product', render: (a) => a.productTitle },
          { key: 'mode', header: 'Verification Flow', render: () => 'Lender-Managed Verification Checklist' },
          { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
        ]}
        rows={apps}
        rowKey={(a) => a.id}
        emptyTitle="No active applications"
        emptyDescription="Start an application to see lender-specific document readiness requirements."
      />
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
        title="Application Document Checklists (Metadata-Only Safe)"
        subtitle="Local file collection stays gated by FEATURE_SENSITIVE_DOCUMENTS=false; track lender-managed checklist verification."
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
            render: (d) => (d.lenderManaged ? 'Lender-Managed' : 'Encrypted Vault'),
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
            render: (d) =>
              d.status === 'AVAILABLE_FOR_REVIEW' || d.status === 'LENDER_MANAGED' ? (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={async () => {
                    await reviewDoc({ id: d.id, decision: 'VERIFIED', reasonSafe: 'Checklist verified' }).unwrap();
                    setNotice(`${d.requirementCode} marked VERIFIED.`);
                  }}
                >
                  <FileCheck2 size={14} /> Mark Verified
                </button>
              ) : null,
          },
        ]}
        rows={docs}
        rowKey={(d) => d.id}
        emptyTitle="No document items"
        emptyDescription="Submitted applications generate product document checklist entries automatically."
      />
    </div>
  );
}
