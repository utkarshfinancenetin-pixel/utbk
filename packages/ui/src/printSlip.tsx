import React from 'react';
import { Printer, ShieldCheck } from 'lucide-react';

export interface PrintableDocumentSlipProps {
  documentKind: 'ENQUIRY_ACKNOWLEDGEMENT' | 'APPLICATION_ACKNOWLEDGEMENT' | 'VERIFIED_RECEIPT';
  referenceCode: string;
  title: string;
  issuedAtIst: string;
  legalEntityName: string;
  udyamNumber: string;
  applicantName: string;
  fields: Array<{ label: string; value: string }>;
  disclaimer: string;
  downloadUrl?: string;
  downloadLabel?: string;
  onDownloadFilledPdf?: () => void;
  downloadLoading?: boolean;
}

/**
 * Reusable print-safe acknowledgement & verified receipt slip preserving
 * Utkarsh Finance print layout (@media print hides chrome and keeps clean card).
 */
export function PrintableDocumentSlip({
  documentKind,
  referenceCode,
  title,
  issuedAtIst,
  legalEntityName,
  udyamNumber,
  applicantName,
  fields,
  disclaimer,
  downloadUrl,
  downloadLabel,
  onDownloadFilledPdf,
  downloadLoading,
}: PrintableDocumentSlipProps) {
  const badgeText =
    documentKind === 'VERIFIED_RECEIPT'
      ? 'Verified Payment Receipt (Not a Loan Sanction)'
      : documentKind === 'APPLICATION_ACKNOWLEDGEMENT'
        ? 'Application Submission Acknowledgement (Not a Sanction Letter)'
        : 'Enquiry Acknowledgement Slip';

  return (
    <div className="uf-card uf-print-only-container" style={{ borderTop: '4px solid var(--uf-orange)' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1rem',
          borderBottom: '1px solid var(--uf-border)',
          paddingBottom: '1rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <span className="uf-badge uf-badge-warn" style={{ marginBottom: '0.5rem' }}>
            {badgeText}
          </span>
          <h2 style={{ margin: '0 0 0.25rem', color: 'var(--uf-navy)', fontSize: '1.35rem' }}>{title}</h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--uf-muted)' }}>
            {legalEntityName} • Udyam MSME: {udyamNumber}
          </p>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--uf-orange)', textTransform: 'uppercase' }}>
            Reference ID
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--uf-navy)' }}>{referenceCode}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--uf-muted)' }}>Issued: {issuedAtIst}</div>
        </div>
      </div>

      <p style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>
        Issued for: <strong>{applicantName}</strong>
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        {fields.map((item) => (
          <div
            key={item.label}
            style={{
              background: '#f8fafc',
              border: '1px solid var(--uf-border)',
              borderRadius: '8px',
              padding: '0.75rem',
            }}
          >
            <div style={{ fontSize: '0.74rem', color: 'var(--uf-muted)', fontWeight: 600 }}>{item.label}</div>
            <div style={{ fontSize: '0.92rem', color: 'var(--uf-navy)', fontWeight: 700 }}>{item.value}</div>
          </div>
        ))}
      </div>

      <div className="uf-banner-compliance" style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
        <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{disclaimer}</span>
      </div>

      <div className="uf-no-print" style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
        {onDownloadFilledPdf && (
          <button
            type="button"
            disabled={downloadLoading}
            onClick={onDownloadFilledPdf}
            className="btn btn-primary btn-sm"
          >
            {downloadLoading ? 'Preparing PDF...' : downloadLabel || 'Download Filled Form (PDF)'}
          </button>
        )}
        {downloadUrl && !onDownloadFilledPdf && (
          <a
            href={downloadUrl}
            download
            className="btn btn-primary btn-sm"
            style={{ textDecoration: 'none' }}
          >
            {downloadLabel || 'Download Form (PDF)'}
          </a>
        )}
        <button type="button" onClick={() => window.print()} className="btn btn-outline btn-sm">
          <Printer size={15} /> Print / Save PDF
        </button>
      </div>
    </div>
  );
}
