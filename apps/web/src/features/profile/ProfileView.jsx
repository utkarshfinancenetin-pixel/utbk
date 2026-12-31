import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Camera,
  ChevronRight,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { formatIstDateTime, maskPhone } from '@utkarsh/contracts';
import {
  ConfirmationDialog,
  DataTable,
  ErrorState,
  FormField,
  LoadingSkeleton,
  SectionHeader,
} from '@utkarsh/ui';
import {
  useGetMeQuery,
  useLogoutAllMutation,
  useUpdateMeMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';
import avatarPlaceholder from '../../assets/avatar-placeholder.svg';

const VARIANT_CONFIG = {
  customer: {
    bannerClass: 'uf-profile-banner-customer',
    portalLabel: 'Customer Account',
    roleFallback: 'CUSTOMER',
    subtitle: 'Verified applicant profile with real-time application tracking and secure document access.',
    quickLinks: [
      { label: 'My Loan Applications', hint: 'Track submitted & draft applications', to: '/customer/applications' },
      { label: 'Documents Vault', hint: 'Upload & verify KYC documents', to: '/customer/documents' },
      { label: 'Privacy & Consents', hint: 'Manage DPDP permissions & requests', to: '/customer/privacy' },
      { label: 'Help & Support', hint: 'Raise or track grievance tickets', to: '/customer/support' },
    ],
  },
  staff: {
    bannerClass: 'uf-profile-banner-staff',
    portalLabel: 'Staff Workspace',
    roleFallback: 'STAFF',
    subtitle: 'Internal operations account with lead follow-up, task management, and support queue access.',
    quickLinks: [
      { label: 'Assigned Leads', hint: 'View and follow up on active leads', to: '/staff/leads' },
      { label: 'Tasks & Reminders', hint: 'Track daily callbacks and SLA tasks', to: '/staff/tasks' },
      { label: 'Support Queue', hint: 'Respond to assigned customer tickets', to: '/staff/support' },
      { label: 'Notifications', hint: 'Check assignments & system alerts', to: '/staff/notifications' },
    ],
  },
  admin: {
    bannerClass: 'uf-profile-banner-admin',
    portalLabel: 'Admin Command Center',
    roleFallback: 'ADMIN',
    subtitle: 'Privileged governance account with RBAC, staff invitations, approvals, and audit access.',
    quickLinks: [
      { label: 'Staff & Invite Codes', hint: 'Create staff accounts & manage quotas', to: '/admin/staff' },
      { label: 'Roles & Permissions', hint: 'Configure least-privilege RBAC policies', to: '/admin/roles' },
      { label: 'Applications Review', hint: 'Approve or reject customer loans', to: '/admin/applications' },
      { label: 'Audit Logs', hint: 'Inspect immutable platform activity', to: '/admin/settings/audit' },
    ],
  },
};

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'UF';
}

export function ProfileView({ variant = 'customer' }) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.customer;
  const { data, isLoading, isError, error, refetch } = useGetMeQuery();
  const [updateMe, { isLoading: saving }] = useUpdateMeMutation();
  const [logoutAll, { isLoading: loggingOut }] = useLogoutAllMutation();

  const user = data?.data?.user;
  const sessions = data?.data?.sessions || [];
  const roles = data?.data?.roles || user?.roles || [cfg.roleFallback];

  const [fullName, setFullName] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [saveError, setSaveError] = useState('');
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [localAvatar, setLocalAvatar] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [avatarBroken, setAvatarBroken] = useState(false);
  const fileInputRef = useRef(null);
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (user?.fullName) {
      setFullName(user.fullName);
    }
  }, [user?.fullName]);

  useEffect(() => {
    if (!user?.id) return;
    try {
      const saved = window.localStorage.getItem(`uf_profile_avatar_${user.id}`);
      if (saved) setLocalAvatar(saved);
    } catch {
      // Ignore storage access restrictions
    }
  }, [user?.id]);

  if (isLoading) return <LoadingSkeleton variant="detail" rows={5} />;
  if (isError || !user) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load profile details.')}
        onRetry={refetch}
      />
    );
  }

  const mobileDisplay = user.mobile
    ? maskPhone(user.mobile)
    : user.mobileMasked || 'Not added';

  const avatarSrc = localAvatar || user.avatarUrl || avatarPlaceholder;

  const handlePhotoPick = () => {
    setPhotoError('');
    fileInputRef.current?.click();
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setPhotoError('Please choose a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError('Image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setAvatarBroken(false);
      setLocalAvatar(dataUrl);
      setSavedMsg('Profile photo updated (saved locally in this browser).');
      try {
        window.localStorage.setItem(`uf_profile_avatar_${user.id}`, dataUrl);
      } catch {
        setPhotoError('Photo preview updated, but browser storage is full.');
      }
    };
    reader.onerror = () => setPhotoError('Could not read the selected image.');
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setLocalAvatar('');
    setAvatarBroken(false);
    setPhotoError('');
    try {
      window.localStorage.removeItem(`uf_profile_avatar_${user.id}`);
    } catch {
      // Ignore storage errors
    }
    setSavedMsg('Profile photo removed.');
  };

  const handleEditProfile = () => {
    nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => nameInputRef.current?.focus(), 200);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    setSavedMsg('');
    setSaveError('');
    try {
      await updateMe({ fullName: fullName.trim() }).unwrap();
      setSavedMsg('Profile name updated successfully.');
    } catch (err) {
      setSaveError(getApiErrorMessage(err, 'Unable to update profile name.'));
    }
  };

  return (
    <div className="uf-profile-page">
      {/* HERO BANNER CARD */}
      <div className="uf-card uf-profile-hero">
        <div className={`uf-profile-banner ${cfg.bannerClass}`} />
        <div className="uf-profile-hero-body">
          <div className="uf-profile-identity">
            <div className="uf-profile-avatar-wrap">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={handlePhotoChange}
              />
              {!avatarBroken && (
                <img
                  src={avatarSrc}
                  alt={user.fullName || 'Profile avatar'}
                  className="uf-profile-avatar"
                  onError={() => setAvatarBroken(true)}
                />
              )}
              <span className="uf-profile-avatar-fallback" aria-hidden="true">
                {getInitials(user.fullName)}
              </span>
              <button
                type="button"
                className="uf-profile-avatar-badge"
                title="Upload profile photo"
                aria-label="Upload profile photo"
                onClick={handlePhotoPick}
              >
                <Camera size={14} />
              </button>
            </div>

            <div className="uf-profile-meta">
              <div className="uf-profile-title-row">
                <h1 className="uf-profile-name">{user.fullName}</h1>
                <span className="uf-badge uf-badge-info" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <BadgeCheck size={13} />
                  {cfg.portalLabel}
                </span>
              </div>
              <p className="uf-profile-subtitle">{cfg.subtitle}</p>
              <div className="uf-profile-chips">
                <span className="uf-profile-chip">
                  <Mail size={13} /> {user.email || 'No email added'}
                </span>
                <span className="uf-profile-chip uf-tabular">
                  <Phone size={13} /> {mobileDisplay}
                </span>
                {roles.map((role) => (
                  <span key={role} className="uf-profile-chip role">
                    <UserCheck size={13} /> {role.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="uf-profile-hero-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleEditProfile}
            >
              <Pencil size={14} /> Edit Profile
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handlePhotoPick}
            >
              <Upload size={14} /> {localAvatar ? 'Change Photo' : 'Upload Photo'}
            </button>
            {localAvatar && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleRemovePhoto}
                title="Remove uploaded photo"
              >
                <Trash2 size={14} /> Remove
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setConfirmLogoutAll(true)}
            >
              <LogOut size={14} /> Sign Out All Devices
            </button>
          </div>
        </div>
      </div>

      {/* MAIN 2-COLUMN GRID */}
      <div className="uf-profile-grid">
        {/* LEFT COLUMN */}
        <div style={{ display: 'grid', gap: 18, alignContent: 'start' }}>
          <div className="uf-card" style={{ display: 'grid', gap: 16 }}>
            <SectionHeader
              title="Identity & Personal Details"
              subtitle="Update your legal display name and inspect verified contact identifiers."
            />

            <div className="uf-profile-stat-strip">
              <div className="uf-profile-stat">
                <span className="uf-profile-stat-label">Verified Email</span>
                <strong className="uf-profile-stat-value">{user.email || 'Not added'}</strong>
              </div>
              <div className="uf-profile-stat">
                <span className="uf-profile-stat-label">Verified Mobile</span>
                <strong className="uf-profile-stat-value uf-tabular">{mobileDisplay}</strong>
              </div>
              <div className="uf-profile-stat">
                <span className="uf-profile-stat-label">Account Status</span>
                <strong className="uf-profile-stat-value" style={{ color: '#15803d' }}>
                  Active
                </strong>
              </div>
            </div>

            {savedMsg && <div className="uf-banner-notice">{savedMsg}</div>}
            {photoError && <ErrorState message={photoError} />}
            {saveError && <ErrorState message={saveError} />}

            <form
              onSubmit={handleSaveName}
              style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}
            >
              <div style={{ flex: '1 1 260px' }}>
                <FormField id={`profName-${variant}`} label="Full Legal Name" required>
                  <input
                    ref={nameInputRef}
                    id={`profName-${variant}`}
                    type="text"
                    required
                    minLength={2}
                    className="form-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </FormField>
              </div>
              <button
                type="submit"
                disabled={saving || !fullName.trim()}
                className="btn btn-primary"
                style={{ marginBottom: 16, height: 40 }}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>

          <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
            <SectionHeader
              title="Active Sessions"
              subtitle="Devices currently signed in with a valid HttpOnly session cookie."
              actions={
                <span className="uf-badge uf-badge-info uf-tabular">
                  {sessions.length || 1} Active
                </span>
              }
            />

            <DataTable
              columns={[
                {
                  key: 'device',
                  header: 'Device',
                  render: (s) => {
                    const sessionIndex = sessions.indexOf(s);
                    return (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                        <Laptop size={15} style={{ color: 'var(--uf-muted)' }} />
                        Browser Session {sessionIndex <= 0 ? '(Current)' : `#${sessionIndex + 1}`}
                      </span>
                    );
                  },
                },
                {
                  key: 'seen',
                  header: 'Last Active (IST)',
                  render: (s) => (
                    <span className="uf-tabular">
                      {formatIstDateTime(s.lastSeenAt || s.createdAt)}
                    </span>
                  ),
                },
                {
                  key: 'ip',
                  header: 'IP Address',
                  render: (s) => <span className="uf-tabular">{s.ipAddress || '—'}</span>,
                },
              ]}
              rows={sessions}
              rowKey={(s) => s.id}
              emptyTitle="Single current session"
              emptyDescription="You are signed in only on this browser."
            />
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ display: 'grid', gap: 18, alignContent: 'start' }}>
          <div className="uf-card" style={{ display: 'grid', gap: 14 }}>
            <SectionHeader
              title="Security Posture"
              subtitle="Protection enabled on your account."
            />

            <div className="uf-profile-sec-list">
              <div className="uf-profile-sec-item">
                <div className="uf-profile-sec-icon tone-blue">
                  <Lock size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="uf-profile-sec-title">HttpOnly + CSRF Protection</div>
                  <div className="uf-profile-sec-hint">Isolated cookie session scoped to this portal.</div>
                </div>
                <span className="uf-badge uf-badge-success">Active</span>
              </div>

              <div className="uf-profile-sec-item">
                <div className="uf-profile-sec-icon tone-navy">
                  <ShieldCheck size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="uf-profile-sec-title">Role-Based Access Control</div>
                  <div className="uf-profile-sec-hint">
                    Assigned: {roles.map((r) => r.replace(/_/g, ' ')).join(', ')}
                  </div>
                </div>
                <span className="uf-badge uf-badge-info">Scoped</span>
              </div>

              <div className="uf-profile-sec-item">
                <div className="uf-profile-sec-icon tone-amber">
                  <KeyRound size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="uf-profile-sec-title">Account ID</div>
                  <div className="uf-profile-sec-hint uf-tabular" style={{ wordBreak: 'break-all' }}>
                    {user.id}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
            <SectionHeader
              title="Quick Navigation"
              subtitle={`Jump directly to key ${variant} modules.`}
            />
            <div className="uf-profile-links">
              {cfg.quickLinks.map((item) => (
                <Link key={item.to} to={item.to} className="uf-profile-link-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="uf-profile-link-title">{item.label}</div>
                    <div className="uf-profile-link-hint">{item.hint}</div>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--uf-muted)', flexShrink: 0 }} />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmLogoutAll}
        title="Sign Out All Devices"
        message="This will revoke all active browser and mobile sessions immediately, including this current session."
        confirmLabel="Revoke All Sessions"
        confirmTone="danger"
        loading={loggingOut}
        onCancel={() => setConfirmLogoutAll(false)}
        onConfirm={async () => {
          await logoutAll().unwrap();
          setConfirmLogoutAll(false);
        }}
      />
    </div>
  );
}
