import React from 'react';
import { Check, CheckCircle2, FileText } from 'lucide-react';
import { StatusBadge } from './feedback.js';

export function FormField({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id?: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {label}
        {required && <span style={{ color: 'var(--uf-orange)', marginLeft: 3 }}>*</span>}
      </label>
      {children}
      {hint && !error && (
        <div style={{ fontSize: 12, color: 'var(--uf-muted)', marginTop: 4 }}>{hint}</div>
      )}
      {error && (
        <div className="field-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

export interface FormStepItem {
  key: string | number;
  title: string;
  description?: string;
}

export function FormStepper({
  steps,
  currentIndex,
  completedKeys,
  onSelectStep,
}: {
  steps: FormStepItem[];
  currentIndex: number;
  completedKeys?: Set<string | number>;
  onSelectStep?: (index: number) => void;
}) {
  return (
    <nav className="uf-stepper" aria-label="Application progress steps">
      {steps.map((step, idx) => {
        const isCurrent = idx === currentIndex;
        const isCompleted = completedKeys ? completedKeys.has(step.key) : idx < currentIndex;
        return (
          <button
            key={step.key}
            type="button"
            disabled={!onSelectStep}
            onClick={() => onSelectStep?.(idx)}
            className={`uf-step-item ${isCurrent ? 'active' : isCompleted ? 'completed' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className="uf-step-num">
              {isCompleted && !isCurrent ? <Check size={13} strokeWidth={2.5} /> : idx + 1}
            </span>
            <span style={{ display: 'grid', gap: 2 }}>
              <span style={{ fontSize: 13.5, fontWeight: isCurrent ? 700 : 600, color: 'var(--uf-navy)' }}>
                {step.title}
              </span>
              {step.description && (
                <span style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{step.description}</span>
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function resolveTrackerStage(status: string): number {
  if (status === 'DRAFT') return 0;
  if (status === 'SUBMITTED') return 1;
  if (
    [
      'INTAKE_REVIEW',
      'DOCUMENTS_REQUIRED',
      'READY_FOR_AUTHORIZED_LENDER',
      'SENT_TO_LENDER',
      'UNDER_LENDER_REVIEW',
    ].includes(status)
  ) {
    return 2;
  }
  if (
    [
      'APPROVED',
      'REJECTED',
      'CLOSED',
      'LENDER_DECISION_RECORDED',
      'LENDER_CONFIRMED_APPROVED',
      'LENDER_CONFIRMED_DECLINED',
      'LENDER_CONFIRMED_OTHER',
    ].includes(status)
  ) {
    return 3;
  }
  return 1;
}

function resolveDecisionLabel(status: string): string {
  if (status === 'APPROVED' || status === 'LENDER_CONFIRMED_APPROVED') return 'Approved';
  if (status === 'REJECTED' || status === 'LENDER_CONFIRMED_DECLINED') return 'Rejected';
  if (status === 'CLOSED') return 'Closed';
  return 'Decision';
}

export function ApplicationStatusTracker({ status }: { status: string }) {
  const activeStage = resolveTrackerStage(status);
  const stages = ['Draft', 'Submitted', 'Under Review', resolveDecisionLabel(status)];
  return (
    <div className="uf-tracker-grid" role="list" aria-label="Application lifecycle stages">
      {stages.map((label, idx) => {
        const isFinalApproved = idx === 3 && (status === 'APPROVED' || status === 'LENDER_CONFIRMED_APPROVED');
        const isFinalRejected = idx === 3 && (status === 'REJECTED' || status === 'LENDER_CONFIRMED_DECLINED');
        const cls = idx < activeStage ? 'completed' : idx === activeStage ? 'current' : '';
        return (
          <div key={label} role="listitem" className={`uf-tracker-step ${cls}`}>
            <CheckCircle2
              size={14}
              style={{
                flexShrink: 0,
                color: isFinalApproved
                  ? '#059669'
                  : isFinalRejected
                    ? '#dc2626'
                    : idx === activeStage
                      ? 'var(--uf-orange)'
                      : idx < activeStage
                        ? 'var(--uf-navy)'
                        : 'var(--uf-subtle)',
              }}
            />
            <span>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

export interface TimelineEntry {
  id: string;
  title: string;
  subtitle?: string | null;
  timestamp: string;
  badgeStatus?: string;
  accent?: boolean;
}

export function ActivityTimeline({ items }: { items: TimelineEntry[] }) {
  return (
    <div className="uf-timeline">
      {items.map((item) => (
        <div key={item.id} className="uf-timeline-item">
          <div className={`uf-timeline-dot ${item.accent ? 'tone-accent' : ''}`} />
          <div style={{ paddingBottom: 8, borderBottom: '1px solid #eef3f7' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>{item.title}</strong>
              <span className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
                {item.timestamp}
              </span>
            </div>
            {item.badgeStatus && (
              <div style={{ marginTop: 4 }}>
                <StatusBadge status={item.badgeStatus} />
              </div>
            )}
            {item.subtitle && (
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--uf-muted)' }}>
                {item.subtitle}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export interface DocumentChecklistItem {
  id?: string;
  requirementCode: string;
  documentCategory: string;
  status: string;
  lenderManaged?: boolean;
  isMandatory?: boolean;
  notesSafe?: string | null;
}

export function DocumentChecklist({
  items,
  actionRenderer,
}: {
  items: DocumentChecklistItem[];
  actionRenderer?: (item: DocumentChecklistItem) => React.ReactNode;
}) {
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {items.map((doc) => (
        <div
          key={doc.id ?? doc.requirementCode}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            padding: '12px 14px',
            borderRadius: 'var(--uf-radius-md)',
            border: '1px solid var(--uf-border)',
            background: 'var(--uf-surface)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <FileText size={16} style={{ color: 'var(--uf-blue)', marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--uf-ink)' }}>
                {doc.requirementCode} ({doc.documentCategory})
                {doc.isMandatory && <span style={{ color: 'var(--uf-orange)', marginLeft: 4 }}>*</span>}
              </div>
              <div style={{ fontSize: 12, color: 'var(--uf-muted)', marginTop: 2 }}>
                {doc.lenderManaged ? 'Handled securely by authorized lender partner' : 'Encrypted intake vault'}
                {doc.notesSafe ? ` • ${doc.notesSafe}` : ''}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <StatusBadge status={doc.status} />
            {actionRenderer?.(doc)}
          </div>
        </div>
      ))}
    </div>
  );
}
