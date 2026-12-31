import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { formatIstDateTime } from '@utkarsh/contracts';
import {
  DataTable,
  ErrorState,
  FilterBar,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  StatusBadge,
} from '@utkarsh/ui';
import { ADMIN_SETTINGS_LINKS } from '../../constants';
import { useGetAdminAuditQuery } from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

export function AdminAuditPage() {
  const { pathname } = useLocation();
  const [outcome, setOutcome] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 30;

  const { data, isLoading, isError, error, refetch } = useGetAdminAuditQuery({
    limit,
    offset,
    ...(outcome ? { outcome } : {}),
    ...(actionFilter.trim() ? { action: actionFilter.trim() } : {}),
  });

  const items = data?.data?.items ?? [];
  const total = data?.meta?.pagination?.total ?? items.length;

  const columns = [
    {
      key: 'createdAt',
      header: 'Timestamp (IST)',
      sortable: true,
      sortValue: (log) => log.createdAt,
      render: (log) => (
        <span className="uf-tabular" style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
          {formatIstDateTime(log.createdAt)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      sortable: true,
      sortValue: (log) => log.action,
      render: (log) => <code style={{ fontSize: 12.5, color: 'var(--uf-navy)' }}>{log.action}</code>,
    },
    {
      key: 'actor',
      header: 'Actor',
      sortable: true,
      sortValue: (log) => log.actorName || 'System',
      render: (log) => <strong>{log.actorName || 'System'}</strong>,
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (log) => (
        <span className="uf-tabular" style={{ fontSize: 13 }}>
          {log.entityType} {log.entityId ? `• ${log.entityId.slice(0, 8)}...` : ''}
        </span>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      sortable: true,
      sortValue: (log) => log.outcome,
      render: (log) => (
        <StatusBadge
          status={log.outcome === 'SUCCESS' ? 'VERIFIED' : log.outcome === 'DENIED' ? 'REJECTED' : 'PENDING'}
          label={log.outcome}
        />
      ),
    },
    {
      key: 'requestId',
      header: 'Correlation ID',
      render: (log) => (
        <code className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
          {log.requestId ? log.requestId.slice(0, 14) : '—'}
        </code>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Immutable Security &amp; Operational Audit"
        subtitle="Redacted actor, action, scope, entity, request ID, and outcome trails."
        actions={
          <span className="uf-badge uf-badge-info">
            <ShieldCheck size={12} /> Read-Only Ledger
          </span>
        }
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

      <FilterBar>
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={actionFilter}
            onChange={(val) => {
              setActionFilter(val);
              setOffset(0);
            }}
            placeholder="Filter by action code (e.g. application.submitted)..."
            ariaLabel="Filter audit by action"
          />
        </div>
        <select
          aria-label="Filter by audit outcome"
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={outcome}
          onChange={(e) => {
            setOutcome(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All Outcomes</option>
          <option value="SUCCESS">Success</option>
          <option value="DENIED">Denied</option>
          <option value="ERROR">Error</option>
        </select>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={6} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load audit log')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(log) => log.id}
          emptyTitle="No audit events found"
          emptyDescription="Operational and security actions appear here automatically."
          pagination={{ total, limit, offset, onOffsetChange: setOffset }}
        />
      )}
    </div>
  );
}
