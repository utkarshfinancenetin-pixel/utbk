import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { City, State } from 'country-state-city';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FilePlus2,
  MapPin,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { formatInrFromPaise, formatIstDateTime } from '@utkarsh/contracts';
import {
  ActivityTimeline,
  ApplicationStatusTracker,
  ConfirmationDialog,
  DocumentChecklist,
  EmptyState,
  ErrorState,
  FormField,
  FormStepper,
  LoadingSkeleton,
  PageHeader,
  PrintableDocumentSlip,
  StatusBadge,
} from '@utkarsh/ui';
import {
  useCreateCustomerApplicationMutation,
  useGetCatalogProductsQuery,
  useGetCustomerApplicationDetailQuery,
  useGetLocationCitiesQuery,
  useGetLocationDistrictsQuery,
  useGetLocationStatesQuery,
  useGetMeQuery,
  useGetProductFormQuery,
  useRespondToInfoRequestMutation,
  useSaveApplicationStepMutation,
  useSearchPincodesQuery,
  useSubmitApplicationMutation,
  useWithdrawApplicationMutation,
} from '../../api/baseApi';
import { COMPANY_CONFIG } from '../../data/companyConfig';
import { getApiErrorMessage } from '../../errors';

const STEP_KEYS = [
  'loan_request',
  'personal_contact',
  'address_geography',
  'employment_financial',
  'review_consent',
];

const WIZARD_STEPS = [
  { key: 'loan_request', title: 'Loan Requirement', description: 'Product, purpose & amount' },
  { key: 'personal_contact', title: 'Personal & Contact', description: 'Applicant identity & confirmation' },
  { key: 'address_geography', title: 'Location & PIN Code', description: 'State, district, city & PIN' },
  { key: 'employment_financial', title: 'Employment & Income', description: 'Occupation & earnings band' },
  { key: 'review_consent', title: 'Summary & Submit', description: 'Final review & declaration' },
];

export function NewCustomerApplicationPage() {
  const navigate = useNavigate();
  const { data: catalogData, isLoading, isError, error, refetch } = useGetCatalogProductsQuery();
  const [createDraft, { isLoading: creating }] = useCreateCustomerApplicationMutation();

  const [productSlug, setProductSlug] = useState('');
  const [amountRupees, setAmountRupees] = useState('500000');
  const [tenureMonths, setTenureMonths] = useState('36');
  const [errorMsg, setErrorMsg] = useState('');

  const products = catalogData?.data?.products ?? [];
  const selectedProduct = products.find((p) => p.slug === productSlug) || products[0];

  const handleStart = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const effectiveSlug = selectedProduct?.slug || productSlug;
    if (!effectiveSlug) {
      setErrorMsg('Please select a loan product.');
      return;
    }
    try {
      const res = await createDraft({
        productSlug: effectiveSlug,
        requestedAmountRupees: Number(amountRupees),
        requestedTenureMonths: Number(tenureMonths),
      }).unwrap();
      navigate(`/customer/applications/${res.data.application.id}/edit/1`, { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to create application draft'));
    }
  };

  if (isLoading) return <LoadingSkeleton variant="detail" rows={4} />;
  if (isError) return <ErrorState message={getApiErrorMessage(error, 'Unable to load loan catalog')} onRetry={refetch} />;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title="Start a New Loan Application"
        subtitle="Create a saved application draft with zero upfront or intermediary charges."
        actions={
          <Link to="/customer/applications" className="btn btn-outline btn-sm">
            <ArrowLeft size={14} /> My Applications
          </Link>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 20, alignItems: 'start' }}>
        <div className="uf-card" style={{ borderTop: '3px solid var(--uf-orange)' }}>
          {errorMsg && <div className="mb-4"><ErrorState message={errorMsg} /></div>}

          <form onSubmit={handleStart}>
            <FormField id="newAppProduct" label="Select Loan Product" required>
              <select
                id="newAppProduct"
                className="form-select"
                value={selectedProduct?.slug || ''}
                onChange={(e) => setProductSlug(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid md-grid-2 gap-4">
              <FormField
                id="newAppAmount"
                label="Requested Amount (₹)"
                required
                hint="Minimum ₹10,000; indicative eligibility varies by product."
              >
                <input
                  id="newAppAmount"
                  type="number"
                  className="form-input uf-tabular"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  required
                  min={10000}
                />
              </FormField>

              <FormField id="newAppTenure" label="Desired Tenure (Months)" required hint="12 to 360 months">
                <input
                  id="newAppTenure"
                  type="number"
                  className="form-input uf-tabular"
                  value={tenureMonths}
                  onChange={(e) => setTenureMonths(e.target.value)}
                  required
                  min={12}
                  max={360}
                />
              </FormField>
            </div>

            <button type="submit" disabled={creating} className="btn btn-secondary w-full btn-lg">
              <FilePlus2 size={16} /> {creating ? 'Creating Saved Draft...' : 'Save Draft & Continue to Step 1'}
            </button>
          </form>
        </div>

        <div className="uf-card" style={{ display: 'grid', gap: 14, borderTop: '3px solid var(--uf-navy)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ color: 'var(--uf-navy)', fontSize: 15 }}>Selected Product Overview</strong>
            {selectedProduct?.categoryValue && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: 'var(--uf-blue-tint)',
                  color: 'var(--uf-blue)',
                }}
              >
                {selectedProduct.categoryValue}
              </span>
            )}
          </div>
          {selectedProduct ? (
            (() => {
              const amountRange =
                selectedProduct.amountSummary ||
                (selectedProduct.minAmountPaise != null && selectedProduct.maxAmountPaise != null
                  ? `${formatInrFromPaise(selectedProduct.minAmountPaise)} – ${formatInrFromPaise(selectedProduct.maxAmountPaise)}`
                  : 'Varies by eligibility');
              const tenureRange =
                selectedProduct.tenureSummary ||
                (selectedProduct.minTenureMonths != null && selectedProduct.maxTenureMonths != null
                  ? `${selectedProduct.minTenureMonths} – ${selectedProduct.maxTenureMonths} Months`
                  : '12 – 360 Months');

              return (
                <>
                  <div>
                    <div style={{ fontSize: 19, fontWeight: 700, color: 'var(--uf-navy)' }}>{selectedProduct.title}</div>
                    <div style={{ fontSize: 13.5, color: 'var(--uf-muted)', marginTop: 2 }}>{selectedProduct.shortTag}</div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 10,
                    }}
                  >
                    <div style={{ padding: 11, borderRadius: 8, background: 'var(--uf-surface-subtle, #F2F5F9)', border: '1px solid var(--uf-border)' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--uf-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Amount Range
                      </div>
                      <div className="uf-tabular" style={{ fontSize: 13, fontWeight: 700, color: 'var(--uf-navy)', marginTop: 3 }}>
                        {amountRange}
                      </div>
                    </div>
                    <div style={{ padding: 11, borderRadius: 8, background: 'var(--uf-surface-subtle, #F2F5F9)', border: '1px solid var(--uf-border)' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--uf-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Tenure Range
                      </div>
                      <div className="uf-tabular" style={{ fontSize: 13, fontWeight: 700, color: 'var(--uf-navy)', marginTop: 3 }}>
                        {tenureRange}
                      </div>
                    </div>
                    <div style={{ padding: 11, borderRadius: 8, background: 'var(--uf-surface-subtle, #F2F5F9)', border: '1px solid var(--uf-border)' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--uf-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Intermediary Fee
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#065F46', marginTop: 3 }}>
                        {selectedProduct.processingFeeSummary || 'Zero intermediary fee'}
                      </div>
                    </div>
                    <div style={{ padding: 11, borderRadius: 8, background: 'var(--uf-surface-subtle, #F2F5F9)', border: '1px solid var(--uf-border)' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--uf-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        Credit Eligibility
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--uf-navy)', marginTop: 3 }}>
                        {selectedProduct.minCibilLabel || 'Subject to lender review'}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()
          ) : (
            <EmptyState title="Select a loan product" />
          )}
          <div className="uf-banner-compliance">
            <ShieldCheck size={15} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 6 }} />
            Drafts save securely after each step so you can pause and resume on desktop or mobile anytime.
          </div>
        </div>
      </div>
    </div>
  );
}

export function CustomerApplicationWizardPage() {
  const { id, step = '1' } = useParams();
  const navigate = useNavigate();
  const stepNum = Math.min(5, Math.max(1, Number(step) || 1));
  const stepKey = STEP_KEYS[stepNum - 1];

  const { data: meData } = useGetMeQuery();
  const { data: detailRes, isLoading, isError, error, refetch } = useGetCustomerApplicationDetailQuery(id);
  const app = detailRes?.data?.application;

  const { data: formDefRes } = useGetProductFormQuery(app?.productSlug, { skip: !app?.productSlug });
  const { data: statesRes } = useGetLocationStatesQuery();

  const [saveStep, { isLoading: saving }] = useSaveApplicationStepMutation();
  const [submitApp, { isLoading: submitting }] = useSubmitApplicationMutation();

  const [localVersion, setLocalVersion] = useState(1);
  const [lastSavedAt, setLastSavedAt] = useState('');
  const [saveError, setSaveError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [stepPayloads, setStepPayloads] = useState({
    loan_request: { purpose: 'Working Capital', applicantType: 'INDIVIDUAL', requestedAmountRupees: 500000, requestedTenureMonths: 36 },
    personal_contact: { fullName: '', ageConfirmed: true, alternatePhone: '' },
    address_geography: { stateCode: 'GJ', districtId: '', districtName: '', cityId: '', cityName: '', pincode: '', addressLine: '' },
    employment_financial: { employmentCategory: 'Business Owner', entityName: '', monthlyIncomeBand: '50000_100000', udyamNumber: '' },
    documents_verification: { lenderHandoffAcknowledged: true },
    review_consent: { consentAccepted: false, marketingOptIn: false },
  });

  useEffect(() => {
    if (!app) return;
    setLocalVersion(app.version);
    const merged = { ...stepPayloads };
    for (const s of app.steps ?? []) {
      merged[s.stepKey] = { ...(merged[s.stepKey] || {}), ...(s.payload || {}) };
    }
    if (!merged.personal_contact.fullName && meData?.data?.user?.fullName) {
      merged.personal_contact.fullName = meData.data.user.fullName;
    }
    merged.loan_request.requestedAmountRupees = Math.round(app.requestedAmountPaise / 100);
    if (app.requestedTenureMonths) {
      merged.loan_request.requestedTenureMonths = app.requestedTenureMonths;
    }
    setStepPayloads(merged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app?.id, meData?.data?.user?.fullName]);

  useEffect(() => {
    if (app?.version && app.version > localVersion) {
      setLocalVersion(app.version);
    }
  }, [app?.version, localVersion]);

  const [livePinHints, setLivePinHints] = useState([]);
  const [pinLookupLoading, setPinLookupLoading] = useState(false);

  const selectedState = stepPayloads.address_geography.stateCode || 'GJ';
  const selectedDistrict = stepPayloads.address_geography.districtId || '';
  const pincodeQuery = stepPayloads.address_geography.pincode || '';
  const { data: districtsRes } = useGetLocationDistrictsQuery(selectedState, { skip: !selectedState });
  const { data: citiesRes } = useGetLocationCitiesQuery(selectedDistrict, { skip: !selectedDistrict });
  const { data: pinSearchRes } = useSearchPincodesQuery(pincodeQuery, {
    skip: stepNum !== 3 || pincodeQuery.length < 4,
  });

  // Free live India Post PIN code lookup when user types 6 digits
  useEffect(() => {
    if (stepNum !== 3 || !/^\d{6}$/.test(pincodeQuery)) {
      setLivePinHints([]);
      return;
    }
    let cancelled = false;
    setPinLookupLoading(true);
    fetch(`https://api.postalpincode.in/pincode/${pincodeQuery}`)
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        const entry = Array.isArray(json) ? json[0] : null;
        if (entry?.Status !== 'Success' || !Array.isArray(entry.PostOffice)) {
          setLivePinHints([]);
          return;
        }
        const allStates = State.getStatesOfCountry('IN');
        const mapped = entry.PostOffice.slice(0, 5).map((po) => {
          const matchedState = allStates.find(
            (s) => s.name.toLowerCase() === String(po.State || '').toLowerCase()
          );
          return {
            pincode: pincodeQuery,
            areaName: po.Name || '',
            cityName: po.Block && po.Block !== 'NA' ? po.Block : po.District || '',
            districtName: po.District || '',
            stateName: po.State || '',
            stateCode: matchedState?.isoCode || selectedState,
          };
        });
        setLivePinHints(mapped);
      })
      .catch(() => {
        if (!cancelled) setLivePinHints([]);
      })
      .finally(() => {
        if (!cancelled) setPinLookupLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pincodeQuery, stepNum, selectedState]);

  const states = useMemo(() => {
    const pkgStates = State.getStatesOfCountry('IN').map((s) => ({
      code: s.isoCode,
      name: s.name,
    }));
    const apiStates = statesRes?.data?.states ?? [];
    const seen = new Set();
    return [...pkgStates, ...apiStates]
      .filter((s) => {
        if (!s?.code || seen.has(s.code)) return false;
        seen.add(s.code);
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [statesRes?.data?.states]);

  const districts = useMemo(() => {
    const pkgCities = City.getCitiesOfState('IN', selectedState).map((c) => ({
      id: c.name,
      name: c.name,
    }));
    const apiDistricts = districtsRes?.data?.districts ?? [];
    const seen = new Set();
    return [...apiDistricts, ...pkgCities]
      .filter((d) => {
        const key = String(d?.name || '').toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [selectedState, districtsRes?.data?.districts]);

  const cities = useMemo(() => {
    const pkgCities = City.getCitiesOfState('IN', selectedState).map((c) => ({
      id: c.name,
      name: c.name,
    }));
    const apiCities = citiesRes?.data?.cities ?? [];
    const seen = new Set();
    return [...apiCities, ...pkgCities]
      .filter((c) => {
        const key = String(c?.name || '').toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [selectedState, citiesRes?.data?.cities]);

  const completedStepKeys = useMemo(
    () => new Set((app?.steps ?? []).filter((s) => s.isComplete).map((s) => s.stepKey)),
    [app?.steps]
  );

  if (isLoading) return <LoadingSkeleton variant="detail" rows={5} />;
  if (isError || !app) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Unable to load application draft')}
        onRetry={refetch}
      />
    );
  }

  const updateCurrentPayload = (patch) => {
    setStepPayloads((prev) => ({
      ...prev,
      [stepKey]: { ...prev[stepKey], ...patch },
    }));
    setFieldErrors((prev) => {
      if (!prev || Object.keys(prev).length === 0) return prev;
      const next = { ...prev };
      for (const k of Object.keys(patch)) {
        delete next[k];
      }
      return next;
    });
  };

  const invalidStyle = (key) =>
    fieldErrors[key]
      ? { borderColor: '#DC2626', backgroundColor: '#FEF2F2', boxShadow: '0 0 0 1px rgba(220,38,38,0.18)' }
      : undefined;

  const renderFieldErr = (key) =>
    fieldErrors[key] ? (
      <span style={{ display: 'block', marginTop: 4, fontSize: 12, fontWeight: 500, color: '#B91C1C' }}>
        {fieldErrors[key]}
      </span>
    ) : null;

  const validateCurrentStep = (sNum = stepNum) => {
    const p = stepPayloads[STEP_KEYS[sNum - 1]] || {};
    const errs = {};

    if (sNum === 1) {
      if (!String(p.purpose || '').trim() || String(p.purpose || '').trim().length < 2) {
        errs.purpose = 'Please enter the loan purpose.';
      }
      if (!p.applicantType) {
        errs.applicantType = 'Please select an applicant type.';
      }
      const amt = Number(p.requestedAmountRupees);
      if (!Number.isFinite(amt) || amt < 10000) {
        errs.requestedAmountRupees = 'Enter a valid loan amount (minimum ₹10,000).';
      }
      const ten = Number(p.requestedTenureMonths);
      if (!Number.isInteger(ten) || ten < 12 || ten > 360) {
        errs.requestedTenureMonths = 'Enter a tenure between 12 and 360 months.';
      }
    } else if (sNum === 2) {
      if (!String(p.fullName || '').trim() || String(p.fullName || '').trim().length < 2) {
        errs.fullName = 'Full legal name is required (min 2 characters).';
      }
      if (p.alternatePhone && !/^\d{10}$/.test(String(p.alternatePhone))) {
        errs.alternatePhone = 'Enter a valid 10-digit Indian mobile number.';
      }
      if (!p.ageConfirmed) {
        errs.ageConfirmed = 'Please confirm you are 21+ years old and an Indian resident.';
      }
    } else if (sNum === 3) {
      if (!p.stateCode) {
        errs.stateCode = 'Please select a State / UT.';
      }
      if (!p.districtId && !String(p.districtName || '').trim()) {
        errs.districtId = 'Please select a District.';
      }
      if (
        (!p.cityId && !String(p.cityName || '').trim()) ||
        (p.cityId === '__custom__' && String(p.cityName || '').trim().length < 2)
      ) {
        errs.cityId =
          p.cityId === '__custom__'
            ? 'Please enter your city / town name.'
            : 'Please select a City / Town.';
      }
      if (!/^\d{6}$/.test(String(p.pincode || ''))) {
        errs.pincode = 'Enter a valid 6-digit Indian PIN code.';
      }
    } else if (sNum === 4) {
      if (!String(p.employmentCategory || '').trim()) {
        errs.employmentCategory = 'Please select an employment / business category.';
      }
    } else if (sNum === 5) {
      if (!p.consentAccepted) {
        errs.consentAccepted = 'Please accept the declaration & consent checkbox to submit.';
      }
    }

    setFieldErrors(errs);
    return errs;
  };

  const handleSaveStep = async (goNext = false) => {
    setSaveError('');
    if (goNext) {
      const errs = validateCurrentStep(stepNum);
      if (Object.keys(errs).length > 0) {
        setSaveError('Please fill in all highlighted required fields before continuing.');
        return;
      }
    } else {
      setFieldErrors({});
    }
    try {
      const expectedVersion = Math.max(localVersion, app?.version ?? 1);
      const res = await saveStep({
        id: app.id,
        stepKey,
        expectedVersion,
        isComplete: goNext ? true : Object.keys(validateCurrentStep(stepNum)).length === 0,
        payload: stepPayloads[stepKey],
      }).unwrap();
      setLocalVersion(res.data.application.version);
      setLastSavedAt(new Date().toLocaleTimeString('en-IN'));
      setFieldErrors({});
      if (goNext && stepNum < 5) {
        navigate(`/customer/applications/${app.id}/edit/${stepNum + 1}`);
      }
    } catch (err) {
      if (err?.status === 409) {
        refetch();
      }
      setSaveError(getApiErrorMessage(err, 'Unable to save step'));
    }
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    setSaveError('');
    const errs = validateCurrentStep(5);
    if (Object.keys(errs).length > 0) {
      setSaveError('Please accept the required declaration & consent before submitting.');
      return;
    }
    try {
      const expectedVersion = Math.max(localVersion, app?.version ?? 1);
      const stepSave = await saveStep({
        id: app.id,
        stepKey: 'review_consent',
        expectedVersion,
        isComplete: true,
        payload: stepPayloads.review_consent,
      }).unwrap();

      await submitApp({
        id: app.id,
        expectedVersion: stepSave.data.application.version,
        consentAccepted: stepPayloads.review_consent.consentAccepted,
        marketingOptIn: stepPayloads.review_consent.marketingOptIn,
      }).unwrap();

      navigate(`/customer/applications/${app.id}/track`, { replace: true });
    } catch (err) {
      setSaveError(getApiErrorMessage(err, 'Unable to submit application'));
    }
  };

  const pincodeHints = livePinHints.length > 0 ? livePinHints : pinSearchRes?.data?.pincodes ?? [];
  const docReqs = formDefRes?.data?.form?.documentRequirements ?? [];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title={`${app.productTitle} Application`}
        subtitle={`Reference ${app.referenceCode} • ${lastSavedAt ? `Saved at ${lastSavedAt}` : `Draft v${localVersion}`}`}
        actions={
          <>
            <StatusBadge status={app.status} />
            <Link to="/customer/applications" className="btn btn-outline btn-sm">
              Exit to List
            </Link>
          </>
        }
      />

      {/* Responsive Wizard Container: Left vertical stepper + Right form card */}
      <div className="uf-wizard-split">
        <div className="uf-card" style={{ display: 'grid', gap: 14, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13.5, color: 'var(--uf-navy)' }}>Application Steps</strong>
            <span className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-muted)' }}>
              Step {stepNum} of 5
            </span>
          </div>

          <FormStepper
            steps={WIZARD_STEPS}
            currentIndex={stepNum - 1}
            completedKeys={completedStepKeys}
            onSelectStep={(idx) => {
              setFieldErrors({});
              setSaveError('');
              navigate(`/customer/applications/${app.id}/edit/${idx + 1}`);
            }}
          />

          <div
            style={{
              padding: 12,
              borderRadius: 8,
              background: 'var(--uf-bg)',
              border: '1px solid var(--uf-border)',
              fontSize: 12.5,
              display: 'grid',
              gap: 4,
            }}
          >
            <div style={{ color: 'var(--uf-muted)' }}>Requested Loan</div>
            <strong className="uf-tabular" style={{ fontSize: 16, color: 'var(--uf-navy)' }}>
              {formatInrFromPaise(stepPayloads.loan_request.requestedAmountRupees * 100 || app.requestedAmountPaise)}
            </strong>
            <span className="uf-tabular" style={{ color: 'var(--uf-muted)' }}>
              Tenure: {stepPayloads.loan_request.requestedTenureMonths || app.requestedTenureMonths || 36} months
            </span>
          </div>
        </div>

        <div className="uf-card" style={{ minWidth: 0, borderTop: '3px solid var(--uf-navy)' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              borderBottom: '1px solid var(--uf-border)',
              paddingBottom: 14,
              marginBottom: 18,
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--uf-orange)', textTransform: 'uppercase' }}>
                Step {stepNum} of 5
              </div>
              <h2 style={{ margin: '2px 0 0', fontSize: 20, color: 'var(--uf-navy)' }}>
                {WIZARD_STEPS[stepNum - 1].title}
              </h2>
            </div>
            <span className="uf-tabular" style={{ fontSize: 12.5, color: 'var(--uf-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={13} />
              {lastSavedAt ? `Saved ${lastSavedAt}` : `Revision v${localVersion}`}
            </span>
          </div>

          {saveError && (
            <div className="mb-4">
              <ErrorState title="Save error" message={saveError} />
            </div>
          )}

          {stepNum === 1 && (
            <div className="grid md-grid-2 gap-4">
              <FormField id="st1Purpose" label="Loan Purpose" required>
                <input
                  id="st1Purpose"
                  className="form-input"
                  style={invalidStyle('purpose')}
                  value={stepPayloads.loan_request.purpose || ''}
                  onChange={(e) => updateCurrentPayload({ purpose: e.target.value })}
                  placeholder="e.g. Working capital, expansion"
                />
                {renderFieldErr('purpose')}
              </FormField>

              <FormField id="st1Type" label="Applicant Type" required>
                <select
                  id="st1Type"
                  className="form-select"
                  style={invalidStyle('applicantType')}
                  value={stepPayloads.loan_request.applicantType}
                  onChange={(e) => updateCurrentPayload({ applicantType: e.target.value })}
                >
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="PROPRIETORSHIP">Proprietorship / MSME</option>
                  <option value="PARTNERSHIP_COMPANY">Partnership / Pvt Ltd</option>
                </select>
                {renderFieldErr('applicantType')}
              </FormField>

              <FormField id="st1Amount" label="Requested Amount (₹)" required>
                <input
                  id="st1Amount"
                  type="number"
                  className="form-input uf-tabular"
                  style={invalidStyle('requestedAmountRupees')}
                  value={stepPayloads.loan_request.requestedAmountRupees}
                  onChange={(e) => updateCurrentPayload({ requestedAmountRupees: Number(e.target.value) })}
                />
                {renderFieldErr('requestedAmountRupees')}
              </FormField>

              <FormField id="st1Tenure" label="Tenure (Months)" required>
                <input
                  id="st1Tenure"
                  type="number"
                  className="form-input uf-tabular"
                  style={invalidStyle('requestedTenureMonths')}
                  value={stepPayloads.loan_request.requestedTenureMonths}
                  onChange={(e) => updateCurrentPayload({ requestedTenureMonths: Number(e.target.value) })}
                />
                {renderFieldErr('requestedTenureMonths')}
              </FormField>
            </div>
          )}

          {stepNum === 2 && (
            <div style={{ display: 'grid', gap: 12 }}>
              <FormField id="st2Name" label="Full Legal Name" required hint="Must match official identity records.">
                <input
                  id="st2Name"
                  className="form-input"
                  style={invalidStyle('fullName')}
                  value={stepPayloads.personal_contact.fullName || ''}
                  onChange={(e) => updateCurrentPayload({ fullName: e.target.value })}
                  required
                />
                {renderFieldErr('fullName')}
              </FormField>

              <FormField id="st2Alt" label="Alternate Contact (Optional)" hint="10-digit Indian mobile number">
                <input
                  id="st2Alt"
                  className="form-input uf-tabular"
                  style={invalidStyle('alternatePhone')}
                  maxLength={10}
                  value={stepPayloads.personal_contact.alternatePhone || ''}
                  onChange={(e) => updateCurrentPayload({ alternatePhone: e.target.value.replace(/\D/g, '') })}
                />
                {renderFieldErr('alternatePhone')}
              </FormField>

              <div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: `1px solid ${fieldErrors.ageConfirmed ? '#DC2626' : 'var(--uf-border)'}`,
                    background: fieldErrors.ageConfirmed ? '#FEF2F2' : 'var(--uf-bg)',
                    fontSize: 13.5,
                    fontWeight: 500,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(stepPayloads.personal_contact.ageConfirmed)}
                    onChange={(e) => updateCurrentPayload({ ageConfirmed: e.target.checked })}
                  />
                  I confirm I am at least 21 years old and an Indian resident.
                </label>
                {renderFieldErr('ageConfirmed')}
              </div>
            </div>
          )}

          {stepNum === 3 && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div className="grid md-grid-2 gap-4">
                <FormField id="st3State" label="State / UT" required>
                  <select
                    id="st3State"
                    className="form-select"
                    style={invalidStyle('stateCode')}
                    value={stepPayloads.address_geography.stateCode || ''}
                    onChange={(e) =>
                      updateCurrentPayload({
                        stateCode: e.target.value,
                        districtId: '',
                        districtName: '',
                        cityId: '',
                        cityName: '',
                      })
                    }
                  >
                    {states.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                  {renderFieldErr('stateCode')}
                </FormField>

                <FormField id="st3Dist" label="District" required>
                  <select
                    id="st3Dist"
                    className="form-select"
                    style={invalidStyle('districtId')}
                    value={stepPayloads.address_geography.districtId || ''}
                    onChange={(e) => {
                      const found = districts.find((d) => d.id === e.target.value);
                      updateCurrentPayload({
                        districtId: e.target.value,
                        districtName: found?.name || '',
                        cityId: '',
                        cityName: '',
                      });
                    }}
                  >
                    <option value="">Select District</option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {renderFieldErr('districtId')}
                </FormField>

                <FormField id="st3City" label="City / Town" required>
                  <select
                    id="st3City"
                    className="form-select"
                    style={invalidStyle('cityId')}
                    value={stepPayloads.address_geography.cityId || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        updateCurrentPayload({ cityId: '__custom__', cityName: '' });
                        return;
                      }
                      const found = cities.find((c) => c.id === val);
                      updateCurrentPayload({ cityId: val, cityName: found?.name || '' });
                    }}
                  >
                    <option value="">Select City</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="__custom__">Other (Enter manually)</option>
                  </select>
                  {stepPayloads.address_geography.cityId === '__custom__' && (
                    <input
                      id="st3CityCustom"
                      className="form-input"
                      style={{ marginTop: 8, ...(invalidStyle('cityId') || {}) }}
                      value={stepPayloads.address_geography.cityName || ''}
                      onChange={(e) => updateCurrentPayload({ cityName: e.target.value })}
                      placeholder="Enter your city / town name"
                    />
                  )}
                  {renderFieldErr('cityId')}
                </FormField>

                <FormField
                  id="st3Pin"
                  label="PIN Code"
                  required
                  hint={pinLookupLoading ? 'Looking up India Post PIN...' : '6-digit Indian postal code (auto-fills location)'}
                >
                  <input
                    id="st3Pin"
                    maxLength={6}
                    className="form-input uf-tabular"
                    style={invalidStyle('pincode')}
                    value={stepPayloads.address_geography.pincode || ''}
                    onChange={(e) => updateCurrentPayload({ pincode: e.target.value.replace(/\D/g, '') })}
                    placeholder="6-digit PIN"
                  />
                  {renderFieldErr('pincode')}
                </FormField>
              </div>

              {pincodeHints.length > 0 && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--uf-border)',
                    background: 'var(--uf-bg)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12.5,
                  }}
                >
                  <MapPin size={14} style={{ color: 'var(--uf-blue)' }} />
                  <span>Matched PIN records:</span>
                  {pincodeHints.slice(0, 3).map((p, idx) => (
                    <button
                      key={`${p.pincode}-${p.areaName || p.cityName}-${idx}`}
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        updateCurrentPayload({
                          pincode: p.pincode,
                          stateCode: p.stateCode || selectedState,
                          districtId: p.districtName || '',
                          districtName: p.districtName || '',
                          cityId: p.cityName || p.districtName || '',
                          cityName: p.cityName || p.districtName || '',
                          addressLine: p.areaName || stepPayloads.address_geography.addressLine || '',
                        })
                      }
                    >
                      {p.pincode} • {p.areaName ? `${p.areaName}, ` : ''}{p.cityName}, {p.stateCode}
                    </button>
                  ))}
                </div>
              )}

              <FormField id="st3Line" label="Locality / Area / Street (Optional)">
                <input
                  id="st3Line"
                  className="form-input"
                  value={stepPayloads.address_geography.addressLine || ''}
                  onChange={(e) => updateCurrentPayload({ addressLine: e.target.value })}
                  placeholder="Area, landmark, or commercial complex"
                />
              </FormField>
            </div>
          )}

          {stepNum === 4 && (
            <div className="grid md-grid-2 gap-4">
              <FormField id="st4Cat" label="Employment / Business Category" required>
                <select
                  id="st4Cat"
                  className="form-select"
                  value={stepPayloads.employment_financial.employmentCategory}
                  onChange={(e) => updateCurrentPayload({ employmentCategory: e.target.value })}
                >
                  <option value="Salaried">Salaried</option>
                  <option value="Self-Employed Professional">Self-Employed Professional</option>
                  <option value="Business Owner">Business Owner / MSME</option>
                </select>
              </FormField>

              <FormField id="st4Band" label="Monthly Income / Revenue Band">
                <select
                  id="st4Band"
                  className="form-select"
                  value={stepPayloads.employment_financial.monthlyIncomeBand}
                  onChange={(e) => updateCurrentPayload({ monthlyIncomeBand: e.target.value })}
                >
                  <option value="20000_50000">₹20,000 – ₹50,000</option>
                  <option value="50000_100000">₹50,000 – ₹1,00,000</option>
                  <option value="100000_PLUS">Above ₹1,00,000</option>
                </select>
              </FormField>

              <FormField id="st4Ent" label="Employer / Business Name">
                <input
                  id="st4Ent"
                  className="form-input"
                  value={stepPayloads.employment_financial.entityName || ''}
                  onChange={(e) => updateCurrentPayload({ entityName: e.target.value })}
                />
              </FormField>

              {app.productSlug === 'msme-loan' && (
                <FormField id="st4Udyam" label="Udyam Registration Number (Optional)">
                  <input
                    id="st4Udyam"
                    className="form-input"
                    value={stepPayloads.employment_financial.udyamNumber || ''}
                    onChange={(e) => updateCurrentPayload({ udyamNumber: e.target.value })}
                    placeholder="UDYAM-XX-00-0000000"
                  />
                </FormField>
              )}
            </div>
          )}

          {stepNum === 5 && (
            <form onSubmit={handleSubmitApplication} style={{ display: 'grid', gap: 16 }}>
              <div
                style={{
                  background: 'var(--uf-bg)',
                  border: '1px solid var(--uf-border)',
                  borderRadius: 10,
                  padding: 16,
                  display: 'grid',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: 15, color: 'var(--uf-navy)' }}>Application Review Summary</h3>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => navigate(`/customer/applications/${app.id}/edit/1`)}
                  >
                    Edit Details
                  </button>
                </div>

                <div className="grid md-grid-2 gap-3" style={{ fontSize: 13.5 }}>
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>Product &amp; Amount</div>
                    <strong className="uf-tabular" style={{ color: 'var(--uf-navy)' }}>
                      {app.productTitle} &bull; {formatInrFromPaise(app.requestedAmountPaise)}
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>Applicant &amp; Occupation</div>
                    <strong style={{ color: 'var(--uf-navy)' }}>
                      {stepPayloads.personal_contact.fullName || app.customerName} &bull;{' '}
                      {stepPayloads.employment_financial.employmentCategory}
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>Location &amp; PIN</div>
                    <strong style={{ color: 'var(--uf-navy)' }}>
                      {[
                        stepPayloads.address_geography.cityName,
                        stepPayloads.address_geography.districtName,
                        stepPayloads.address_geography.stateCode,
                        stepPayloads.address_geography.pincode,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--uf-muted)' }}>Enterprise / Employer</div>
                    <strong style={{ color: 'var(--uf-navy)' }}>
                      {stepPayloads.employment_financial.entityName || 'Not specified'}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="uf-banner-compliance">
                <ShieldCheck size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 6 }} />
                <strong>Role &amp; Zero-Fee Disclosure:</strong> Submitting this application initiates an intake review only and does NOT constitute loan approval. Utkarsh Finance charges zero mandatory intermediary fees to submit or track your application.
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13.5 }}>
                <input
                  type="checkbox"
                  checked={Boolean(stepPayloads.review_consent.consentAccepted)}
                  onChange={(e) => updateCurrentPayload({ consentAccepted: e.target.checked })}
                  required
                />
                <span>
                  I confirm the provided details are accurate and consent to intake review and authorized lending partner assessment.
                </span>
              </label>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--uf-muted)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(stepPayloads.review_consent.marketingOptIn)}
                  onChange={(e) => updateCurrentPayload({ marketingOptIn: e.target.checked })}
                />
                <span>Optional: Receive product updates (revocable anytime from Privacy Settings).</span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => navigate(`/customer/applications/${app.id}/edit/4`)}
                >
                  <ArrowLeft size={14} /> Previous Step
                </button>
                <button
                  type="submit"
                  disabled={submitting || !stepPayloads.review_consent.consentAccepted}
                  className="btn btn-secondary btn-lg"
                >
                  <Send size={15} /> {submitting ? 'Submitting Application...' : 'Submit Application (Zero Fee)'}
                </button>
              </div>
            </form>
          )}

          {stepNum < 5 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginTop: 24,
                paddingTop: 16,
                borderTop: '1px solid var(--uf-border)',
              }}
            >
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {stepNum > 1 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => navigate(`/customer/applications/${app.id}/edit/${stepNum - 1}`)}
                    className="btn btn-outline"
                  >
                    <ArrowLeft size={14} /> Previous Step
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveStep(false)}
                  className="btn btn-outline"
                >
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Draft'}
                </button>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveStep(true)}
                className="btn btn-secondary"
              >
                <CheckCircle2 size={15} /> Save &amp; Continue
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CustomerApplicationTrackPage() {
  const { id } = useParams();
  const { data, isLoading, isError, error, refetch } = useGetCustomerApplicationDetailQuery(id);
  const [respondInfo, { isLoading: responding }] = useRespondToInfoRequestMutation();
  const [withdrawApp, { isLoading: withdrawing }] = useWithdrawApplicationMutation();

  const [responseText, setResponseText] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [confirmWithdrawOpen, setConfirmWithdrawOpen] = useState(false);

  if (isLoading) return <LoadingSkeleton variant="detail" rows={5} />;
  if (isError || !data?.data?.application) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Unable to load application tracking')}
        onRetry={refetch}
      />
    );
  }

  const app = data.data.application;
  const infoRequests = app.requests ?? app.infoRequests ?? [];
  const statusHistory = app.statusHistory ?? app.timeline ?? [];
  const documents = app.documents ?? [];
  const openRequest = infoRequests.find((r) => r.status === 'OPEN');

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="uf-no-print">
        <PageHeader
          title={`${app.productTitle} • ${app.referenceCode}`}
          subtitle="Live milestone tracking, clarification responses, and verification checklist."
          actions={
            <>
              <StatusBadge status={app.status} label={app.displayInfo?.label} />
              <Link to="/customer/support" className="btn btn-outline btn-sm">
                Support Desk
              </Link>
              <Link to="/customer/applications" className="btn btn-outline btn-sm">
                All Applications
              </Link>
            </>
          }
        />
      </div>

      <div className="uf-card uf-no-print" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 14, color: 'var(--uf-navy)' }}>Application Journey Stages</strong>
          <span style={{ fontSize: 12.5, color: 'var(--uf-muted)' }}>
            Current Stage: <strong style={{ color: 'var(--uf-navy)' }}>{app.displayInfo?.label || app.status}</strong>
          </span>
        </div>
        <ApplicationStatusTracker status={app.status} />
      </div>

      <PrintableDocumentSlip
        documentKind="APPLICATION_ACKNOWLEDGEMENT"
        referenceCode={app.referenceCode}
        title={`${app.productTitle} Application Acknowledgement`}
        issuedAtIst={formatIstDateTime(app.submittedAt || app.createdAt)}
        legalEntityName={COMPANY_CONFIG.legalEntityName}
        udyamNumber={COMPANY_CONFIG.udyamNumber}
        applicantName={app.customerName}
        fields={[
          { label: 'Requested Amount', value: formatInrFromPaise(app.requestedAmountPaise) },
          { label: 'Current Stage', value: app.displayInfo?.label || app.status },
          { label: 'Next Action Owner', value: app.displayInfo?.nextActionOwner || 'STAFF' },
          { label: 'Payment Due', value: '₹0 (No intermediary fee)' },
        ]}
        disclaimer="This is an application submission acknowledgement, NOT a loan sanction or approval letter. Final credit decisions are issued solely by authorized lending partners."
      />

      {openRequest && (
        <div className="uf-card uf-no-print" style={{ borderLeft: '4px solid var(--uf-orange)', display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 16, color: 'var(--uf-navy)' }}>
            Action Requested ({openRequest.requestType})
          </h3>
          <p style={{ margin: 0, fontSize: 14 }}>{openRequest.messageToCustomer}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="form-input"
              style={{ flex: '1 1 260px' }}
              placeholder="Provide your response..."
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
            />
            <button
              type="button"
              disabled={responding || responseText.trim().length < 2}
              onClick={async () => {
                await respondInfo({ id: app.id, infoRequestId: openRequest.id, responseText });
                setResponseText('');
              }}
              className="btn btn-secondary btn-sm"
            >
              Submit Response
            </button>
          </div>
        </div>
      )}

      <div
        className="uf-no-print"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 16 }}
      >
        <div className="uf-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16, color: 'var(--uf-navy)' }}>Application Timeline</h3>
          {statusHistory.length === 0 ? (
            <EmptyState title="No status updates yet" />
          ) : (
            <ActivityTimeline
              items={statusHistory.map((h) => ({
                id: h.id,
                title: h.toStatus.replace(/_/g, ' '),
                subtitle: h.customerSafeNote || null,
                timestamp: formatIstDateTime(h.createdAt),
                badgeStatus: h.toStatus,
                accent: h.toStatus.includes('APPROVED') || h.toStatus === 'DOCUMENTS_REQUIRED',
              }))}
            />
          )}
        </div>

        <div className="uf-card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <h3 style={{ margin: 0, fontSize: 16, color: 'var(--uf-navy)' }}>Documents &amp; Next Steps</h3>
          {documents.length === 0 ? (
            <EmptyState
              title="No documents uploaded yet"
              description="Our team will contact you if any supporting verification documents are needed."
            />
          ) : (
            <DocumentChecklist items={documents} />
          )}

          {!['WITHDRAWN', 'CLOSED'].includes(app.status) && (
            <div style={{ marginTop: 8, paddingTop: 14, borderTop: '1px solid var(--uf-border)' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setConfirmWithdrawOpen(true)}
              >
                Withdraw Application
              </button>
            </div>
          )}
        </div>
      </div>

      <ConfirmationDialog
        open={confirmWithdrawOpen}
        title="Withdraw Loan Application"
        message={`Are you sure you want to withdraw ${app.referenceCode}? Withdrawn applications cannot be resumed later.`}
        confirmLabel="Confirm Withdrawal"
        confirmTone="danger"
        loading={withdrawing}
        onCancel={() => setConfirmWithdrawOpen(false)}
        onConfirm={async () => {
          if (withdrawReason.trim().length < 3) return;
          await withdrawApp({ id: app.id, reason: withdrawReason });
          setConfirmWithdrawOpen(false);
        }}
      >
        <FormField id="withdrawReasonField" label="Reason for withdrawal" required hint="Minimum 3 characters">
          <input
            id="withdrawReasonField"
            className="form-input"
            placeholder="e.g. No longer required right now"
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
          />
        </FormField>
      </ConfirmationDialog>
    </div>
  );
}
