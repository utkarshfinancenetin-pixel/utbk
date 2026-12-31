import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Inbox,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warn' | 'error';

const TONE_MAP: Record<string, StatusTone> = {
  NEW: 'info',
  QUEUED: 'warn',
  ASSIGNED: 'info',
  CONTACT_ATTEMPTED: 'info',
  CONTACTED: 'info',
  INTERESTED: 'success',
  APPLICATION_STARTED: 'success',
  CONVERTED: 'success',
  FOLLOW_UP_SCHEDULED: 'warn',
  DUPLICATE_REVIEW: 'warn',
  CLOSED_NOT_INTERESTED: 'neutral',
  UNREACHABLE: 'error',
  WITHDRAWN: 'neutral',
  DRAFT: 'neutral',
  SUBMITTED: 'info',
  INTAKE_REVIEW: 'info',
  DOCUMENTS_REQUIRED: 'warn',
  READY_FOR_AUTHORIZED_LENDER: 'info',
  SENT_TO_LENDER: 'info',
  UNDER_LENDER_REVIEW: 'warn',
  LENDER_DECISION_RECORDED: 'info',
  LENDER_CONFIRMED_APPROVED: 'success',
  LENDER_CONFIRMED_DECLINED: 'error',
  LENDER_CONFIRMED_OTHER: 'warn',
  CLOSED: 'neutral',
  OPEN: 'warn',
  IN_PROGRESS: 'info',
  WAITING_FOR_CUSTOMER: 'warn',
  ESCALATED: 'error',
  RESOLVED: 'success',
  REOPENED: 'warn',
  AVAILABLE: 'success',
  BUSY: 'warn',
  OFFLINE: 'neutral',
  ON_LEAVE: 'warn',
  INACTIVE: 'error',
  VERIFIED: 'success',
  REJECTED: 'error',
  REPLACEMENT_REQUIRED: 'warn',
  AVAILABLE_FOR_REVIEW: 'info',
  LENDER_MANAGED: 'info',
  COMPLETED: 'success',
  SUCCESS_VERIFIED: 'success',
  FAILED: 'error',
  NOT_APPLICABLE: 'neutral',
  PENDING: 'warn',
  APPROVED: 'success',
};

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const tone = TONE_MAP[status] ?? 'neutral';
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'error'
        ? XCircle
        : tone === 'warn'
          ? Clock
          : tone === 'info'
            ? AlertCircle
            : Clock;

  return (
    <span className={`uf-badge uf-badge-${tone}`} data-status={status}>
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
      <span>{label ?? status.replace(/_/g, ' ')}</span>
    </span>
  );
}

export function LoadingSkeleton({
  rows = 4,
  variant = 'table',
}: {
  rows?: number;
  variant?: 'table' | 'cards' | 'detail';
}) {
  if (variant === 'cards') {
    return (
      <div className="uf-kpi-grid" role="status" aria-live="polite" aria-label="Loading metrics">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="uf-metric-card">
            <div className="uf-skeleton-bar" style={{ height: 12, width: '50%' }} />
            <div className="uf-skeleton-bar" style={{ height: 28, width: '38%', marginTop: 6 }} />
            <div className="uf-skeleton-bar" style={{ height: 10, width: '72%', marginTop: 6 }} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="uf-card" role="status" aria-live="polite" aria-label="Loading content" style={{ display: 'grid', gap: 12 }}>
      <div className="uf-skeleton-bar" style={{ height: 16, width: '32%' }} />
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="uf-skeleton-bar"
          style={{ height: variant === 'detail' ? 18 : 36, width: '100%' }}
        />
      ))}
    </div>
  );
}

export function LoadingState({ message = 'Loading data...' }: { message?: string }) {
  return (
    <div role="status" aria-live="polite" style={{ display: 'grid', gap: 12 }}>
      <LoadingSkeleton variant="table" rows={3} />
      <p style={{ margin: 0, color: 'var(--uf-muted)', fontSize: 13, textAlign: 'center' }}>{message}</p>
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="uf-card"
      role="alert"
      style={{
        borderColor: 'var(--uf-error-bd)',
        background: 'var(--uf-error-bg)',
        color: 'var(--uf-error-fg)',
        padding: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <ShieldAlert size={18} strokeWidth={2} style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: 1 }}>
          <strong style={{ display: 'block', marginBottom: 4, fontSize: 14 }}>{title}</strong>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--uf-error-fg)' }}>{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="btn btn-outline btn-sm"
              style={{ marginTop: 12 }}
            >
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="uf-card" style={{ textAlign: 'center', padding: '40px 24px' }}>
      <Inbox size={28} strokeWidth={1.75} style={{ color: 'var(--uf-subtle)', margin: '0 auto 12px' }} />
      <h4 style={{ margin: '0 0 4px', color: 'var(--uf-navy)', fontSize: 16 }}>{title}</h4>
      {description && (
        <p style={{ margin: '0 auto 16px', maxWidth: 440, color: 'var(--uf-muted)', fontSize: 13.5 }}>
          {description}
        </p>
      )}
      {action}
    </div>
  );
}

export function AccessibleModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const dialogRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    triggerRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      triggerRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="uf-dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="uf-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid var(--uf-border)',
            paddingBottom: 12,
            marginBottom: 16,
          }}
        >
          <h3 style={{ margin: 0, color: 'var(--uf-navy)', fontSize: 18, fontWeight: 700 }}>{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn btn-outline btn-sm"
          >
            <X size={15} /> Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function DetailDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const drawerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    drawerRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="uf-drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={drawerRef}
        className="uf-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, borderBottom: '1px solid var(--uf-border)', paddingBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, color: 'var(--uf-navy)', fontSize: 18, fontWeight: 700 }}>{title}</h3>
            {subtitle && <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--uf-muted)' }}>{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close drawer" className="btn btn-outline btn-sm">
            <X size={15} /> Close
          </button>
        </div>
        <div style={{ flex: 1, display: 'grid', gap: 16, alignContent: 'start' }}>{children}</div>
      </aside>
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmTone = 'primary',
  loading = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: 'primary' | 'danger' | 'secondary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  return (
    <AccessibleModal open={open} title={title} onClose={onCancel}>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--uf-ink)' }}>{message}</p>
      {children}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn btn-sm ${confirmTone === 'danger' ? 'btn-danger' : confirmTone === 'secondary' ? 'btn-secondary' : 'btn-primary'}`}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </AccessibleModal>
  );
}
