import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, Plus, Upload, UserCheck } from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime, LEAD_STATUSES } from '@utkarsh/contracts';
import {
  AccessibleModal,
  ActivityTimeline,
  DataTable,
  DetailDrawer,
  ErrorState,
  FilterBar,
  FormField,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useAssignLeadManualMutation,
  useCloseAdminLeadMutation,
  useCreateAdminLeadMutation,
  useGetAdminLeadDetailQuery,
  useGetAdminLeadsQuery,
  useGetAdminStaffQuery,
  useImportAdminLeadsCsvMutation,
  useRunAllocationBatchMutation,
} from '../../api/baseApi';
import { getApiErrorMessage } from '../../errors';

export function AdminLeadsPage() {
  const { id: routeLeadId } = useParams();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    source: '',
    stateCode: '',
    unassignedOnly: false,
    offset: 0,
    limit: 20,
  });

  // Debounce search input cleanly to avoid redundant API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((p) => (p.search === searchInput ? p : { ...p, search: searchInput, offset: 0 }));
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState(routeLeadId || null);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [bulkStaffId, setBulkStaffId] = useState('');
  const [bulkNotice, setBulkNotice] = useState('');

  useEffect(() => {
    if (routeLeadId) setSelectedLeadId(routeLeadId);
  }, [routeLeadId]);

  const [newLead, setNewLead] = useState({
    fullName: '',
    phone: '',
    email: '',
    product: 'msme-loan',
    requestedAmountRupees: '500000',
    stateCode: 'GJ',
    city: 'Ahmedabad',
    consentContact: true,
  });

  const [csvText, setCsvText] = useState(
    'full_name,phone,email,product,loan_amount,state,city,consent\nPriya Sandbox,9876501234,priya@sandbox.test,msme-loan,400000,GJ,Surat,true'
  );
  const [importResult, setImportResult] = useState(null);
  const [actionError, setActionError] = useState('');
  const [closeReason, setCloseReason] = useState('');
  const [drawerStaffId, setDrawerStaffId] = useState('');
  const [drawerAssignReason, setDrawerAssignReason] = useState('Assigned from Admin Lead CRM');

  const queryParams = {
    limit: filters.limit,
    offset: filters.offset,
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.source ? { source: filters.source } : {}),
    ...(filters.stateCode ? { stateCode: filters.stateCode } : {}),
    ...(filters.unassignedOnly ? { unassignedOnly: true } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useGetAdminLeadsQuery(queryParams);
  const { data: detailData, isLoading: loadingDetail } = useGetAdminLeadDetailQuery(selectedLeadId, {
    skip: !selectedLeadId,
  });
  const { data: staffData } = useGetAdminStaffQuery({ isActive: true });

  const [createLead, { isLoading: creating }] = useCreateAdminLeadMutation();
  const [importCsv, { isLoading: importing }] = useImportAdminLeadsCsvMutation();
  const [closeLead, { isLoading: closing }] = useCloseAdminLeadMutation();
  const [assignManual, { isLoading: assigning }] = useAssignLeadManualMutation();
  const [runAutoBatch, { isLoading: autoAllocating }] = useRunAllocationBatchMutation();

  const items = data?.data?.items ?? [];
  const total = data?.meta?.pagination?.total ?? 0;
  const staffOptions = staffData?.data?.staff ?? [];

  const handleCreateLead = async (e) => {
    e.preventDefault();
    setActionError('');
    try {
      await createLead({
        ...newLead,
        requestedAmountRupees: newLead.requestedAmountRupees ? Number(newLead.requestedAmountRupees) : null,
      }).unwrap();
      setShowCreateModal(false);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to create lead'));
    }
  };

  const handleCsvImport = async (dryRun) => {
    setActionError('');
    try {
      const res = await importCsv({ filename: 'admin-upload.csv', csvText, dryRun }).unwrap();
      setImportResult(res.data);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'CSV import failed'));
    }
  };

  const handleCloseLead = async () => {
    if (!selectedLeadId || closeReason.trim().length < 3) return;
    setActionError('');
    try {
      await closeLead({
        id: selectedLeadId,
        targetStatus: 'CLOSED_NOT_INTERESTED',
        reason: closeReason.trim(),
      }).unwrap();
      setCloseReason('');
      setSelectedLeadId(null);
      if (routeLeadId) navigate('/admin/leads');
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to close lead'));
    }
  };

  const handleBulkAssign = async () => {
    if (!bulkStaffId || selectedKeys.size === 0) return;
    setActionError('');
    setBulkNotice('');
    let ok = 0;
    for (const id of selectedKeys) {
      try {
        await assignManual({
          id,
          staffId: bulkStaffId,
          reason: 'Bulk lead assignment from Admin CRM',
          overrideQuota: false,
        }).unwrap();
        ok += 1;
      } catch (err) {
        setActionError(getApiErrorMessage(err, `Assigned ${ok} lead(s); stopped on quota or eligibility check.`));
        return;
      }
    }
    setBulkNotice(`Assigned ${ok} selected lead(s).`);
    setSelectedKeys(new Set());
  };

  const columns = [
    {
      key: 'ref',
      header: 'Lead Ref',
      sortable: true,
      sortValue: (l) => l.referenceCode,
      render: (l) => (
        <div className="uf-nowrap">
          <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>{l.referenceCode}</strong>
          <div className="uf-tabular" style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>
            {formatIstDateTime(l.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'applicant',
      header: 'Applicant',
      sortable: true,
      sortValue: (l) => l.fullName,
      render: (l) => (
        <div>
          <strong>{l.fullName}</strong>
          <div className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
            {l.phoneMasked}
          </div>
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product & Amount',
      sortable: true,
      sortValue: (l) => l.requestedAmountPaise || 0,
      render: (l) => (
        <div>
          <div>{l.productName || 'Unspecified'}</div>
          <strong className="uf-tabular" style={{ fontSize: 12.5, color: 'var(--uf-navy)' }}>
            {l.requestedAmountPaise ? formatInrFromPaise(l.requestedAmountPaise) : '—'}
          </strong>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location & Source',
      render: (l) => (
        <div>
          <div>{[l.cityName, l.stateName].filter(Boolean).join(', ') || '—'}</div>
          <span style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>{l.source}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (l) => l.status,
      render: (l) => <StatusBadge status={l.status} />,
    },
    {
      key: 'staff',
      header: 'Assigned Staff',
      render: (l) =>
        l.assignedStaffName ? (
          <strong>{l.assignedStaffName}</strong>
        ) : (
          <span style={{ color: 'var(--uf-muted)' }}>Unassigned</span>
        ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (l) => (
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => {
            setActionError('');
            setSelectedLeadId(l.id);
          }}
        >
          <Eye size={14} /> Inspect
        </button>
      ),
    },
  ];

  const leadDetail = detailData?.data?.lead;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Lead CRM &amp; Enquiries"
        subtitle={`Canonical PostgreSQL leads from Website, Meta Ads, Manual Entry & CSV Imports (${total} total).`}
        actions={
          <>
            <button
              type="button"
              disabled={autoAllocating}
              onClick={async () => {
                setActionError('');
                const res = await runAutoBatch({ limit: 50 }).unwrap();
                setBulkNotice(`Auto-allocation processed ${res.data.processed} leads (${res.data.assignedCount} assigned).`);
              }}
              className="btn btn-outline btn-sm"
            >
              {autoAllocating ? 'Allocating...' : 'Run Auto-Allocate'}
            </button>
            <button
              type="button"
              onClick={() => {
                setImportResult(null);
                setShowImportModal(true);
              }}
              className="btn btn-outline btn-sm"
            >
              <Upload size={15} /> Import CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setActionError('');
                setShowCreateModal(true);
              }}
              className="btn btn-secondary btn-sm"
            >
              <Plus size={15} /> Add Lead
            </button>
          </>
        }
      />

      <FilterBar>
        <div style={{ minWidth: 210, flex: '1 1 220px' }}>
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search name, ref, city..."
            ariaLabel="Search leads"
          />
        </div>
        <select
          aria-label="Filter by status"
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, offset: 0 }))}
        >
          <option value="">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by source"
          className="form-select"
          style={{ width: 'auto', minWidth: 140 }}
          value={filters.source}
          onChange={(e) => setFilters((p) => ({ ...p, source: e.target.value, offset: 0 }))}
        >
          <option value="">All Sources</option>
          <option value="WEBSITE">Website</option>
          <option value="META_ADS">Meta Ads</option>
          <option value="MANUAL">Manual</option>
          <option value="CSV_IMPORT">CSV Import</option>
        </select>
        <select
          aria-label="Filter by state"
          className="form-select"
          style={{ width: 'auto', minWidth: 150 }}
          value={filters.stateCode}
          onChange={(e) => setFilters((p) => ({ ...p, stateCode: e.target.value, offset: 0 }))}
        >
          <option value="">All States</option>
          <option value="GJ">Gujarat (GJ)</option>
          <option value="UP">Uttar Pradesh (UP)</option>
          <option value="MH">Maharashtra (MH)</option>
          <option value="RJ">Rajasthan (RJ)</option>
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={filters.unassignedOnly}
            onChange={(e) => setFilters((p) => ({ ...p, unassignedOnly: e.target.checked, offset: 0 }))}
          />
          Unassigned Only
        </label>
      </FilterBar>

      {selectedKeys.size > 0 && (
        <div
          className="uf-card"
          style={{
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            borderColor: 'var(--uf-orange)',
            background: '#fffaf4',
          }}
        >
          <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>
            {selectedKeys.size} lead(s) selected
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              aria-label="Bulk assign staff selector"
              className="form-select"
              style={{ width: 'auto', minWidth: 200 }}
              value={bulkStaffId}
              onChange={(e) => setBulkStaffId(e.target.value)}
            >
              <option value="">Choose staff to assign...</option>
              {staffOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.assignedTodayCount}/{s.dailyQuota})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!bulkStaffId || assigning}
              onClick={() => void handleBulkAssign()}
              className="btn btn-secondary btn-sm"
            >
              Assign Selected
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setSelectedKeys(new Set())}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {bulkNotice && <div className="uf-banner-compliance">{bulkNotice}</div>}
      {actionError && !showCreateModal && !showImportModal && !selectedLeadId && (
        <ErrorState message={actionError} />
      )}

      {isLoading && <LoadingSkeleton variant="table" rows={6} />}
      {isError && (
        <ErrorState
          title="Unable to load leads"
          message={getApiErrorMessage(error, 'Check your session and API server')}
          onRetry={refetch}
        />
      )}

      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(l) => l.id}
          emptyTitle="No matching leads"
          emptyDescription="Try clearing search filters or capture a manual/CSV lead."
          selectable
          selectedKeys={selectedKeys}
          onToggleKey={(id) => {
            setSelectedKeys((prev) => {
              const next = new Set(prev);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            });
          }}
          onToggleAll={(checked) => {
            setSelectedKeys(checked ? new Set(items.map((l) => l.id)) : new Set());
          }}
          pagination={{
            total,
            limit: filters.limit,
            offset: filters.offset,
            onOffsetChange: (nextOffset) => setFilters((p) => ({ ...p, offset: nextOffset })),
          }}
        />
      )}

      {/* Create Lead Modal */}
      <AccessibleModal open={showCreateModal} title="Add Verified Manual Lead" onClose={() => setShowCreateModal(false)}>
        {actionError && <div className="mb-3"><ErrorState message={actionError} /></div>}
        <form onSubmit={handleCreateLead} style={{ display: 'grid', gap: 10 }}>
          <FormField id="mlName" label="Full Name" required>
            <input id="mlName" className="form-input" value={newLead.fullName} onChange={(e) => setNewLead({ ...newLead, fullName: e.target.value })} required />
          </FormField>
          <FormField id="mlPhone" label="10-Digit Mobile" required>
            <input id="mlPhone" className="form-input uf-tabular" maxLength={10} value={newLead.phone} onChange={(e) => setNewLead({ ...newLead, phone: e.target.value.replace(/\D/g, '') })} required />
          </FormField>
          <FormField id="mlProduct" label="Product">
            <select id="mlProduct" className="form-select" value={newLead.product} onChange={(e) => setNewLead({ ...newLead, product: e.target.value })}>
              <option value="msme-loan">MSME Loan</option>
              <option value="personal-loan">Personal Loan</option>
              <option value="home-loan">Home Loan</option>
              <option value="business-loan">Business Loan</option>
            </select>
          </FormField>
          <div className="grid md-grid-2 gap-3">
            <FormField id="mlState" label="State Code">
              <input id="mlState" className="form-input" value={newLead.stateCode} onChange={(e) => setNewLead({ ...newLead, stateCode: e.target.value })} />
            </FormField>
            <FormField id="mlCity" label="City">
              <input id="mlCity" className="form-input" value={newLead.city} onChange={(e) => setNewLead({ ...newLead, city: e.target.value })} />
            </FormField>
          </div>
          <button type="submit" disabled={creating} className="btn btn-secondary w-full">
            {creating ? 'Creating...' : 'Save Lead'}
          </button>
        </form>
      </AccessibleModal>

      {/* CSV Import Modal */}
      <AccessibleModal open={showImportModal} title="CSV Lead Import (Formula-Safe)" onClose={() => setShowImportModal(false)}>
        {actionError && <div className="mb-3"><ErrorState message={actionError} /></div>}
        <FormField id="csvBox" label="CSV Payload (max 500 rows)">
          <textarea
            id="csvBox"
            rows={6}
            className="form-textarea"
            style={{ fontFamily: 'monospace', fontSize: 12.5 }}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
        </FormField>
        {importResult && (
          <div className="uf-banner-compliance mb-3">
            <strong>{importResult.dryRun ? 'Dry-Run Preview:' : 'Import Completed:'}</strong>{' '}
            Rows: {importResult.totalRows} | Valid: {importResult.validCount} | Imported: {importResult.importedCount} | Duplicates: {importResult.duplicateCount} | Errors: {importResult.errorCount}
          </div>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" disabled={importing} onClick={() => void handleCsvImport(true)} className="btn btn-outline" style={{ flex: 1 }}>
            Preview (Dry Run)
          </button>
          <button type="button" disabled={importing} onClick={() => void handleCsvImport(false)} className="btn btn-secondary" style={{ flex: 1 }}>
            Execute Import
          </button>
        </div>
      </AccessibleModal>

      {/* Lead Detail & Assignment Drawer */}
      <DetailDrawer
        open={Boolean(selectedLeadId)}
        title={leadDetail ? `Lead ${leadDetail.referenceCode}` : 'Lead Detail'}
        subtitle={leadDetail ? `${leadDetail.fullName} • ${leadDetail.source}` : undefined}
        onClose={() => {
          setSelectedLeadId(null);
          if (routeLeadId) navigate('/admin/leads');
        }}
      >
        {actionError && <ErrorState message={actionError} />}
        {loadingDetail && <LoadingSkeleton variant="detail" rows={4} />}
        {leadDetail && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <StatusBadge status={leadDetail.status} />
              <span style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
                Assignee: <strong>{leadDetail.assignedStaffName || 'Unassigned'}</strong>
              </span>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 8,
                background: 'var(--uf-bg)',
                border: '1px solid var(--uf-border)',
                fontSize: 13.5,
                display: 'grid',
                gap: 6,
              }}
            >
              <div><strong>Applicant:</strong> {leadDetail.fullName}</div>
              <div className="uf-tabular"><strong>Phone:</strong> {leadDetail.phoneFull || leadDetail.phoneMasked}</div>
              {(leadDetail.emailFull || leadDetail.emailMasked) && (
                <div><strong>Email:</strong> {leadDetail.emailFull || leadDetail.emailMasked}</div>
              )}
              <div><strong>Product:</strong> {leadDetail.productName || leadDetail.productSlug || 'Unspecified'}</div>
            </div>

            {staffOptions.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!drawerStaffId) return;
                  setActionError('');
                  try {
                    await assignManual({
                      id: leadDetail.id,
                      staffId: drawerStaffId,
                      reason: drawerAssignReason,
                      overrideQuota: false,
                    }).unwrap();
                    setBulkNotice(`Assigned ${leadDetail.referenceCode} successfully.`);
                  } catch (err) {
                    setActionError(getApiErrorMessage(err, 'Unable to assign lead'));
                  }
                }}
                style={{ display: 'grid', gap: 8, paddingTop: 10, borderTop: '1px solid var(--uf-border)' }}
              >
                <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>Assign / Reassign Staff</strong>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <select
                    aria-label="Assign staff member"
                    className="form-select"
                    style={{ flex: '1 1 180px' }}
                    value={drawerStaffId}
                    onChange={(e) => setDrawerStaffId(e.target.value)}
                  >
                    <option value="">Choose operations staff...</option>
                    {staffOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.assignedTodayCount}/{s.dailyQuota})
                      </option>
                    ))}
                  </select>
                  <button type="submit" disabled={!drawerStaffId || assigning} className="btn btn-primary btn-sm">
                    <UserCheck size={14} /> Assign
                  </button>
                </div>
                <input
                  className="form-input"
                  placeholder="Assignment note..."
                  value={drawerAssignReason}
                  onChange={(e) => setDrawerAssignReason(e.target.value)}
                />
              </form>
            )}

            <div>
              <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)', display: 'block', marginBottom: 8 }}>
                Status &amp; Contact Timeline
              </strong>
              <ActivityTimeline
                items={(leadDetail.history || []).map((h) => ({
                  id: h.id,
                  title: (h.toStatus || 'EVENT').replace(/_/g, ' '),
                  subtitle: h.reason || 'Status transition',
                  timestamp: formatIstDateTime(h.createdAt),
                  badgeStatus: h.toStatus,
                }))}
              />
            </div>

            {leadDetail.status !== 'CLOSED_NOT_INTERESTED' && leadDetail.status !== 'WITHDRAWN' && (
              <div style={{ paddingTop: 12, borderTop: '1px solid var(--uf-border)' }}>
                <FormField id="closeReasonInput" label="Close Lead Reason" hint="Permanent closure requires at least 3 characters.">
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="closeReasonInput"
                      className="form-input"
                      placeholder="e.g. Duplicate or customer requested stop"
                      value={closeReason}
                      onChange={(e) => setCloseReason(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={closing || closeReason.trim().length < 3}
                      onClick={() => void handleCloseLead()}
                      className="btn btn-danger btn-sm"
                    >
                      Close Lead
                    </button>
                  </div>
                </FormField>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
