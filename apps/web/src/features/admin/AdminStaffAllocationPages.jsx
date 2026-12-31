import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { PERMISSIONS, formatIstDateTime } from '@utkarsh/contracts';
import {
  AccessibleModal,
  ConfirmationDialog,
  DataTable,
  DetailDrawer,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useAssignLeadManualMutation,
  useCreateAdminRoleMutation,
  useDeactivateStaffMutation,
  useGetAdminRolesQuery,
  useGetAdminStaffQuery,
  useGetAdminTasksQuery,
  useGetAllocationPolicyQuery,
  useGetAllocationQueueQuery,
  useInviteStaffMutation,
  usePreviewAllocationMutation,
  useRunAllocationBatchMutation,
  useUpdateAdminRoleMutation,
  useUpdateAllocationPolicyMutation,
  useUpdateStaffMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

export function AdminStaffPage() {
  const { data, isLoading, isError, error, refetch } = useGetAdminStaffQuery();
  const { data: policyData } = useGetAllocationPolicyQuery();
  const [inviteStaff, { isLoading: inviting }] = useInviteStaffMutation();
  const [updateStaff, { isLoading: updatingStaff }] = useUpdateStaffMutation();
  const [deactivateStaff, { isLoading: deactivating }] = useDeactivateStaffMutation();
  const [updatePolicy, { isLoading: savingPolicy }] = useUpdateAllocationPolicyMutation();

  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    roleCode: 'STAFF',
    dailyQuota: 10,
    regionScopes: 'ALL',
  });
  const [inviteResult, setInviteResult] = useState(null);
  const [copiedField, setCopiedField] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleCopy = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 2000);
    } catch {
      setCopiedField('');
    }
  };

  const getAcceptInviteUrl = (code, roleCode) => {
    const isAdminRole = roleCode === 'ADMIN' || roleCode === 'SUPER_ADMIN' || roleCode === 'AUDITOR' || roleCode === 'FINANCE_REVIEWER';
    const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const base = isLocalhost
      ? `http://${window.location.hostname}:${isAdminRole ? 5175 : 5174}`
      : isAdminRole
        ? 'https://admin.utkarshfinance.net'
        : 'https://staff.utkarshfinance.net';
    return `${base}/auth/accept-invite?token=${encodeURIComponent(code)}`;
  };

  const [editingStaff, setEditingStaff] = useState(null);
  const [editForm, setEditForm] = useState({
    availability: 'AVAILABLE',
    dailyQuota: 10,
    maxActiveBacklog: 50,
    regionScopes: 'ALL',
    shiftStartLocal: '09:30',
    shiftEndLocal: '18:30',
  });

  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const staffList = data?.data?.staff ?? [];
  const policy = policyData?.data?.policy;

  const activeCount = staffList.filter((s) => s.isActive).length;
  const availableCount = staffList.filter((s) => s.isActive && s.availability === 'AVAILABLE').length;
  const assignedToday = staffList.reduce((acc, s) => acc + (s.assignedTodayCount || 0), 0);
  const totalQuota = staffList
    .filter((s) => s.isActive && s.availability === 'AVAILABLE')
    .reduce((acc, s) => acc + (s.dailyQuota || 0), 0);

  const handleInvite = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await inviteStaff({
        fullName: inviteForm.fullName,
        email: inviteForm.email,
        mobile: inviteForm.mobile || undefined,
        roleCode: inviteForm.roleCode,
        dailyQuota: Number(inviteForm.dailyQuota),
        regionScopes: inviteForm.regionScopes.split(',').map((s) => s.trim()).filter(Boolean),
      }).unwrap();
      setInviteResult(res.data);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to send staff invitation'));
    }
  };

  const openEditDrawer = (s) => {
    setErrorMsg('');
    setEditingStaff(s);
    setEditForm({
      availability: s.availability || 'AVAILABLE',
      dailyQuota: s.dailyQuota ?? 10,
      maxActiveBacklog: s.maxActiveBacklog ?? 50,
      regionScopes: (s.regionScopes || ['ALL']).join(', '),
      shiftStartLocal: s.shiftStartLocal || '09:30',
      shiftEndLocal: s.shiftEndLocal || '18:30',
    });
  };

  const handleSaveStaffEdit = async (e) => {
    e.preventDefault();
    if (!editingStaff) return;
    setErrorMsg('');
    try {
      await updateStaff({
        id: editingStaff.id,
        availability: editForm.availability,
        dailyQuota: Number(editForm.dailyQuota),
        maxActiveBacklog: Number(editForm.maxActiveBacklog),
        regionScopes: editForm.regionScopes.split(',').map((v) => v.trim()).filter(Boolean),
        shiftStartLocal: editForm.shiftStartLocal,
        shiftEndLocal: editForm.shiftEndLocal,
      }).unwrap();
      setEditingStaff(null);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to update staff configuration'));
    }
  };

  const columns = [
    {
      key: 'member',
      header: 'Staff Member',
      sortable: true,
      sortValue: (s) => s.fullName,
      render: (s) => (
        <div>
          <strong>{s.fullName}</strong>
          <div style={{ fontSize: 12, color: 'var(--uf-muted)' }}>{s.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role & Scopes',
      render: (s) => (
        <div>
          <span className="uf-badge uf-badge-info">{s.role}</span>
          <div style={{ fontSize: 11.5, color: 'var(--uf-muted)', marginTop: 3 }}>
            Regions: {s.regionScopes.join(', ')}
          </div>
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Availability',
      sortable: true,
      sortValue: (s) => s.availability,
      render: (s) => <StatusBadge status={s.availability} />,
    },
    {
      key: 'capacity',
      header: 'Daily Capacity Usage',
      sortable: true,
      sortValue: (s) => s.assignedTodayCount || 0,
      render: (s) => {
        const pct = s.dailyQuota > 0 ? Math.min(100, Math.round(((s.assignedTodayCount || 0) / s.dailyQuota) * 100)) : 0;
        return (
          <div style={{ minWidth: 130 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span className="uf-tabular"><strong>{s.assignedTodayCount}</strong> / {s.dailyQuota}</span>
              <span className="uf-tabular" style={{ color: 'var(--uf-muted)' }}>{pct}%</span>
            </div>
            <div className="uf-bar-track">
              <div className={`uf-bar-fill ${pct >= 90 ? 'tone-accent' : ''}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      key: 'backlog',
      header: 'Open Backlog',
      sortable: true,
      sortValue: (s) => s.activeOpenCount || 0,
      render: (s) => (
        <span className="uf-tabular">
          {s.activeOpenCount} / {s.maxActiveBacklog}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) =>
        s.isActive ? (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, flexWrap: 'nowrap' }}>
            <button
              type="button"
              onClick={() => openEditDrawer(s)}
              className="btn btn-outline btn-sm"
            >
              <SlidersHorizontal size={13} /> Edit
            </button>
            <button
              type="button"
              onClick={() =>
                void updateStaff({
                  id: s.id,
                  availability: s.availability === 'AVAILABLE' ? 'ON_LEAVE' : 'AVAILABLE',
                })
              }
              className="btn btn-outline btn-sm"
            >
              {s.availability === 'AVAILABLE' ? 'Leave' : 'Available'}
            </button>
          </div>
        ) : (
          <StatusBadge status="INACTIVE" label="Deactivated" />
        ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PageHeader
        title="Staff &amp; Daily Workload Management"
        subtitle={`Configure capacity caps, shifts, regional scopes, and automated allocation (${data?.data?.localBusinessDate || 'IST'}).`}
        actions={
          <button
            type="button"
            onClick={() => {
              setInviteResult(null);
              setErrorMsg('');
              setShowInvite(true);
            }}
            className="btn btn-secondary btn-sm"
          >
            <UserPlus size={15} /> Create / Invite Staff
          </button>
        }
      />

      <div className="uf-kpi-grid">
        <MetricCard label="Active Staff" value={activeCount} hint="Licensed operational accounts" icon={<Users size={16} />} tone="blue" />
        <MetricCard label="Available Today" value={availableCount} hint="Eligible for auto-assignment" icon={<CheckCircle2 size={16} />} tone="success" />
        <MetricCard label="Assigned Today" value={assignedToday} hint={`Across ${totalQuota} total daily quota`} icon={<Clock size={16} />} tone="accent" />
      </div>

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && <ErrorState message={getApiErrorMessage(error, 'Unable to load staff directory')} onRetry={refetch} />}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={staffList}
          rowKey={(s) => s.id}
          emptyTitle="No staff profiles found"
          emptyDescription="Invite internal operations or support staff to begin assigning leads."
        />
      )}

      {policy && (
        <div className="uf-card" style={{ borderTop: '3px solid var(--uf-navy)', display: 'grid', gap: 14 }}>
          <SectionHeader
            title={`Allocation Engine Rules (${policy.businessTimezone})`}
            subtitle="Deterministic lead distribution rules applied across Round-Robin and Least-Loaded queues."
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={policy.autoAssignEnabled}
                disabled={savingPolicy}
                onChange={(e) => void updatePolicy({ id: policy.id, autoAssignEnabled: e.target.checked })}
              />
              Auto-Assign Enabled
            </label>
            <FormField id="allocStrategy" label="Allocation Strategy">
              <select
                id="allocStrategy"
                aria-label="Allocation strategy"
                className="form-select"
                value={policy.strategy}
                disabled={savingPolicy}
                onChange={(e) => void updatePolicy({ id: policy.id, strategy: e.target.value })}
              >
                <option value="ROUND_ROBIN">Round Robin (Fair)</option>
                <option value="LEAST_LOADED">Least Loaded</option>
                <option value="RANDOMIZED_FAIR">Randomized Fair</option>
                <option value="MANUAL">Manual Only</option>
              </select>
            </FormField>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={policy.skipUnavailableStaff}
                disabled={savingPolicy}
                onChange={(e) => void updatePolicy({ id: policy.id, skipUnavailableStaff: e.target.checked })}
              />
              Skip Unavailable / Leave Staff
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={policy.allowManualReassign}
                disabled={savingPolicy}
                onChange={(e) => void updatePolicy({ id: policy.id, allowManualReassign: e.target.checked })}
              />
              Allow Manual Reassign
            </label>
          </div>
        </div>
      )}

      <DetailDrawer
        open={Boolean(editingStaff)}
        title={editingStaff ? `Edit ${editingStaff.fullName}` : 'Edit Staff Configuration'}
        subtitle={editingStaff ? `${editingStaff.role} • ${editingStaff.email}` : undefined}
        onClose={() => setEditingStaff(null)}
      >
        {errorMsg && <ErrorState message={errorMsg} />}
        <form onSubmit={handleSaveStaffEdit} style={{ display: 'grid', gap: 12 }}>
          <FormField id="edAvail" label="Availability">
            <select
              id="edAvail"
              className="form-select"
              value={editForm.availability}
              onChange={(e) => setEditForm({ ...editForm, availability: e.target.value })}
            >
              <option value="AVAILABLE">AVAILABLE</option>
              <option value="BUSY">BUSY</option>
              <option value="ON_LEAVE">ON_LEAVE</option>
              <option value="OFFLINE">OFFLINE</option>
            </select>
          </FormField>

          <div className="grid md-grid-2 gap-3">
            <FormField id="edQuota" label="Daily Lead Cap" required>
              <input
                id="edQuota"
                type="number"
                min={0}
                max={500}
                className="form-input uf-tabular"
                value={editForm.dailyQuota}
                onChange={(e) => setEditForm({ ...editForm, dailyQuota: e.target.value })}
                required
              />
            </FormField>
            <FormField id="edBacklog" label="Max Open Backlog" required>
              <input
                id="edBacklog"
                type="number"
                min={1}
                max={1000}
                className="form-input uf-tabular"
                value={editForm.maxActiveBacklog}
                onChange={(e) => setEditForm({ ...editForm, maxActiveBacklog: e.target.value })}
                required
              />
            </FormField>
          </div>

          <FormField id="edRegions" label="Region Scopes" hint="Comma-separated state codes (e.g. ALL or GJ, UP)">
            <input
              id="edRegions"
              className="form-input"
              value={editForm.regionScopes}
              onChange={(e) => setEditForm({ ...editForm, regionScopes: e.target.value })}
            />
          </FormField>

          <div className="grid md-grid-2 gap-3">
            <FormField id="edShiftStart" label="Shift Start (IST HH:MM)">
              <input
                id="edShiftStart"
                className="form-input uf-tabular"
                value={editForm.shiftStartLocal}
                onChange={(e) => setEditForm({ ...editForm, shiftStartLocal: e.target.value })}
              />
            </FormField>
            <FormField id="edShiftEnd" label="Shift End (IST HH:MM)">
              <input
                id="edShiftEnd"
                className="form-input uf-tabular"
                value={editForm.shiftEndLocal}
                onChange={(e) => setEditForm({ ...editForm, shiftEndLocal: e.target.value })}
              />
            </FormField>
          </div>

          <button type="submit" disabled={updatingStaff} className="btn btn-secondary w-full">
            {updatingStaff ? 'Saving Changes...' : 'Save Staff Configuration'}
          </button>
        </form>

        {editingStaff?.isActive && (
          <div style={{ paddingTop: 14, borderTop: '1px solid var(--uf-border)', display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 13, color: '#991b1b' }}>Account Deactivation</strong>
            <button
              type="button"
              onClick={() => {
                const target = editingStaff;
                setEditingStaff(null);
                setDeactivateTarget(target);
              }}
              className="btn btn-outline btn-sm"
            >
              Deactivate Staff Account
            </button>
          </div>
        )}
      </DetailDrawer>

      <AccessibleModal open={showInvite} title="Create Staff &amp; Generate Invite Code" onClose={() => setShowInvite(false)}>
        {errorMsg && <div className="mb-3"><ErrorState message={errorMsg} /></div>}
        {inviteResult ? (() => {
          const code = inviteResult.inviteCode || inviteResult.testOnlyInviteToken || '';
          const inviteLink = code ? getAcceptInviteUrl(code, inviteForm.roleCode) : '';
          return (
            <div className="uf-banner-compliance" style={{ display: 'grid', gap: 12 }}>
              <div>
                <strong>Staff Invitation Created!</strong>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem' }}>
                  Share this single-use invite code with <strong>{inviteForm.fullName}</strong> ({inviteForm.roleCode}). Staff cannot self-register. Expires at {formatIstDateTime(inviteResult.expiresAt)}.
                </p>
              </div>
              {code && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Invite Code</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <code style={{ flex: 1, padding: '8px 10px', borderRadius: 6, background: '#ffffff', border: '1px solid var(--uf-border)', wordBreak: 'break-all', fontSize: '0.8rem' }}>
                      {code}
                    </code>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void handleCopy('code', code)}
                    >
                      {copiedField === 'code' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
              {inviteLink && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Direct Activation Link</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <code style={{ flex: 1, padding: '8px 10px', borderRadius: 6, background: '#ffffff', border: '1px solid var(--uf-border)', wordBreak: 'break-all', fontSize: '0.78rem' }}>
                      {inviteLink}
                    </code>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void handleCopy('link', inviteLink)}
                    >
                      {copiedField === 'link' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setInviteResult(null);
                  setInviteForm({ fullName: '', email: '', mobile: '', roleCode: 'STAFF', dailyQuota: 10, regionScopes: 'ALL' });
                  setShowInvite(false);
                }}
              >
                Done
              </button>
            </div>
          );
        })() : (
          <form onSubmit={handleInvite}>
            <FormField id="invFullName" label="Full Name" required>
              <input id="invFullName" className="form-input" value={inviteForm.fullName} onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })} required />
            </FormField>
            <div className="grid md-grid-2 gap-3">
              <FormField id="invEmail" label="Work Email" required>
                <input id="invEmail" type="email" className="form-input" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required />
              </FormField>
              <FormField id="invMobile" label="Mobile (Optional)">
                <input id="invMobile" type="tel" className="form-input" placeholder="10-digit mobile" value={inviteForm.mobile} onChange={(e) => setInviteForm({ ...inviteForm, mobile: e.target.value })} />
              </FormField>
            </div>
            <div className="grid md-grid-2 gap-3">
              <FormField id="invRole" label="Role">
                <select id="invRole" className="form-select" value={inviteForm.roleCode} onChange={(e) => setInviteForm({ ...inviteForm, roleCode: e.target.value })}>
                  <option value="STAFF">STAFF</option>
                  <option value="SUPPORT_AGENT">SUPPORT_AGENT</option>
                  <option value="TEAM_LEAD">TEAM_LEAD</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="FINANCE_REVIEWER">FINANCE_REVIEWER</option>
                  <option value="AUDITOR">AUDITOR</option>
                </select>
              </FormField>
              <FormField id="invQuota" label="Daily Lead Cap">
                <input id="invQuota" type="number" min={0} max={500} className="form-input uf-tabular" value={inviteForm.dailyQuota} onChange={(e) => setInviteForm({ ...inviteForm, dailyQuota: e.target.value })} />
              </FormField>
            </div>
            <FormField id="invRegions" label="Region Scopes" hint="Comma-separated, e.g. ALL or GJ, UP">
              <input id="invRegions" className="form-input" value={inviteForm.regionScopes} onChange={(e) => setInviteForm({ ...inviteForm, regionScopes: e.target.value })} />
            </FormField>
            <button type="submit" disabled={inviting} className="btn btn-secondary w-full">
              {inviting ? 'Generating Invite Code...' : 'Create Staff & Generate Invite Code'}
            </button>
          </form>
        )}
      </AccessibleModal>

      <ConfirmationDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate Staff Member"
        message={
          deactivateTarget
            ? `Revoke active portal access and exclude ${deactivateTarget.fullName} from automatic lead assignments?`
            : ''
        }
        confirmLabel="Deactivate Account"
        confirmTone="danger"
        loading={deactivating}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={async () => {
          if (!deactivateTarget) return;
          await deactivateStaff({ id: deactivateTarget.id, reason: 'Deactivated by admin from console' });
          setDeactivateTarget(null);
        }}
      />
    </div>
  );
}

export function AdminAllocationsPage() {
  const { data, isLoading, isError, error, refetch } = useGetAllocationQueueQuery();
  const [runBatch, { isLoading: running }] = useRunAllocationBatchMutation();
  const [previewAlloc] = usePreviewAllocationMutation();
  const [assignManual, { isLoading: assigning }] = useAssignLeadManualMutation();

  const [lastRunSummary, setLastRunSummary] = useState(null);
  const [assignModalLead, setAssignModalLead] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [assignReason, setAssignReason] = useState('Manual assignment from unassigned queue');
  const [overrideQuota, setOverrideQuota] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const queue = data?.data?.queue ?? [];
  const policy = data?.data?.policy;

  const handleRunBatch = async () => {
    setErrorMsg('');
    try {
      const res = await runBatch({ limit: 50 }).unwrap();
      setLastRunSummary(res.data);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Batch run failed'));
    }
  };

  const openAssignModal = async (lead) => {
    setErrorMsg('');
    setAssignModalLead(lead);
    setPreviewData(null);
    try {
      const res = await previewAlloc({ leadId: lead.id }).unwrap();
      setPreviewData(res.data);
      const firstEligible = res.data.candidates.find((c) => c.eligible);
      setSelectedStaffId(firstEligible?.staffId || res.data.candidates[0]?.staffId || '');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to load capacity preview'));
    }
  };

  const handleConfirmManualAssign = async (e) => {
    e.preventDefault();
    if (!assignModalLead || !selectedStaffId) return;
    setErrorMsg('');
    try {
      await assignManual({
        id: assignModalLead.id,
        staffId: selectedStaffId,
        reason: assignReason,
        overrideQuota,
      }).unwrap();
      setAssignModalLead(null);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Assignment failed'));
    }
  };

  const columns = [
    {
      key: 'ref',
      header: 'Lead Ref',
      sortable: true,
      sortValue: (q) => q.referenceCode,
      render: (q) => <strong className="uf-tabular">{q.referenceCode}</strong>,
    },
    {
      key: 'applicant',
      header: 'Applicant',
      sortable: true,
      sortValue: (q) => q.fullName,
      render: (q) => <strong>{q.fullName}</strong>,
    },
    {
      key: 'product',
      header: 'Product',
      render: (q) => q.productSlug || '—',
    },
    {
      key: 'location',
      header: 'Location',
      render: (q) => [q.cityName, q.stateCode].filter(Boolean).join(', ') || '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (q) => <StatusBadge status={q.status} />,
    },
    {
      key: 'reason',
      header: 'Queue Notes',
      render: (q) => (
        <span style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
          {q.lastAttemptReason || 'Ready for allocation'}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (q) => (
        <button type="button" onClick={() => void openAssignModal(q)} className="btn btn-outline btn-sm">
          <UserCheck size={14} /> Preview &amp; Assign
        </button>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Lead Allocation Queue &amp; Engine"
        subtitle={`Unassigned queue (${queue.length} waiting) • Active strategy: ${policy?.strategy || 'ROUND_ROBIN'}`}
        actions={
          <button type="button" disabled={running} onClick={() => void handleRunBatch()} className="btn btn-secondary btn-sm">
            <Play size={15} /> {running ? 'Allocating...' : 'Run Auto-Allocation Batch'}
          </button>
        }
      />

      {errorMsg && <ErrorState message={errorMsg} />}

      {lastRunSummary && (
        <div className="uf-banner-compliance">
          <strong>Batch Allocation Result ({lastRunSummary.localBusinessDate}):</strong> Processed {lastRunSummary.processed} leads &bull; Assigned: <strong>{lastRunSummary.assignedCount}</strong> &bull; Remaining Queued: <strong>{lastRunSummary.queuedCount}</strong>.
        </div>
      )}

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && <ErrorState message={getApiErrorMessage(error, 'Unable to load allocation queue')} onRetry={refetch} />}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={queue}
          rowKey={(q) => q.id}
          emptyTitle="Unassigned Queue Clear"
          emptyDescription="Every eligible active lead has been assigned or closed."
        />
      )}

      <AccessibleModal open={Boolean(assignModalLead)} title={`Assign Lead ${assignModalLead?.referenceCode || ''}`} onClose={() => setAssignModalLead(null)}>
        {!previewData ? (
          <LoadingSkeleton variant="detail" rows={3} />
        ) : (
          <form onSubmit={handleConfirmManualAssign} style={{ display: 'grid', gap: 12 }}>
            <FormField id="assignStaffSelect" label={`Select Staff (Capacity Preview for ${previewData.localBusinessDate})`} required>
              <select
                id="assignStaffSelect"
                className="form-select"
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                required
              >
                {previewData.candidates.map((c) => (
                  <option key={c.staffId} value={c.staffId}>
                    {c.fullName} — {c.assignedTodayCount}/{c.dailyQuota} today ({c.eligible ? 'Eligible' : c.ineligibleReason})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="assignReasonInput" label="Assignment Reason (Audited)" required>
              <input
                id="assignReasonInput"
                className="form-input"
                value={assignReason}
                onChange={(e) => setAssignReason(e.target.value)}
                required
                minLength={3}
              />
            </FormField>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input type="checkbox" checked={overrideQuota} onChange={(e) => setOverrideQuota(e.target.checked)} />
              Override quota / availability check (logged in security audit)
            </label>

            <button type="submit" disabled={assigning} className="btn btn-secondary w-full">
              {assigning ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </form>
        )}
      </AccessibleModal>
    </div>
  );
}

export function AdminRolesPage() {
  const { data, isLoading, isError, error, refetch } = useGetAdminRolesQuery();
  const [createRole, { isLoading: creating }] = useCreateAdminRoleMutation();
  const [updateRole, { isLoading: updating }] = useUpdateAdminRoleMutation();

  const roles = data?.data?.roles ?? [];
  const allPermissions = Object.values(PERMISSIONS).sort();

  const [inspectRole, setInspectRole] = useState(null);
  const [editorMode, setEditorMode] = useState(null); // 'create' | 'edit' | null
  const [editingId, setEditingId] = useState('');
  const [formState, setFormState] = useState({
    code: '',
    name: '',
    description: '',
    permissions: [],
  });
  const [permSearch, setPermSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const systemCount = roles.filter((r) => r.isSystem).length;
  const customCount = roles.length - systemCount;

  const groupedPermissions = allPermissions.reduce((acc, perm) => {
    if (permSearch.trim() && !perm.toLowerCase().includes(permSearch.trim().toLowerCase())) {
      return acc;
    }
    const group = perm.split('.')[0] || 'general';
    if (!acc[group]) acc[group] = [];
    acc[group].push(perm);
    return acc;
  }, {});

  const openCreateModal = () => {
    setErrMsg('');
    setPermSearch('');
    setEditingId('');
    setFormState({ code: '', name: '', description: '', permissions: [] });
    setEditorMode('create');
  };

  const openEditModal = (role) => {
    setErrMsg('');
    setPermSearch('');
    setEditingId(role.id || role.code);
    setFormState({
      code: role.code,
      name: role.name,
      description: role.description || '',
      permissions: Array.isArray(role.permissions) ? [...role.permissions] : [],
    });
    setEditorMode('edit');
  };

  const togglePermission = (perm) => {
    setFormState((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    setErrMsg('');
    setNotice('');
    try {
      if (editorMode === 'create') {
        await createRole({
          code: formState.code.trim().toUpperCase(),
          name: formState.name.trim(),
          description: formState.description.trim(),
          permissions: formState.permissions,
        }).unwrap();
        setNotice(`Role "${formState.code.trim().toUpperCase()}" created.`);
      } else {
        await updateRole({
          id: editingId,
          name: formState.name.trim(),
          description: formState.description.trim(),
          permissions: formState.permissions,
        }).unwrap();
        setNotice(`Role "${formState.code}" updated.`);
      }
      setEditorMode(null);
    } catch (err) {
      setErrMsg(getApiErrorMessage(err, 'Unable to save role.'));
    }
  };

  const columns = [
    {
      key: 'code',
      header: 'Role Code',
      sortable: true,
      sortValue: (r) => r.code,
      render: (r) => (
        <div>
          <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>{r.code}</strong>
          {r.description && (
            <div style={{ fontSize: 12, color: 'var(--uf-muted)', marginTop: 2 }}>{r.description}</div>
          )}
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Display Name',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => r.name,
    },
    {
      key: 'system',
      header: 'Origin',
      render: (r) => (
        <span className={`uf-badge ${r.isSystem ? 'uf-badge-neutral' : 'uf-badge-info'}`}>
          {r.isSystem ? 'System Role' : 'Custom'}
        </span>
      ),
    },
    {
      key: 'perms',
      header: 'Granted Permissions',
      sortable: true,
      sortValue: (r) => r.permissions?.length ?? 0,
      render: (r) => (
        <span className="uf-badge uf-badge-info">{r.permissions?.length ?? 0} permissions</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setInspectRole(r)}>
            <Eye size={13} /> Inspect
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditModal(r)}>
            <Edit3 size={13} /> Edit
          </button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Roles &amp; Permission Matrix"
        subtitle="Least-privilege RBAC enforced across API controllers, services, and portal navigation."
        actions={
          <button type="button" className="btn btn-secondary btn-sm" onClick={openCreateModal}>
            <Plus size={14} /> Create Custom Role
          </button>
        }
      />

      <div className="uf-kpi-grid">
        <MetricCard label="Total Roles" value={roles.length} icon={<ShieldCheck size={16} />} tone="blue" />
        <MetricCard label="System Roles" value={systemCount} icon={<Users size={16} />} tone="slate" />
        <MetricCard label="Custom Roles" value={customCount} icon={<UserCheck size={16} />} tone="green" />
        <MetricCard label="Permission Keys" value={allPermissions.length} icon={<SlidersHorizontal size={16} />} tone="amber" />
      </div>

      {notice && <div className="uf-banner-compliance">{notice}</div>}
      {errMsg && !editorMode && <ErrorState message={errMsg} />}

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && <ErrorState message={getApiErrorMessage(error, 'Unable to load roles')} onRetry={refetch} />}
      {!isLoading && !isError && (
        <DataTable columns={columns} rows={roles} rowKey={(r) => r.code} />
      )}

      <AccessibleModal
        isOpen={Boolean(inspectRole)}
        title={inspectRole ? `Permissions — ${inspectRole.name} (${inspectRole.code})` : ''}
        onClose={() => setInspectRole(null)}
        size="lg"
      >
        {inspectRole && (
          <div style={{ display: 'grid', gap: 12 }}>
            {inspectRole.description && (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--uf-muted)' }}>{inspectRole.description}</p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(inspectRole.permissions || []).map((perm) => (
                <code
                  key={perm}
                  style={{
                    fontSize: 12,
                    padding: '4px 8px',
                    borderRadius: 6,
                    background: 'var(--uf-blue-tint)',
                    color: 'var(--uf-navy)',
                    border: '1px solid var(--uf-info-bd)',
                  }}
                >
                  {perm}
                </code>
              ))}
              {(!inspectRole.permissions || inspectRole.permissions.length === 0) && (
                <span style={{ fontSize: 13, color: 'var(--uf-muted)' }}>No permissions granted.</span>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const target = inspectRole;
                  setInspectRole(null);
                  openEditModal(target);
                }}
              >
                <Edit3 size={13} /> Edit Permissions
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInspectRole(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </AccessibleModal>

      <AccessibleModal
        isOpen={Boolean(editorMode)}
        title={editorMode === 'create' ? 'Create Custom Role' : `Edit Role — ${formState.code}`}
        onClose={() => setEditorMode(null)}
        size="lg"
      >
        <form onSubmit={handleSaveRole} style={{ display: 'grid', gap: 14 }}>
          {errMsg && <ErrorState message={errMsg} />}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <FormField id="roleCode" label="Role Code" required>
              <input
                id="roleCode"
                className="form-input"
                required
                disabled={editorMode === 'edit'}
                placeholder="e.g. REGIONAL_AUDITOR"
                value={formState.code}
                onChange={(e) => setFormState((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              />
            </FormField>
            <FormField id="roleName" label="Display Name" required>
              <input
                id="roleName"
                className="form-input"
                required
                placeholder="Regional Auditor"
                value={formState.name}
                onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
              />
            </FormField>
          </div>
          <FormField id="roleDesc" label="Description">
            <input
              id="roleDesc"
              className="form-input"
              placeholder="Scope and purpose of this role"
              value={formState.description}
              onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>

          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>
                Permissions ({formState.permissions.length} selected)
              </strong>
              <div style={{ minWidth: 220 }}>
                <SearchInput
                  value={permSearch}
                  onChange={setPermSearch}
                  placeholder="Filter permissions..."
                  ariaLabel="Filter permissions"
                />
              </div>
            </div>
            <div
              style={{
                maxHeight: 280,
                overflowY: 'auto',
                border: '1px solid var(--uf-border)',
                borderRadius: 8,
                padding: 12,
                display: 'grid',
                gap: 12,
              }}
            >
              {Object.entries(groupedPermissions).map(([group, perms]) => (
                <div key={group} style={{ display: 'grid', gap: 6 }}>
                  <strong style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--uf-muted)' }}>
                    {group}
                  </strong>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
                    {perms.map((perm) => (
                      <label key={perm} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={formState.permissions.includes(perm)}
                          onChange={() => togglePermission(perm)}
                        />
                        <code>{perm}</code>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditorMode(null)}>
              Cancel
            </button>
            <button type="submit" disabled={creating || updating} className="btn btn-secondary btn-sm">
              {creating || updating ? 'Saving...' : editorMode === 'create' ? 'Create Role' : 'Save Changes'}
            </button>
          </div>
        </form>
      </AccessibleModal>
    </div>
  );
}

export function AdminTasksPage() {
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 30;

  const { data, isLoading, isError, error, refetch } = useGetAdminTasksQuery({
    overdueOnly,
    limit,
    offset,
    ...(status ? { status } : {}),
  });

  const rawItems = data?.data?.items ?? [];
  const total = data?.meta?.pagination?.total ?? rawItems.length;
  const items = search.trim()
    ? rawItems.filter((t) =>
        `${t.title} ${t.assignedStaffName || ''} ${t.priority}`.toLowerCase().includes(search.trim().toLowerCase())
      )
    : rawItems;

  const nowMs = Date.now();
  const overdueCount = rawItems.filter(
    (t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && t.dueAt && new Date(t.dueAt).getTime() < nowMs
  ).length;
  const openCount = rawItems.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;
  const completedCount = rawItems.filter((t) => t.status === 'COMPLETED').length;

  const columns = [
    {
      key: 'title',
      header: 'Task Title',
      sortable: true,
      sortValue: (t) => t.title,
      render: (t) => <strong>{t.title}</strong>,
    },
    {
      key: 'assignee',
      header: 'Assigned Staff',
      sortable: true,
      sortValue: (t) => t.assignedStaffName || '',
      render: (t) => t.assignedStaffName || t.assignedStaffId,
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      sortValue: (t) => t.priority,
      render: (t) => (
        <span className={`uf-badge ${t.priority === 'URGENT' || t.priority === 'HIGH' ? 'uf-badge-error' : 'uf-badge-warn'}`}>
          <ShieldAlert size={12} /> {t.priority}
        </span>
      ),
    },
    {
      key: 'dueAt',
      header: 'Due (IST)',
      sortable: true,
      sortValue: (t) => t.dueAt,
      render: (t) => {
        const isOverdue =
          t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && t.dueAt && new Date(t.dueAt).getTime() < nowMs;
        return (
          <span className="uf-tabular" style={{ color: isOverdue ? 'var(--uf-error-fg)' : 'var(--uf-ink)', fontWeight: isOverdue ? 600 : 400 }}>
            {formatIstDateTime(t.dueAt)}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (t) => t.status,
      render: (t) => <StatusBadge status={t.status} />,
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Tasks &amp; Follow-Ups Oversight"
        subtitle="Monitor overdue callbacks, SLA reminders, and scheduled verification tasks across all operations staff."
      />

      <div className="uf-kpi-grid">
        <MetricCard label="Total Matching" value={total} icon={<Clock size={16} />} tone="blue" />
        <MetricCard label="Overdue (Page)" value={overdueCount} icon={<ShieldAlert size={16} />} tone="amber" />
        <MetricCard label="Open / Active (Page)" value={openCount} icon={<Users size={16} />} tone="slate" />
        <MetricCard label="Completed (Page)" value={completedCount} icon={<CheckCircle2 size={16} />} tone="green" />
      </div>

      <FilterBar
        actions={
          (status || overdueOnly || search) && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setStatus('');
                setOverdueOnly(false);
                setSearch('');
                setOffset(0);
              }}
            >
              Reset
            </button>
          )
        }
      >
        <div style={{ minWidth: 220, flex: '1 1 240px' }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search title, staff, or priority..."
            ariaLabel="Search tasks"
          />
        </div>
        <select
          aria-label="Filter tasks by status"
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="BLOCKED">Blocked</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '0 14px',
            height: 40,
            borderRadius: 8,
            border: '1px solid var(--uf-border)',
            background: overdueOnly ? '#fff7ed' : '#ffffff',
            borderColor: overdueOnly ? 'var(--uf-orange)' : 'var(--uf-border)',
            color: overdueOnly ? '#c2410c' : 'var(--uf-text)',
            fontWeight: 600,
            fontSize: 13.5,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => {
              setOverdueOnly(e.target.checked);
              setOffset(0);
            }}
          />
          Overdue Only
        </label>
      </FilterBar>

      {isLoading && <LoadingSkeleton variant="table" rows={5} />}
      {isError && <ErrorState message={getApiErrorMessage(error, 'Unable to load tasks')} onRetry={refetch} />}
      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(t) => t.id}
          emptyTitle="No tasks matching filter"
          emptyDescription="Staff tasks and follow-up reminders appear here."
          pagination={{ total, limit, offset, onOffsetChange: setOffset }}
        />
      )}
    </div>
  );
}
