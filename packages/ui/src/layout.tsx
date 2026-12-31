import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="uf-page-header">
      <div style={{ minWidth: 0 }}>
        <h1 className="uf-page-title">{title}</h1>
        {subtitle && <p className="uf-page-subtitle">{subtitle}</p>}
      </div>
      {actions && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="uf-section-header">
      <div style={{ minWidth: 0 }}>
        <h2 className="uf-section-title">{title}</h2>
        {subtitle && <p className="uf-section-subtitle">{subtitle}</p>}
      </div>
      {actions && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'blue' | 'accent' | 'success' | 'warn';
}) {
  const toneClass = tone === 'blue' ? '' : `tone-${tone}`;
  return (
    <div className="uf-metric-card">
      <div className="uf-metric-top">
        <span className="uf-metric-label">{label}</span>
        {icon && <span className={`uf-metric-icon ${toneClass}`}>{icon}</span>}
      </div>
      <div className="uf-metric-value">{value}</div>
      {hint && <div className="uf-metric-hint">{hint}</div>}
    </div>
  );
}

export interface NotificationItemPreview {
  id: string;
  title: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
  actionUrl?: string | null;
}

export function NotificationDropdown({
  unreadCount,
  items,
  inboxTo,
  onOpenItem,
  onMarkAllRead,
  renderLink,
}: {
  unreadCount: number;
  items: NotificationItemPreview[];
  inboxTo: string;
  onOpenItem?: (item: NotificationItemPreview) => void;
  onMarkAllRead?: () => void;
  renderLink: (to: string, label: React.ReactNode, onClick?: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div className="uf-dropdown-wrap" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn btn-outline btn-sm"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        style={{ position: 'relative', paddingInline: 10 }}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            style={{
              background: 'var(--uf-orange)',
              color: '#ffffff',
              borderRadius: 9999,
              fontSize: 11,
              fontWeight: 700,
              minWidth: 18,
              height: 18,
              padding: '0 5px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="uf-dropdown-menu" role="menu" aria-label="Recent notifications">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px 8px', borderBottom: '1px solid var(--uf-border)' }}>
            <strong style={{ fontSize: 13, color: 'var(--uf-navy)' }}>Notifications</strong>
            {unreadCount > 0 && onMarkAllRead && (
              <button
                type="button"
                onClick={onMarkAllRead}
                style={{ background: 'none', border: 'none', color: 'var(--uf-blue)', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <CheckCheck size={13} /> Mark all read
              </button>
            )}
          </div>

          <div style={{ maxHeight: 280, overflowY: 'auto', display: 'grid', gap: 4, padding: '6px 0' }}>
            {items.length === 0 ? (
              <div style={{ padding: '16px 8px', textAlign: 'center', fontSize: 13, color: 'var(--uf-muted)' }}>
                No recent notifications
              </div>
            ) : (
              items.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenItem?.(item);
                  }}
                  style={{
                    textAlign: 'left',
                    border: 'none',
                    background: item.readAt ? 'transparent' : 'var(--uf-blue-tint)',
                    borderRadius: 6,
                    padding: '8px 10px',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: item.readAt ? 500 : 700, color: 'var(--uf-ink)' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--uf-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.message}
                  </div>
                </button>
              ))
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--uf-border)', paddingTop: 6, textAlign: 'center' }}>
            {renderLink(inboxTo, 'Open Full Notification Center', () => setOpen(false))}
          </div>
        </div>
      )}
    </div>
  );
}
