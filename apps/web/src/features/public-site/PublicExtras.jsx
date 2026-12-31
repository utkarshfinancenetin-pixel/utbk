import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, ShieldCheck } from 'lucide-react';
import { LOAN_PRODUCTS } from '../../data/loanProducts';
import { COMPANY_CONFIG } from '../../data/companyConfig';

export function LoansCatalogPage() {
  return (
    <div className="loan-details-page">
      <section className="page-header text-center">
        <div className="container">
          <span className="text-secondary font-semibold text-uppercase">
            {COMPANY_CONFIG.taglineHindi} &bull; {COMPANY_CONFIG.udyamNumber}
          </span>
          <h1 className="hero-title text-primary mt-2">Loan Products &amp; Eligibility</h1>
          <p className="hero-desc mx-auto" style={{ maxWidth: 680 }}>
            Transparent credit products facilitated by <strong>{COMPANY_CONFIG.legalEntityName}</strong> with
            upfront Key Fact Statement (KFS) terms and CIBIL assessment (650+).
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container">
          <div className="grid md-grid-3 gap-6">
            {LOAN_PRODUCTS.map((product) => (
              <article key={product.slug} className="card bg-white flex flex-col justify-between" style={{ borderTop: '3px solid var(--primary-color)' }}>
                <div>
                  <span className="rate-badge" style={{ display: 'inline-block', marginBottom: '0.75rem' }}>
                    {product.rateSummary}
                  </span>
                  <h3 className="text-primary mb-2">{product.title}</h3>
                  <p className="text-sm text-secondary-text">{product.homeDesc}</p>
                  <div className="service-meta-box">
                    <div><strong>Amount:</strong> {product.amountSummary}</div>
                    <div><strong>Tenure:</strong> {product.tenureSummary}</div>
                    <div><strong>APR:</strong> {product.aprSummary}</div>
                    <div><strong>Eligibility:</strong> {product.minCibil}</div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-3 border-t gap-2">
                  <Link to={`/loans/${product.slug}`} className="font-semibold text-primary">
                    View Details <ArrowRight size={15} style={{ display: 'inline' }} />
                  </Link>
                  <Link to={`/online-loan-apply?loan=${encodeURIComponent(product.categoryValue)}`} className="btn btn-secondary btn-sm">
                    Apply Now
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <div className="card mt-8 p-6 bg-light flex justify-between items-center flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <ShieldCheck size={28} className="text-secondary" />
              <div>
                <strong className="text-primary">No Advance Fee &bull; No Guaranteed Approval Claim</strong>
                <p className="text-sm mb-0">Read our authorized lender disclosures and RBI Fair Practices guidelines before applying.</p>
              </div>
            </div>
            <div className="flex gap-3 flex-wrap">
              <Link to="/lender-disclosures" className="btn btn-outline btn-sm">Lender Disclosures</Link>
              <Link to="/emi-calculator" className="btn btn-secondary btn-sm">
                <Calculator size={15} /> EMI Calculator
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function LenderDisclosuresPage() {
  return (
    <div className="loan-details-page">
      <section className="page-header text-center">
        <div className="container">
          <span className="text-secondary font-semibold text-uppercase">Regulatory &amp; Partner Transparency</span>
          <h1 className="hero-title text-primary mt-2">Authorized Lender &amp; Role Disclosures</h1>
          <p className="hero-desc mx-auto" style={{ maxWidth: 680 }}>
            Clear disclosure of Utkarsh Finance Service&apos;s operational role, lender partner governance, and zero borrower intermediary fee policy.
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container">
          <div className="card p-6 md:p-10" style={{ borderTop: '3px solid var(--primary-color)' }}>
            <h2 className="text-primary mb-4">Role &amp; Facilitation Disclosure</h2>
            <p>
              <strong>{COMPANY_CONFIG.legalEntityName}</strong> (brand: <strong>{COMPANY_CONFIG.brandName}</strong>, MSME Udyam Reg: <strong>{COMPANY_CONFIG.udyamNumber}</strong>)
              operates an enquiry intake, application readiness, and customer support platform. Submitting a loan enquiry or application form does not constitute a credit sanction or guaranteed approval.
            </p>
            <ul className="policy-ul mt-4">
              <li>
                <strong>Independent Credit Underwriting:</strong> Credit decisions, Key Fact Statements (KFS), interest rates, and disbursements are issued solely by authorized regulated lending institutions after independent KYC, income, and credit bureau evaluation.
              </li>
              <li>
                <strong>Zero Borrower Intermediary Fee Policy:</strong> Borrowers are never required to pay any processing, unlock, verification, or registration charge to Utkarsh Finance to submit, track, or receive customer support for an application.
              </li>
              <li>
                <strong>Lender Partner Registry Status:</strong> Authorized partner lender schedules and direct digital lending handoff integrations remain feature-gated until formal partner agreements and legal sign-off are activated.
              </li>
              <li>
                <strong>Grievance Officer:</strong> {COMPANY_CONFIG.grievanceOfficer.name} ({COMPANY_CONFIG.grievanceOfficer.email} &bull; {COMPANY_CONFIG.grievanceOfficer.phoneDisplay}).
              </li>
            </ul>
            <div className="mt-6 flex gap-3 flex-wrap">
              <Link to="/rbi-guidelines" className="btn btn-outline btn-sm">RBI Guidelines &amp; FPC</Link>
              <Link to="/grievance" className="btn btn-secondary btn-sm">Grievance &amp; Support Desk</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
