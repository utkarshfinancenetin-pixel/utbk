import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useGetMeQuery, useLogoutAllMutation, useLogoutMutation } from '../../api/baseApi';
import { ErrorState, LoadingSkeleton } from '@utkarsh/ui';
import PortalShellLayout from '../../layouts/PortalShellLayout';

export default function RequirePortalAuth({
  allowedRoles,
  portalTitle,
  portalBadge,
  navItems,
}) {
  const { data, isLoading, isError, error } = useGetMeQuery();
  const [logout] = useLogoutMutation();
  const [logoutAll] = useLogoutAllMutation();

  if (isLoading) {
    return (
      <div className="uf-portal" style={{ padding: '32px 16px' }}>
        <div style={{ maxWidth: 960, margin: '0 auto', display: 'grid', gap: 16 }}>
          <LoadingSkeleton variant="cards" rows={3} />
          <LoadingSkeleton variant="table" rows={4} />
        </div>
      </div>
    );
  }

  if (isError || !data?.data?.user) {
    const status = error?.status;
    if (status === 401 || status === 403 || !data?.data?.user) {
      return <Navigate to="/auth/login" replace />;
    }
    return (
      <div style={{ padding: '32px 16px', maxWidth: 640, margin: '0 auto' }}>
        <ErrorState
          title="Unable to verify session"
          message="Please ensure the API server is running and sign in again."
        />
      </div>
    );
  }

  const user = data.data.user;
  const hasAllowedRole = user.roles.some((r) => allowedRoles.includes(r));

  if (!hasAllowedRole) {
    return (
      <div style={{ padding: '32px 16px', maxWidth: 640, margin: '0 auto' }}>
        <ErrorState
          title="403 — Access Denied"
          message={`Your signed-in role (${user.roles.join(', ')}) is not authorized for ${portalTitle}.`}
        />
        <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
          <Link to="/" className="btn btn-outline btn-sm">Public Site</Link>
          <button type="button" onClick={() => void logout()} className="btn btn-secondary btn-sm">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <PortalShellLayout
      portalTitle={portalTitle}
      portalBadge={portalBadge}
      navItems={navItems}
      userSummary={`${user.fullName} (${user.roles.join(', ')})`}
      userName={user.fullName}
      userRoles={user.roles}
      onLogout={() => void logout()}
      onLogoutAll={() => void logoutAll()}
    />
  );
}
