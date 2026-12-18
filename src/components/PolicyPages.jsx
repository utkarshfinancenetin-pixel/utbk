import React from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  FileText,
  Scale,
  Cookie,
  AlertTriangle,
  PhoneCall,
  Mail,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { COMPANY_CONFIG } from "../data/companyConfig";

const POLICY_META = {
  "term-of-use": {
    badge: "Terms & RBI Guidelines",
    title: "Terms & Conditions",
    subtitle:
      "Governing terms of use, RBI Fair Practices Code disclosures, APR/fee schedules, and CIBIL eligibility rules for Utkarsh Finance.",
  },
  "terms-and-conditions": {
    badge: "Terms & RBI Guidelines",
    title: "Terms & Conditions",
    subtitle:
      "Governing terms of use, RBI Fair Practices Code disclosures, APR/fee schedules, and CIBIL eligibility rules for Utkarsh Finance.",
  },
  "privacy-policy": {
    badge: "DPDP Act & RBI Data Privacy",
    title: "Privacy Policy",
    subtitle:
      "How Utkarsh Finance Service collects, processes, protects, and limits the use of your personal, KYC, and financial data.",
  },
  "cookie-policy": {
    badge: "Website Preferences & Tracking",
    title: "Cookie Policy",
    subtitle:
      "Details on essential and analytical cookies used on the Utkarsh Finance portal and how you can manage them.",
  },
  "rbi-guidelines": {
    badge: "Regulatory & Fair Practices",
    title: "RBI Guidelines & Fair Practices Code",
    subtitle:
      "Our commitment to Reserve Bank of India (RBI) Digital Lending Directions, Key Fact Statement (KFS) transparency, and customer grievance redressal.",
  },
};

const PolicyPages = ({ policySlug }) => {
  const meta = POLICY_META[policySlug] || POLICY_META["term-of-use"];
  const isTerms =
    policySlug === "term-of-use" || policySlug === "terms-and-conditions";
  const isPrivacy = policySlug === "privacy-policy";
  const isCookie = policySlug === "cookie-policy";
  const isRbi = policySlug === "rbi-guidelines";

  return (
    <div className="loan-details-page">
      <section className="page-header text-center">
        <div className="container">
          <span className="text-secondary font-semibold text-uppercase">
            {meta.badge}
          </span>
          <h1 className="hero-title text-primary mt-2">{meta.title}</h1>
          <p className="hero-desc mx-auto" style={{ maxWidth: "700px" }}>
            {meta.subtitle}
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container">
          {/* Quick Policy Navigation Tabs */}
          <div className="policy-tabs-bar mb-8">
            <Link
              to="/term-of-use"
              className={`policy-tab-link ${isTerms ? "active" : ""}`}
            >
              <Scale size={16} /> Terms &amp; Conditions
            </Link>
            <Link
              to="/rbi-guidelines"
              className={`policy-tab-link ${isRbi ? "active" : ""}`}
            >
              <ShieldCheck size={16} /> RBI Guidelines &amp; FPC
            </Link>
            <Link
              to="/privacy-policy"
              className={`policy-tab-link ${isPrivacy ? "active" : ""}`}
            >
              <FileText size={16} /> Privacy Policy
            </Link>
            <Link
              to="/cookie-policy"
              className={`policy-tab-link ${isCookie ? "active" : ""}`}
            >
              <Cookie size={16} /> Cookie Policy
            </Link>
          </div>

          <div
            className="card p-6 md:p-10 policy-doc-card"
            style={{ lineHeight: "1.8", borderTop: "4px solid #0A3871" }}
          >
            {/* Enterprise Identity Strip */}
            <div className="policy-entity-strip mb-6">
              <div>
                <strong>Registered Enterprise:</strong>{" "}
                {COMPANY_CONFIG.legalEntityName} (Brand:{" "}
                {COMPANY_CONFIG.brandName})
              </div>
              <div>
                <strong>MSME / Udyam Reg. No.:</strong>{" "}
                {COMPANY_CONFIG.udyamNumber} (Micro Enterprise, NIC 64300)
              </div>
              <div>
                <strong>Effective / Updated:</strong> December 2026 &bull;{" "}
                <strong>Inquiry Desk:</strong> {COMPANY_CONFIG.phoneDisplay} |{" "}
                {COMPANY_CONFIG.email}
              </div>
            </div>

            {isTerms && (
              <div className="policy-sections">
                <h2 className="text-primary mb-4">
                  Terms &amp; Conditions of Use &amp; RBI Fair Lending Terms
                </h2>
                <p>
                  These Terms &amp; Conditions govern your access to and use of{" "}
                  <strong>{COMPANY_CONFIG.websiteDomain}</strong>, operated by{" "}
                  <strong>{COMPANY_CONFIG.legalEntityName}</strong>{" "}
                  (registered under the Ministry of Micro, Small and Medium
                  Enterprises, Government of India, Udyam Registration No.{" "}
                  <strong>{COMPANY_CONFIG.udyamNumber}</strong>). By using this
                  website or submitting a loan inquiry/application, you agree to
                  the terms below.
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  1. Nature of Services &amp; Transparent Role Disclosure
                </h4>
                <p>
                  {COMPANY_CONFIG.legalEntityName} (
                  {COMPANY_CONFIG.brandName}) provides digital loan inquiry
                  assistance, financial documentation facilitation, and credit
                  product guidance for Personal, Home, Business, Vehicle,
                  Education, Property, and Udyam MSME Loans. We operate in
                  alignment with{" "}
                  <strong>
                    Reserve Bank of India (RBI) Digital Lending Guidelines and
                    Fair Practices Code
                  </strong>
                  . Submitting an online form is strictly a loan inquiry/request
                  and does <strong>not</strong> constitute a guaranteed or
                  automatic loan sanction.
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  2. Eligibility &amp; Strict CIBIL / Credit Bureau Policy
                </h4>
                <div className="policy-warning-box mb-4">
                  <AlertTriangle size={20} className="flex-shrink-0" />
                  <div>
                    <strong>No Loans on Low or Defaulted CIBIL Score:</strong>{" "}
                    {COMPANY_CONFIG.creditPolicy.detailedPolicy}
                  </div>
                </div>
                <ul className="policy-ul">
                  <li>
                    <strong>Age &amp; Residency:</strong> Applicant must be an
                    Indian citizen aged between 21 and 65 years at loan
                    maturity.
                  </li>
                  <li>
                    <strong>Credit Bureau Check:</strong> Minimum CIBIL /
                    credit bureau score of <strong>650+</strong> (675+ for
                    Personal &amp; Home Loans) with a clean repayment track
                    record is required.
                  </li>
                  <li>
                    <strong>Income &amp; KYC Verification:</strong> Valid PAN,
                    Aadhaar, verifiable bank statements, salary slips/ITR, and
                    Udyam Registration (for MSME loans) are mandatory.
                  </li>
                </ul>

                <h4 className="text-primary mt-6 mb-2">
                  3. Repayment Tenure, Interest Rates, APR &amp; Fees (RBI KFS
                  Norms)
                </h4>
                <ul className="policy-ul">
                  <li>
                    <strong>Repayment Tenure:</strong> Minimum{" "}
                    <strong>12 months</strong> to maximum{" "}
                    <strong>360 months</strong> (depending on the approved loan
                    category; we do not offer short-term loans under 60 days).
                  </li>
                  <li>
                    <strong>Interest Rate Range:</strong>{" "}
                    <strong>8.50% to 24.00% p.a.</strong> on a reducing-balance
                    basis, determined by credit score, income profile, loan
                    product, and collateral.
                  </li>
                  <li>
                    <strong>Annual Percentage Rate (APR):</strong> Indicative
                    APR ranges from <strong>8.83% to 26.50% p.a.</strong>,
                    inclusive of interest and applicable processing fees.
                  </li>
                  <li>
                    <strong>Processing Fees &amp; Statutory Taxes:</strong>{" "}
                    <strong>0.50% to 2.50%</strong> of the sanctioned amount +
                    18% GST. Fees are disclosed upfront in the Key Fact
                    Statement (KFS) and deducted/settled only upon formal loan
                    sanction—never collected upfront in cash or personal UPI.
                  </li>
                  <li>
                    <strong>Penal Charges:</strong> In accordance with RBI
                    guidelines on Fair Lending Practice (Penal Charges in Loan
                    Accounts), any late payment charge is transparent,
                    non-compounded (no capitalization into principal), and
                    explicitly listed in the KFS.
                  </li>
                </ul>

                <h4 className="text-primary mt-6 mb-2">
                  4. Representative Loan Cost Illustration
                </h4>
                <p>
                  For a representative MSME/Business loan of{" "}
                  <strong>{COMPANY_CONFIG.generalExample.principal}</strong> for{" "}
                  <strong>{COMPANY_CONFIG.generalExample.tenure}</strong> at{" "}
                  <strong>{COMPANY_CONFIG.generalExample.interestRate}</strong>,
                  with a 2% processing fee + 18% GST (
                  <strong>{COMPANY_CONFIG.generalExample.processingFee}</strong>
                  ), the monthly EMI is{" "}
                  <strong>{COMPANY_CONFIG.generalExample.monthlyEmi}</strong>,
                  total interest is{" "}
                  <strong>{COMPANY_CONFIG.generalExample.totalInterest}</strong>
                  , total repayment is{" "}
                  <strong>
                    {COMPANY_CONFIG.generalExample.totalRepayment}
                  </strong>
                  , total cost including fees is{" "}
                  <strong>
                    {COMPANY_CONFIG.generalExample.totalCostInclFees}
                  </strong>
                  , and indicative APR is{" "}
                  <strong>{COMPANY_CONFIG.generalExample.indicativeApr}</strong>
                  .
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  5. RBI Digital Lending Safeguards &amp; Cooling-Off Period
                </h4>
                <ul className="policy-ul">
                  <li>
                    <strong>Key Fact Statement (KFS):</strong> A standardized
                    KFS summarizing all charges, APR, EMI, and grievance
                    contacts is provided prior to loan agreement execution.
                  </li>
                  <li>
                    <strong>Cooling-Off / Look-Up Period:</strong> Borrowers may
                    exit a digital loan during the documented look-up period as
                    stipulated in the KFS by paying principal and proportionate
                    APR without any exit penalty.
                  </li>
                  <li>
                    <strong>Direct Banking Channel &amp; Anti-Fraud Rule:</strong>{" "}
                    All disbursements and repayments occur exclusively through
                    verified bank accounts. Do not pay advance processing fees,
                    insurance deposits, or share OTP/UPI PIN with anyone.
                  </li>
                </ul>

                <h4 className="text-primary mt-6 mb-2">
                  6. Grievance Redressal &amp; RBI Escalation
                </h4>
                <p>
                  For any inquiry, complaint, or dispute, contact our{" "}
                  <strong>
                    {COMPANY_CONFIG.grievanceOfficer.designation}
                  </strong>{" "}
                  (<strong>{COMPANY_CONFIG.grievanceOfficer.name}</strong>) at{" "}
                  <a href={COMPANY_CONFIG.emailMailto}>
                    {COMPANY_CONFIG.email}
                  </a>{" "}
                  or{" "}
                  <a href={COMPANY_CONFIG.phoneTel}>
                    {COMPANY_CONFIG.phoneDisplay}
                  </a>{" "}
                  ({COMPANY_CONFIG.workingHours}). Complaints are acknowledged{" "}
                  {COMPANY_CONFIG.grievanceOfficer.acknowledgementTat} and
                  resolved {COMPANY_CONFIG.grievanceOfficer.resolutionTat}. If
                  unresolved after 30 days, borrowers may escalate via the RBI
                  Integrated Ombudsman portal at{" "}
                  <a
                    href={COMPANY_CONFIG.grievanceOfficer.rbiCmsPortal}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    cms.rbi.org.in
                  </a>
                  .
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  7. Governing Law &amp; Jurisdiction
                </h4>
                <p>
                  These terms are governed by the laws of India, including the
                  Indian Contract Act, 1872, Information Technology Act, 2000,
                  and applicable RBI regulatory circulars. All disputes shall be
                  subject to the competent courts in India having territorial
                  jurisdiction over our registered office in Mainpuri, Uttar
                  Pradesh.
                </p>
              </div>
            )}

            {isRbi && (
              <div className="policy-sections">
                <h2 className="text-primary mb-4">
                  RBI Guidelines, Fair Practices Code &amp; Grievance Redressal
                </h2>
                <p>
                  <strong>{COMPANY_CONFIG.legalEntityName}</strong> (MSME Udyam
                  Reg: <strong>{COMPANY_CONFIG.udyamNumber}</strong>) conducts
                  loan facilitation and customer advisory strictly in alignment
                  with the Reserve Bank of India (RBI) Guidelines on Digital
                  Lending, Master Direction – Reserve Bank of India (Fair
                  Practices Code), and MSME Priority Sector Lending norms.
                </p>

                <div className="grid md-grid-2 gap-6 my-6">
                  <div className="rbi-box">
                    <h4 className="text-primary mb-2">
                      <CheckCircle2
                        size={18}
                        className="text-secondary"
                        style={{ display: "inline", marginRight: "6px" }}
                      />
                      1. Key Fact Statement (KFS) Mandate
                    </h4>
                    <p className="text-sm mb-0">
                      Every eligible applicant receives a standardized Key Fact
                      Statement clearly mentioning the sanctioned loan amount,
                      annualized interest rate, APR, exact processing fees +
                      GST, tenure (minimum 12 months), EMI schedule, and
                      penal/foreclosure terms before signing.
                    </p>
                  </div>

                  <div className="rbi-box">
                    <h4 className="text-primary mb-2">
                      <CheckCircle2
                        size={18}
                        className="text-secondary"
                        style={{ display: "inline", marginRight: "6px" }}
                      />
                      2. Credit Bureau &amp; CIBIL Norms
                    </h4>
                    <p className="text-sm mb-0">
                      In compliance with RBI Credit Information Company (CIC)
                      directions, credit eligibility requires explicit borrower
                      consent and a healthy CIBIL / bureau score (650+).{" "}
                      <strong>
                        We do NOT promote or approve loans for low or defaulted
                        CIBIL scores.
                      </strong>
                    </p>
                  </div>

                  <div className="rbi-box">
                    <h4 className="text-primary mb-2">
                      <CheckCircle2
                        size={18}
                        className="text-secondary"
                        style={{ display: "inline", marginRight: "6px" }}
                      />
                      3. Cooling-Off &amp; No-Hidden-Fee Rule
                    </h4>
                    <p className="text-sm mb-0">
                      Borrowers receive a documented cooling-off/look-up window
                      per RBI Digital Lending Directions. All fees are disclosed
                      upfront; penal charges (if any) are never capitalized into
                      interest-bearing principal.
                    </p>
                  </div>

                  <div className="rbi-box">
                    <h4 className="text-primary mb-2">
                      <CheckCircle2
                        size={18}
                        className="text-secondary"
                        style={{ display: "inline", marginRight: "6px" }}
                      />
                      4. Anti-Fraud &amp; Zero Advance Payment
                    </h4>
                    <p className="text-sm mb-0">
                      Per RBI consumer protection advisories, never pay advance
                      cash, registration charges, or processing fees to any
                      personal account/UPI ID. All official communications come
                      only via <strong>{COMPANY_CONFIG.email}</strong> and{" "}
                      <strong>{COMPANY_CONFIG.phoneDisplay}</strong>.
                    </p>
                  </div>
                </div>

                <h4 className="text-primary mt-6 mb-2">
                  3-Level Grievance Redressal Matrix (RBI Compliant)
                </h4>
                <ul className="policy-ul">
                  <li>
                    <strong>Level 1 — Customer Support &amp; Inquiry Desk:</strong>{" "}
                    Call{" "}
                    <a href={COMPANY_CONFIG.phoneTel}>
                      {COMPANY_CONFIG.phoneDisplay}
                    </a>{" "}
                    or email{" "}
                    <a href={COMPANY_CONFIG.emailMailto}>
                      {COMPANY_CONFIG.email}
                    </a>{" "}
                    ({COMPANY_CONFIG.workingHours}). Acknowledgement{" "}
                    {COMPANY_CONFIG.grievanceOfficer.acknowledgementTat}.
                  </li>
                  <li>
                    <strong>
                      Level 2 — Nodal Grievance Redressal Officer:
                    </strong>{" "}
                    <strong>{COMPANY_CONFIG.grievanceOfficer.name}</strong> (
                    {COMPANY_CONFIG.grievanceOfficer.designation}) &bull;{" "}
                    {COMPANY_CONFIG.registeredOffice.full} &bull; Resolution{" "}
                    {COMPANY_CONFIG.grievanceOfficer.resolutionTat}.
                  </li>
                  <li>
                    <strong>
                      Level 3 — RBI Integrated Ombudsman / Sachet Portal:
                    </strong>{" "}
                    If a complaint remains unresolved beyond 30 days, customers
                    may file a complaint on the official RBI Complaint
                    Management System at{" "}
                    <a
                      href={COMPANY_CONFIG.grievanceOfficer.rbiCmsPortal}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      https://cms.rbi.org.in{" "}
                      <ExternalLink
                        size={13}
                        style={{ display: "inline" }}
                      />
                    </a>{" "}
                    or report unauthorized lending activity on{" "}
                    <a
                      href={COMPANY_CONFIG.grievanceOfficer.rbiSachetPortal}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      https://sachet.rbi.org.in
                    </a>
                    .
                  </li>
                </ul>
              </div>
            )}

            {isPrivacy && (
              <div className="policy-sections">
                <h2 className="text-primary mb-4">
                  Privacy Policy (DPDP Act 2023, IT Act 2000 &amp; RBI Data
                  Norms)
                </h2>
                <p>
                  <strong>{COMPANY_CONFIG.legalEntityName}</strong> (operating{" "}
                  <strong>{COMPANY_CONFIG.brandName}</strong>, Udyam Reg:{" "}
                  <strong>{COMPANY_CONFIG.udyamNumber}</strong>) respects your
                  privacy and safeguards your personal and financial records in
                  strict compliance with the Information Technology Act, 2000,
                  the Digital Personal Data Protection (DPDP) Act, 2023, and RBI
                  Digital Lending data-protection directives.
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  1. Information We Collect (Explicit Consent &amp; Purpose
                  Limitation)
                </h4>
                <ul className="policy-ul">
                  <li>
                    <strong>Identity &amp; Contact Information:</strong> Full
                    name, mobile number, email address, and city/district
                    voluntarily entered in our loan enquiry or contact forms.
                  </li>
                  <li>
                    <strong>KYC &amp; Financial Information (Post-Enquiry):</strong>{" "}
                    PAN, Aadhaar (via authorized/masked verification only),
                    bank statements, salary slips, ITR, and Udyam Registration
                    details strictly required for creditworthiness evaluation.
                  </li>
                  <li>
                    <strong>No Unnecessary Device Permissions:</strong> In
                    accordance with RBI Digital Lending Directions, our web
                    portal never accesses your phone contacts, call logs,
                    photo gallery, or personal files.
                  </li>
                </ul>

                <h4 className="text-primary mt-6 mb-2">
                  2. How Your Data Is Used &amp; Credit Bureau Authorization
                </h4>
                <p>
                  We use your information exclusively to evaluate loan
                  eligibility, verify KYC, conduct authorized credit bureau
                  assessments (CIBIL, Experian, Equifax, CRIF High Mark) with
                  your consent, provide application status updates, and meet
                  regulatory/audit mandates.{" "}
                  <strong>
                    We NEVER sell, rent, or trade your personal information to
                    third-party marketing brokers or spam callers.
                  </strong>
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  3. Data Storage, Security &amp; Retention
                </h4>
                <p>
                  All digital submissions are transmitted over 256-bit SSL/TLS
                  encrypted channels and stored strictly within secure servers
                  located in India as mandated by RBI data localization norms.
                  Data is retained only for the duration necessary to process
                  your request or fulfill statutory KYC/AML retention laws.
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  4. Your Rights Under DPDP Act 2023
                </h4>
                <p>
                  You have the right to access, correct, update, or request
                  erasure/consent withdrawal for your personal data (subject to
                  statutory lending/regulatory retention requirements) by
                  writing to our Data Protection &amp; Grievance Officer{" "}
                  <strong>{COMPANY_CONFIG.grievanceOfficer.name}</strong> at{" "}
                  <a href={COMPANY_CONFIG.emailMailto}>
                    {COMPANY_CONFIG.email}
                  </a>{" "}
                  or calling{" "}
                  <a href={COMPANY_CONFIG.phoneTel}>
                    {COMPANY_CONFIG.phoneDisplay}
                  </a>
                  .
                </p>
              </div>
            )}

            {isCookie && (
              <div className="policy-sections">
                <h2 className="text-primary mb-4">Cookie Policy</h2>
                <p>
                  This Cookie Policy explains how{" "}
                  <strong>{COMPANY_CONFIG.legalEntityName}</strong> (
                  {COMPANY_CONFIG.brandName}) uses cookies and similar browser
                  technologies when you visit{" "}
                  <strong>{COMPANY_CONFIG.websiteDomain}</strong>.
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  1. What Are Cookies?
                </h4>
                <p>
                  Cookies are small text files stored on your browser or device
                  when you visit a website. They help websites function
                  reliably, remember basic session preferences, and ensure
                  secure navigation across pages.
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  2. Types of Cookies We Use
                </h4>
                <ul className="policy-ul">
                  <li>
                    <strong>Strictly Necessary Cookies:</strong> Essential for
                    page routing, form validation security, and protecting
                    submissions against automated abuse.
                  </li>
                  <li>
                    <strong>Functional &amp; Preference Cookies:</strong> Help
                    retain interface selections such as EMI calculator inputs or
                    selected loan category during your browsing session.
                  </li>
                  <li>
                    <strong>Performance &amp; Diagnostics:</strong> Aggregate,
                    non-personally-identifiable metrics that help us keep page
                    load speed and accessibility reliable across mobile and
                    desktop devices.
                  </li>
                </ul>

                <h4 className="text-primary mt-6 mb-2">
                  3. Managing or Disabling Cookies
                </h4>
                <p>
                  You can inspect, block, or delete cookies at any time through
                  your browser settings (Chrome, Safari, Edge, Firefox). Please
                  note that disabling strictly necessary cookies may affect
                  certain interactive form features on the website.
                </p>

                <h4 className="text-primary mt-6 mb-2">
                  4. Questions About Cookies
                </h4>
                <p>
                  If you have questions regarding this Cookie Policy, please
                  contact us at{" "}
                  <a href={COMPANY_CONFIG.emailMailto}>
                    {COMPANY_CONFIG.email}
                  </a>{" "}
                  or call{" "}
                  <a href={COMPANY_CONFIG.phoneTel}>
                    {COMPANY_CONFIG.phoneDisplay}
                  </a>
                  .
                </p>
              </div>
            )}

            {/* Consistent Bottom Contact Box */}
            <div className="policy-contact-footer mt-8">
              <div>
                <strong className="text-primary">
                  Official Inquiry &amp; Grievance Support
                </strong>
                <p className="text-sm mb-0">
                  {COMPANY_CONFIG.legalEntityName} &bull; Udyam MSME:{" "}
                  {COMPANY_CONFIG.udyamNumber} &bull; Officer:{" "}
                  {COMPANY_CONFIG.grievanceOfficer.name}
                </p>
              </div>
              <div className="flex gap-3 flex-wrap">
                <a
                  href={COMPANY_CONFIG.phoneTel}
                  className="btn btn-outline btn-sm"
                >
                  <PhoneCall size={14} /> {COMPANY_CONFIG.phoneDisplay}
                </a>
                <a
                  href={COMPANY_CONFIG.emailMailto}
                  className="btn btn-secondary btn-sm"
                >
                  <Mail size={14} /> {COMPANY_CONFIG.email}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default PolicyPages;
