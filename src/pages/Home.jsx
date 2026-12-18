import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  Building2,
  Home as HomeIcon,
  User,
  Briefcase,
  GraduationCap,
  Building,
  Car,
  CheckCircle2,
  TrendingUp,
  Award,
  Calculator,
  Percent,
  FileText,
  PhoneCall,
  Mail,
  AlertTriangle,
} from "lucide-react";
import heroImg from "../assets/hero-loan.png";
import aboutImg from "../assets/about-trust.png";
import { COMPANY_CONFIG } from "../data/companyConfig";
import { LOAN_PRODUCTS } from "../data/loanProducts";
import "./Home.css";

const PRODUCT_ICONS = {
  "msme-loan": <Briefcase size={28} />,
  "personal-loan": <User size={28} />,
  "home-loan": <HomeIcon size={28} />,
  "business-loan": <TrendingUp size={28} />,
  "loan-against-property": <Building size={28} />,
  "car-loan": <Car size={28} />,
  "education-loan": <GraduationCap size={28} />,
};

const Home = () => {
  // Mini Loan EMI quick estimator state
  const [calcAmount, setCalcAmount] = useState(500000);
  const [calcTenure, setCalcTenure] = useState(36); // months

  const calculateQuickEmi = (rate = 10.5) => {
    const monthlyRate = rate / 12 / 100;
    const emi =
      (calcAmount * monthlyRate * Math.pow(1 + monthlyRate, calcTenure)) /
      (Math.pow(1 + monthlyRate, calcTenure) - 1);
    return Math.round(emi);
  };

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container">
          <div className="grid md-grid-2 gap-8 items-center">
            <div className="hero-content">
              <h1 className="hero-title text-primary">
                Aapki Umeed Ka Finance, <br />
                <span className="text-secondary">Aapki Unnati Ka Saath</span>
              </h1>
              <p className="hero-desc">
                Welcome to <strong>{COMPANY_CONFIG.brandName}</strong> (operated
                by <strong>{COMPANY_CONFIG.legalEntityName}</strong>).
                Transparent Personal, Home, Business, and Udyam MSME loan
                facilitation with upfront Key Fact Statement (KFS) disclosures,
                12–360 month tenures, and structured CIBIL-based assessment.
              </p>
              <div className="hero-actions">
                <Link
                  to="/online-loan-apply"
                  className="btn btn-secondary btn-lg"
                >
                  Apply for Loan <ArrowRight size={20} />
                </Link>
                <Link to="/emi-calculator" className="btn btn-outline btn-lg">
                  Calculate EMI <Calculator size={18} />
                </Link>
              </div>

              <div className="hero-quick-features">
                <span className="qf-item">
                  <CheckCircle2 size={16} className="text-secondary" /> Upfront
                  KFS &amp; APR Clarity
                </span>
                <span className="qf-item">
                  <CheckCircle2 size={16} className="text-secondary" /> 12–360
                  Months Tenure
                </span>
                <span className="qf-item">
                  <CheckCircle2 size={16} className="text-secondary" /> No
                  Advance Fees
                </span>
              </div>
            </div>

            <div className="hero-image-wrapper text-center">
              <div className="floating-badge-top-left badge-float">
                <Building2 size={16} className="text-secondary" /> Udyam MSME
                Registered
              </div>
              <div className="floating-badge-top-right badge-float">
                <Award size={16} className="text-secondary" /> 650+ CIBIL
                Assessed
              </div>
              <div className="floating-badge-bottom-left badge-float">
                <ShieldCheck size={16} className="text-primary" /> RBI
                Guidelines Compliant
              </div>

              <img
                src={heroImg}
                alt="Utkarsh Finance Customers"
                className="hero-image"
              />
            </div>
          </div>

          {/* Verifiable Key Highlights */}
          <div className="hero-stats mt-8">
            <div className="stat-item card bg-white">
              <Building2 className="stat-icon text-primary" size={30} />
              <div className="stat-text">
                <strong>{COMPANY_CONFIG.udyamNumber}</strong>
                <span>Govt. of India MSME Registered</span>
              </div>
            </div>
            <div className="stat-item card bg-white">
              <Percent className="stat-icon text-secondary" size={30} />
              <div className="stat-text">
                <strong>8.50% – 24.00%</strong>
                <span>Indicative Interest (p.a.)</span>
              </div>
            </div>
            <div className="stat-item card bg-white">
              <FileText className="stat-icon text-success" size={30} />
              <div className="stat-text">
                <strong>12 – 360 Months</strong>
                <span>Repayment Tenure Range</span>
              </div>
            </div>
            <div className="stat-item card bg-white">
              <ShieldCheck className="stat-icon text-warning" size={30} />
              <div className="stat-text">
                <strong>650+ CIBIL</strong>
                <span>Mandatory Credit Eligibility</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick EMI Estimator Banner */}
      <section className="calculator-strip section-padding-sm bg-light">
        <div className="container">
          <div className="calc-banner card">
            <div className="calc-banner-header">
              <div className="calc-banner-title">
                <Calculator size={28} className="text-secondary" />
                <div>
                  <h3 className="mb-0 text-primary">Quick Loan EMI Estimator</h3>
                  <p className="text-sm text-secondary mb-0">
                    Estimate your monthly installment at an indicative 10.50% to
                    14.50% p.a. (reducing balance)
                  </p>
                </div>
              </div>
              <Link to="/emi-calculator" className="btn btn-outline btn-sm">
                Full Calculator &amp; APR
              </Link>
            </div>

            <div className="calc-banner-body grid md-grid-3 gap-6 items-center mt-6">
              <div>
                <label className="form-label text-sm">
                  Loan Amount:{" "}
                  <strong>₹{calcAmount.toLocaleString("en-IN")}</strong>
                </label>
                <input
                  type="range"
                  min="50000"
                  max="2000000"
                  step="25000"
                  value={calcAmount}
                  onChange={(e) => setCalcAmount(Number(e.target.value))}
                  className="w-full accent-orange"
                />
                <div className="flex justify-between text-xs text-muted">
                  <span>₹50K</span>
                  <span>₹20 Lakh</span>
                </div>
              </div>

              <div>
                <label className="form-label text-sm">
                  Tenure:{" "}
                  <strong>
                    {calcTenure} Months ({calcTenure / 12} Years)
                  </strong>
                </label>
                <input
                  type="range"
                  min="12"
                  max="84"
                  step="6"
                  value={calcTenure}
                  onChange={(e) => setCalcTenure(Number(e.target.value))}
                  className="w-full accent-orange"
                />
                <div className="flex justify-between text-xs text-muted">
                  <span>1 Yr</span>
                  <span>7 Yrs</span>
                </div>
              </div>

              <div className="calc-result-box text-center">
                <span className="text-xs text-uppercase font-semibold text-secondary">
                  Estimated Monthly EMI
                </span>
                <h2 className="text-primary calc-emi-amount mb-1">
                  ₹{calculateQuickEmi(10.5).toLocaleString("en-IN")} - ₹
                  {calculateQuickEmi(14.5).toLocaleString("en-IN")}
                  <span className="emi-unit">/mo</span>
                </h2>
                <span
                  className="text-xs text-muted"
                  style={{ display: "block", marginBottom: "0.5rem" }}
                >
                  Indicative only; subject to KYC &amp; CIBIL assessment
                </span>
                <Link
                  to="/online-loan-apply"
                  className="btn btn-secondary btn-sm w-full"
                >
                  Check Eligibility &amp; Apply
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Utkarsh Section */}
      <section className="about-section section-padding">
        <div className="container">
          <div className="grid md-grid-2 gap-8 items-center">
            <div className="about-content">
              <h6 className="text-secondary font-semibold mb-2 text-uppercase">
                MSME Registered &amp; Transparent Lending Support
              </h6>
              <h2 className="section-title text-primary">
                About {COMPANY_CONFIG.brandName}
              </h2>
              <p>
                <strong>{COMPANY_CONFIG.brandName}</strong> is operated by{" "}
                <strong>{COMPANY_CONFIG.legalEntityName}</strong>, a Government
                of India Udyam MSME-registered enterprise (
                <strong>{COMPANY_CONFIG.udyamNumber}</strong>, NIC Code 64300),
                registered in Mainpuri, Uttar Pradesh with operational support
                in Maninagar, Ahmedabad, Gujarat.
              </p>
              <p>
                Guided by our philosophy of{" "}
                <em>&ldquo;{COMPANY_CONFIG.taglineEnglish}&rdquo;</em>, we
                assist eligible individuals and Udyam-registered businesses with
                Personal, Home, Business, and MSME loans strictly aligned with
                Reserve Bank of India (RBI) Digital Lending Guidelines and Fair
                Practices Code.
              </p>
              <div className="about-highlights-grid mt-4 mb-6">
                <div className="highlight-pill">
                  <CheckCircle2 size={18} className="text-secondary" />{" "}
                  <span>Udyam Reg: {COMPANY_CONFIG.udyamNumber}</span>
                </div>
                <div className="highlight-pill">
                  <CheckCircle2 size={18} className="text-secondary" />{" "}
                  <span>RBI Guidelines Aligned</span>
                </div>
                <div className="highlight-pill">
                  <CheckCircle2 size={18} className="text-secondary" />{" "}
                  <span>Clear KFS &amp; APR Terms</span>
                </div>
                <div className="highlight-pill">
                  <CheckCircle2 size={18} className="text-secondary" />{" "}
                  <span>CIBIL 650+ Credit Policy</span>
                </div>
              </div>
              <div className="flex gap-3 flex-wrap">
                <Link to="/about-us" className="btn btn-primary">
                  About Our Company <ArrowRight size={18} />
                </Link>
                <Link to="/rbi-guidelines" className="btn btn-outline">
                  RBI Guidelines &amp; FPC
                </Link>
              </div>
            </div>

            <div className="about-image-wrapper">
              <div className="card about-image-card p-2 bg-white rounded-lg relative">
                <img
                  src={aboutImg}
                  alt="Utkarsh Finance Advisory Desk"
                  className="w-full h-auto rounded object-cover"
                />
                <div className="floating-badge card">
                  <h3 className="text-primary">MSME</h3>
                  <p>{COMPANY_CONFIG.udyamNumber}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="services-section section-padding bg-light">
        <div className="container">
          <div className="text-center mb-12">
            <h6 className="text-secondary font-semibold mb-2 text-uppercase">
              Transparent Loan Categories
            </h6>
            <h2 className="section-title text-primary">
              Utkarsh Loan Services
            </h2>
            <p className="max-w-2xl mx-auto text-secondary-text">
              Clear interest rate bands, minimum 12-month repayment tenures,
              disclosed processing fees, and merit-based CIBIL underwriting for
              every category.
            </p>
          </div>

          <div className="services-grid grid md-grid-3 gap-6">
            {LOAN_PRODUCTS.map((service) => (
              <div key={service.slug} className="service-card card bg-white">
                <div className="service-card-top flex justify-between items-center mb-4">
                  <div className="service-icon-wrapper">
                    {PRODUCT_ICONS[service.slug]}
                  </div>
                  <span className="rate-badge">{service.rateSummary}</span>
                </div>
                <h3 className="text-primary mb-2">{service.title}</h3>
                <p className="service-desc">{service.homeDesc}</p>
               
                <div className="service-card-footer pt-4 flex justify-between items-center border-t">
                  <Link
                    to={`/${service.slug}`}
                    className="service-link text-primary font-semibold"
                  >
                    View Terms &amp; APR <ArrowRight size={16} />
                  </Link>
                  <Link
                    to={`/online-loan-apply?loan=${encodeURIComponent(service.categoryValue)}`}
                    className="btn btn-outline-orange btn-sm"
                  >
                    Apply Now
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Transparent Pricing, CIBIL Eligibility & Representative Example (Meta AI & RBI Compliance) */}
      <section className="compliance-section section-padding">
        <div className="container">
          <div className="text-center mb-12">
            <h6 className="text-secondary font-semibold mb-2 text-uppercase">
              RBI Digital Lending &amp; Fair Practices Disclosure
            </h6>
            <h2 className="section-title text-primary">
              Clear Eligibility, CIBIL Policy &amp; Cost Breakdown
            </h2>
            <p className="max-w-2xl mx-auto text-secondary-text">
              Every borrower receives complete clarity on repayment tenure,
              interest rates, processing charges, and credit bureau criteria
              before submitting an application.
            </p>
          </div>

          <div className="grid md-grid-3 gap-6">
            {/* Credit Score & Eligibility Card */}
            <div className="card compliance-card border-top-blue">
              <div className="compliance-card-head">
                <AlertTriangle size={24} className="text-secondary" />
                <h4 className="text-primary mb-0">
                  CIBIL &amp; Eligibility Policy
                </h4>
              </div>
              <ul className="compliance-list">
                <li>
                  <strong>Mandatory Credit Score:</strong> Minimum{" "}
                  <strong>650+ CIBIL score</strong> (675+ for Personal/Home
                  Loans) and clean repayment track record required.
                </li>
                <li>
                  <strong>No Low-CIBIL Loans:</strong> We do{" "}
                  <strong>NOT</strong> offer loans on low, written-off, or
                  defaulted CIBIL scores, and we do not promise guaranteed
                  approval.
                </li>
                <li>
                  <strong>Mandatory KYC &amp; Income:</strong> Valid PAN,
                  Aadhaar, verifiable bank statements, and Udyam/ITR (for MSME
                  &amp; Business loans).
                </li>
                <li>
                  <strong>Repayment Tenure:</strong> Minimum{" "}
                  <strong>12 months</strong> up to <strong>360 months</strong>{" "}
                  (depending on loan category).
                </li>
              </ul>
            </div>

            {/* Representative Loan Cost Example Card */}
            <div className="card compliance-card border-top-orange">
              <div className="compliance-card-head">
                <Calculator size={24} className="text-secondary" />
                <h4 className="text-primary mb-0">
                  Representative Loan Example
                </h4>
              </div>
              <p className="text-xs text-muted mb-3">
                {COMPANY_CONFIG.generalExample.product}
              </p>
              <div className="rep-example-table">
                <div>
                  <span>Loan Principal</span>
                  <strong>{COMPANY_CONFIG.generalExample.principal}</strong>
                </div>
                <div>
                  <span>Repayment Tenure</span>
                  <strong>{COMPANY_CONFIG.generalExample.tenure}</strong>
                </div>
                <div>
                  <span>Interest Rate</span>
                  <strong>{COMPANY_CONFIG.generalExample.interestRate}</strong>
                </div>
                <div>
                  <span>Processing Fee (2% + 18% GST)</span>
                  <strong>{COMPANY_CONFIG.generalExample.processingFee}</strong>
                </div>
                <div>
                  <span>Monthly EMI</span>
                  <strong>{COMPANY_CONFIG.generalExample.monthlyEmi}</strong>
                </div>
                <div>
                  <span>Total Interest</span>
                  <strong>{COMPANY_CONFIG.generalExample.totalInterest}</strong>
                </div>
                <div>
                  <span>Total Payable (incl. Fees)</span>
                  <strong>
                    {COMPANY_CONFIG.generalExample.totalCostInclFees}
                  </strong>
                </div>
                <div className="rep-apr-row">
                  <span>Indicative APR</span>
                  <strong>{COMPANY_CONFIG.generalExample.indicativeApr}</strong>
                </div>
              </div>
            </div>

            {/* Inquiry, MSME & RBI Guidelines Card */}
            <div className="card compliance-card border-top-blue">
              <div className="compliance-card-head">
                <ShieldCheck size={24} className="text-secondary" />
                <h4 className="text-primary mb-0">
                  MSME, RBI &amp; Help Desk
                </h4>
              </div>
              <ul className="compliance-list">
                <li>
                  <strong>Registered Entity:</strong>{" "}
                  {COMPANY_CONFIG.legalEntityName} (MSME Udyam:{" "}
                  <strong>{COMPANY_CONFIG.udyamNumber}</strong>).
                </li>
                <li>
                  <strong>Zero Advance Fees:</strong> Processing fees (0.50% –
                  2.50% + GST) apply only post-sanction as stated in your Key
                  Fact Statement (KFS). Never pay advance cash or UPI to
                  anyone.
                </li>
                <li>
                  <strong>Direct Inquiry &amp; Support:</strong>{" "}
                  <a href={COMPANY_CONFIG.phoneTel}>
                    {COMPANY_CONFIG.phoneDisplay}
                  </a>{" "}
                  |{" "}
                  <a href={COMPANY_CONFIG.emailMailto}>
                    {COMPANY_CONFIG.email}
                  </a>
                </li>
                <li>
                  <strong>Grievance Officer:</strong>{" "}
                  {COMPANY_CONFIG.grievanceOfficer.name} (
                  {COMPANY_CONFIG.workingHours}).
                </li>
              </ul>
              <div className="mt-auto pt-3 flex gap-2 flex-wrap">
                <Link to="/term-of-use" className="btn btn-outline btn-sm">
                  Terms &amp; RBI Policy
                </Link>
                <Link to="/contact-us" className="btn btn-secondary btn-sm">
                  Inquiry &amp; Help
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section section-padding text-center bg-light">
        <div className="container">
          <div className="cta-card card">
            <h6 className="text-secondary font-semibold mb-2 text-uppercase">
              Official Inquiry &amp; Assistance
            </h6>
            <h2 className="text-white mb-4">
              Need Help Checking Eligibility or MSME Loan Terms?
            </h2>
            <p className="mb-8 max-w-2xl mx-auto text-light">
              Speak directly with our verified customer support desk or review
              our RBI-aligned Terms &amp; Conditions before submitting your
              application.
            </p>
            <div className="flex justify-center gap-4 flex-wrap">
              <Link
                to="/online-loan-apply"
                className="btn btn-secondary btn-lg"
              >
                Submit Loan Enquiry <ArrowRight size={20} />
              </Link>
              <a
                href={COMPANY_CONFIG.phoneTel}
                className="btn btn-outline-white btn-lg"
              >
                <PhoneCall size={18} /> {COMPANY_CONFIG.phoneDisplay}
              </a>
              <a
                href={COMPANY_CONFIG.emailMailto}
                className="btn btn-outline-white btn-lg"
              >
                <Mail size={18} /> {COMPANY_CONFIG.email}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
