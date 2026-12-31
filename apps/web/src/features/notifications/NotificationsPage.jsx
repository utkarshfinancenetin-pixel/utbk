import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { formatIstDateTime } from '@utkarsh/contracts';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from '@utkarsh/ui';
import {
  baseApi,
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../../api/baseApi';
import { API_CONFIG } from '../../constants';
import { getApiErrorMessage } from '../../errors';

export function NotificationsPage() {
  const dispatch = useDispatch();
  const [filterMode, setFilterMode] = useState('ALL');
  const { data, isLoading, isError, error, refetch } = useGetNotificationsQuery(
    { limit: 40 },
    { pollingInterval: 30000 }
  );
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();

  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return undefined;
    const es = new EventSource(API_CONFIG.SSE_EVENTS_URL, { withCredentials: true });
    es.addEventListener('hint', () => {
      dispatch(baseApi.util.invalidateTags(['Notifications']));
    });
    return () => es.close();
  }, [dispatch]);

  const items = data?.data?.items ?? [];
  const unread = data?.data?.unreadCount ?? 0;
  const visibleItems = filterMode === 'UNREAD' ? items.filter((n) => !n.readAt) : items;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Notification Inbox"
        subtitle={`${unread} unread update(s) • Real-time operational and status notifications.`}
        actions={
          unread > 0 ? (
            <button type="button" disabled={markingAll} onClick={() => void markAllRead()} className="btn btn-outline btn-sm">
              <CheckCheck size={15} /> Mark All Read
            </button>
          ) : null
        }
      />

      <div className="uf-tabs" role="tablist" aria-label="Filter notifications">
        <button
          type="button"
          role="tab"
          aria-selected={filterMode === 'ALL'}
          className={`uf-tab-btn ${filterMode === 'ALL' ? 'active' : ''}`}
          onClick={() => setFilterMode('ALL')}
        >
          All ({items.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filterMode === 'UNREAD'}
          className={`uf-tab-btn ${filterMode === 'UNREAD' ? 'active' : ''}`}
          onClick={() => setFilterMode('UNREAD')}
        >
          Unread ({unread})
        </button>
      </div>

      {isLoading && <LoadingSkeleton variant="table" rows={4} />}
      {isError && (
        <ErrorState
          message={getApiErrorMessage(error, 'Unable to load notifications')}
          onRetry={refetch}
        />
      )}
      {!isLoading && !isError && visibleItems.length === 0 && (
        <EmptyState
          title={filterMode === 'UNREAD' ? 'All caught up' : 'No notifications yet'}
          description="Authorized status updates, assignment events, and support alerts arrive here."
        />
      )}
      {!isLoading && !isError && visibleItems.length > 0 && (
        <div style={{ display: 'grid', gap: 10 }}>
          {visibleItems.map((n) => (
            <div
              key={n.id}
              className="uf-card"
              style={{
                borderLeft: n.readAt ? '3px solid var(--uf-border)' : '3px solid var(--uf-orange)',
                background: n.readAt ? '#ffffff' : '#fffaf4',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Bell size={14} style={{ color: n.readAt ? 'var(--uf-muted)' : 'var(--uf-orange)', flexShrink: 0 }} />
                  <strong style={{ color: 'var(--uf-navy)', fontSize: 14 }}>{n.title}</strong>
                </div>
                <p style={{ margin: '4px 0', fontSize: 13.5, color: 'var(--uf-ink)' }}>{n.message}</p>
                <span className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
                  {formatIstDateTime(n.createdAt)}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {n.actionUrl && (
                  <Link to={n.actionUrl} className="btn btn-outline btn-sm">
                    View
                  </Link>
                )}
                {!n.readAt && (
                  <button type="button" onClick={() => void markRead(n.id)} className="btn btn-secondary btn-sm">
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
