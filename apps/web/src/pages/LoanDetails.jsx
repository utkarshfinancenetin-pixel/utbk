import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Phone,
  Send,
  Building2,
  AlertCircle,
  AlertTriangle,
  Calculator,
  UserCheck,
} from "lucide-react";
import { submitContactEnquiryData } from "../services/sheetService";
import {
  useSubmitPublicEnquiryMutation,
  useSubmitPublicGrievanceMutation,
} from "../api/baseApi";
import { validateContactEnquiry } from "../utils/validation";
import { COMPANY_CONFIG } from "../data/companyConfig";
import { LOAN_PRODUCTS, LOAN_PRODUCTS_BY_SLUG } from "../data/loanProducts";
import PolicyPages from "../components/PolicyPages";
import "./LoanDetails.css";

const POLICY_SLUGS = [
  "privacy-policy",
  "term-of-use",
  "terms-and-conditions",
  "cookie-policy",
  "rbi-guidelines",
];

const LoanDetails = () => {
  const { loanType } = useParams();

  const isCalculator = loanType === "emi-calculator";
  const isContact = loanType === "contact-us";
  const isPolicy = POLICY_SLUGS.includes(loanType);
  const product = LOAN_PRODUCTS_BY_SLUG[loanType];

  // State for Full EMI Calculator
  const [emiAmount, setEmiAmount] = useState(500000);
  const [emiRate, setEmiRate] = useState(12.0);
  const [emiTenureYears, setEmiTenureYears] = useState(3);
  const [procFeePct, setProcFeePct] = useState(2.0);

  const calculateFullEmi = () => {
    const monthlyRate = emiRate / 12 / 100;
    const totalMonths = emiTenureYears * 12;
    const emi =
      (emiAmount * monthlyRate * Math.pow(1 + monthlyRate, totalMonths)) /
      (Math.pow(1 + monthlyRate, totalMonths) - 1);
    const monthlyEmi = Math.round(emi);
    const totalPayment = monthlyEmi * totalMonths;
    const totalInterest = totalPayment - emiAmount;
    const processingFee = Math.round((emiAmount * procFeePct) / 100);
    const gstOnFee = Math.round(processingFee * 0.18);
    const totalCostInclFees = totalPayment + processingFee + gstOnFee;

    return {
      monthlyEmi,
      totalInterest,
      totalPayment,
      processingFee,
      gstOnFee,
      totalFeeInclGst: processingFee + gstOnFee,
      totalCostInclFees,
    };
  };

  const emiResults = calculateFullEmi();

  // Contact form state
  const [submitPublicEnquiry] = useSubmitPublicEnquiryMutation();
  const [submitPublicGrievance] = useSubmitPublicGrievanceMutation();
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactRefCode, setContactRefCode] = useState("");
  const [contactLoading, setContactLoading] = useState(false);
  const [contactErrors, setContactErrors] = useState({});
  const [contactSubmitError, setContactSubmitError] = useState("");
  const [contactData, setContactData] = useState({
    name: "",
    phone: "",
    email: "",
    subject: "General Enquiry",
    message: "",
  });

  const handleContactChange = (field, value) => {
    let val = value;
    if (field === "phone") {
      val = value.replace(/\D/g, "").slice(0, 10);
    }
    setContactData((prev) => ({ ...prev, [field]: val }));
    if (contactErrors[field]) {
      setContactErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();

    const validation = validateContactEnquiry(contactData);
    if (!validation.isValid) {
      setContactErrors(validation.errors);
      return;
    }

    setContactErrors({});
    setContactSubmitError("");
    setContactLoading(true);
    let ok = false;
    const isGrievance =
      validation.cleanedData.subject === "Grievance Redressal" ||
      validation.cleanedData.subject === "Application Help";
    try {
      if (isGrievance) {
        const res = await submitPublicGrievance({
          fullName: validation.cleanedData.name,
          phone: validation.cleanedData.phone,
          email: validation.cleanedData.email,
          category:
            validation.cleanedData.subject === "Grievance Redressal"
              ? "COMPLAINT"
              : "APPLICATION_STATUS",
          subject: validation.cleanedData.subject,
          message: validation.cleanedData.message,
        }).unwrap();
        setContactRefCode(res?.data?.ticket?.referenceCode || "");
      } else {
        const res = await submitPublicEnquiry({
          enquiryKind: "contact_enquiry",
          fullName: validation.cleanedData.name,
          phone: validation.cleanedData.phone,
          email: validation.cleanedData.email,
          subject: validation.cleanedData.subject,
          message: validation.cleanedData.message,
          consentContact: true,
          consentMarketing: false,
        }).unwrap();
        setContactRefCode(res?.data?.referenceCode || "");
      }
      ok = true;
    } catch {
      const result = await submitContactEnquiryData(validation.cleanedData);
      ok = Boolean(result && result.success);
    }
    setContactLoading(false);

    if (!ok) {
      setContactSubmitError(
        "Unable to send your enquiry right now. Please try again."
      );
      return;
    }

    if (typeof window !== "undefined" && typeof window.fbq === "function") {
      window.fbq("track", "Lead");
    }

    setContactSubmitted(true);
  };

  // 1. Policy & RBI Guidelines Pages
  if (isPolicy) {
    return <PolicyPages policySlug={loanType} />;
  }

  // 2. Interactive EMI Calculator Page
  if (isCalculator) {
    return (
      <div className="loan-details-page">
        <section className="page-header text-center">
          <div className="container">
            <span className="text-secondary font-semibold text-uppercase">
              Transparent Financial Planning
            </span>
            <h1 className="hero-title text-primary mt-2">
              Utkarsh Loan EMI &amp; Cost Calculator
            </h1>
            <p className="hero-desc mx-auto" style={{ maxWidth: "680px" }}>
              Estimate your monthly installment (EMI), total interest, and
              processing fee + GST breakdown before applying.
            </p>
          </div>
        </section>

        <section className="section-padding">
          <div className="container">
            <div
              className="card p-6 md:p-10"
              style={{
                borderTop: "4px solid #F37022",
                boxShadow: "0 10px 30px rgba(10,56,113,0.1)",
              }}
            >
              <div className="grid md-grid-2 gap-10 items-center">
                {/* Sliders Input */}
                <div>
                  <h3 className="text-primary mb-6">Customize Loan Estimate</h3>

                  <div className="mb-6">
                    <div className="flex justify-between items-center mb-2">
                      <label className="font-semibold text-primary">
                        Loan Amount (₹)
                      </label>
                      <span
                        className="text-secondary font-bold"
                        style={{ fontSize: "1.2rem" }}
                      >
                        ₹{emiAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="50000"
                      max="10000000"
                      step="25000"
                      value={emiAmount}
                      onChange={(e) => setEmiAmount(Number(e.target.value))}
                      className="w-full"
                      style={{ accentColor: "#F37022", cursor: "pointer" }}
                    />
                    <div className="flex justify-between text-xs text-muted mt-1">
                      <span>₹50,000</span>
                      <span>₹1 Crore</span>
                    </div>
                  </div>

                  <div className="mb-6">
                    <div className="flex justify-between items-center mb-2">
                      <label className="font-semibold text-primary">
                        Interest Rate (% p.a.)
                      </label>
                      <span
                        className="text-secondary font-bold"
                        style={{ fontSize: "1.2rem" }}
                      >
                        {emiRate}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="8.5"
                      max="24"
                      step="0.25"
                      value={emiRate}
                      onChange={(e) => setEmiRate(Number(e.target.value))}
                      className="w-full"
                      style={{ accentColor: "#F37022", cursor: "pointer" }}
                    />
                    <div className="flex justify-between text-xs text-muted mt-1">
                      <span>8.5% p.a.</span>
                      <span>24.0% p.a.</span>
                    </div>
                  </div>

                  <div className="mb-6">
                    <div className="flex justify-between items-center mb-2">
                      <label className="font-semibold text-primary">
                        Tenure (Years)
                      </label>
                      <span
                        className="text-secondary font-bold"
                        style={{ fontSize: "1.2rem" }}
                      >
                        {emiTenureYears} Years ({emiTenureYears * 12} Months)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="30"
                      step="1"
                      value={emiTenureYears}
                      onChange={(e) =>
                        setEmiTenureYears(Number(e.target.value))
                      }
                      className="w-full"
                      style={{ accentColor: "#F37022", cursor: "pointer" }}
                    />
                    <div className="flex justify-between text-xs text-muted mt-1">
                      <span>1 Year (12 Mo)</span>
                      <span>30 Years (360 Mo)</span>
                    </div>
                  </div>

                  <div className="mb-2">
                    <div className="flex justify-between items-center mb-2">
                      <label className="font-semibold text-primary">
                        Indicative Processing Fee (%)
                      </label>
                      <span
                        className="text-secondary font-bold"
                        style={{ fontSize: "1.1rem" }}
                      >
                        {procFeePct.toFixed(2)}% (+18% GST)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2.5"
                      step="0.25"
                      value={procFeePct}
                      onChange={(e) => setProcFeePct(Number(e.target.value))}
                      className="w-full"
                      style={{ accentColor: "#0A3871", cursor: "pointer" }}
                    />
                    <div className="flex justify-between text-xs text-muted mt-1">
                      <span>0.50%</span>
                      <span>2.50%</span>
                    </div>
                  </div>
                </div>

                {/* Calculation Summary Card */}
                <div
                  className="card p-8 bg-light text-center"
                  style={{ border: "2px solid #E2E8F0", borderRadius: "14px" }}
                >
                  <span
                    className="text-xs text-uppercase font-bold text-secondary"
                    style={{ letterSpacing: "1px" }}
                  >
                    Estimated Monthly Installment
                  </span>
                  <h2
                    className="text-primary mt-2 mb-4"
                    style={{ fontSize: "2.4rem", fontWeight: 800 }}
                  >
                    ₹{emiResults.monthlyEmi.toLocaleString("en-IN")}
                    <span
                      style={{
                        fontSize: "1rem",
                        color: "#64748B",
                        fontWeight: 500,
                      }}
                    >
                      {" "}
                      / month
                    </span>
                  </h2>

                  <div
                    className="border-t pt-4 mt-4"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.75rem",
                    }}
                  >
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Principal Amount:</span>
                      <strong>₹{emiAmount.toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">
                        Total Interest Payable:
                      </span>
                      <strong className="text-secondary">
                        ₹{emiResults.totalInterest.toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">
                        Processing Fee + 18% GST:
                      </span>
                      <strong>
                        ₹{emiResults.totalFeeInclGst.toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div className="flex justify-between text-sm border-t pt-2">
                      <span className="font-semibold text-primary">
                        Total Repayment (Principal + Interest):
                      </span>
                      <strong className="text-primary">
                        ₹{emiResults.totalPayment.toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-primary">
                        Total Cost (incl. Fees &amp; GST):
                      </span>
                      <strong
                        className="text-secondary"
                        style={{ fontSize: "1.05rem" }}
                      >
                        ₹{emiResults.totalCostInclFees.toLocaleString("en-IN")}
                      </strong>
                    </div>
                  </div>

                  <p className="text-xs text-muted mt-4 mb-0">
                    *Indicative calculation only. Final rate, APR, and tenure
                    are governed by the Key Fact Statement (KFS) after KYC and
                    CIBIL (650+) assessment.
                  </p>

                  <div className="mt-6">
                    <Link
                      to="/online-loan-apply"
                      className="btn btn-secondary w-full btn-lg"
                    >
                      Apply With This Estimate <ArrowRight size={18} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // 3. Contact Us Page
  if (isContact) {
    return (
      <div className="loan-details-page">
        <section className="page-header text-center">
          <div className="container">
            <span className="text-secondary font-semibold text-uppercase">
              Inquiry, Help &amp; Grievance Desk
            </span>
            <h1 className="hero-title text-primary mt-2">
              Contact {COMPANY_CONFIG.brandName}
            </h1>
            <p className="hero-desc mx-auto" style={{ maxWidth: "680px" }}>
              Official contact details for{" "}
              <strong>{COMPANY_CONFIG.legalEntityName}</strong> (MSME Udyam
              Reg: {COMPANY_CONFIG.udyamNumber}). Reach us for loan inquiries,
              documentation help, or grievance redressal.
            </p>
          </div>
        </section>

        <section className="contact-section-padding">
          <div className="container">
            <div className="contact-grid-container">
              {/* Box 1 (Left): Registered Offices, Helpdesk & Grievance Officer */}
              <div className="contact-main-card contact-card-blue">
                <div>
                  <div className="contact-card-header">
                    <h3 className="contact-card-title">
                      Official Offices &amp; Helpdesk
                    </h3>
                    <p className="contact-card-subtitle">
                      Verified contact channels and MSME registration details
                      for {COMPANY_CONFIG.legalEntityName}.
                    </p>
                  </div>

                  <div className="contact-info-blocks-list">
                    <div className="contact-info-block border-blue">
                      <div className="contact-block-icon">
                        <Building2 size={24} />
                      </div>
                      <div className="contact-block-content">
                        <h4 className="contact-block-title">
                          Registered Head Office (Mainpuri)
                        </h4>
                        <p className="contact-block-text">
                          <strong>{COMPANY_CONFIG.legalEntityName}</strong>
                          <br />
                          {COMPANY_CONFIG.registeredOffice.line1}
                          <br />
                          {COMPANY_CONFIG.registeredOffice.line2}
                          <br />
                          <span className="text-xs text-muted">
                            MSME Udyam Reg: {COMPANY_CONFIG.udyamNumber}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="contact-info-block border-orange">
                      <div className="contact-block-icon">
                        <MapPin size={24} />
                      </div>
                      <div className="contact-block-content">
                        <h4 className="contact-block-title">
                          Operations Office (Ahmedabad)
                        </h4>
                        <p className="contact-block-text">
                          {COMPANY_CONFIG.branchOffice.line1}
                          <br />
                          {COMPANY_CONFIG.branchOffice.line2}
                        </p>
                      </div>
                    </div>

                    <div className="contact-info-block border-blue">
                      <div className="contact-block-icon">
                        <Phone size={24} />
                      </div>
                      <div className="contact-block-content">
                        <h4 className="contact-block-title">
                          Inquiry &amp; Customer Helpline
                        </h4>
                        <p className="contact-block-text">
                          <strong>Mobile / Helpline:</strong>{" "}
                          <a href={COMPANY_CONFIG.phoneTel}>
                            {COMPANY_CONFIG.phoneDisplay}
                          </a>
                          <br />
                          <strong>Official Email:</strong>{" "}
                          <a href={COMPANY_CONFIG.emailMailto}>
                            {COMPANY_CONFIG.email}
                          </a>
                        </p>
                      </div>
                    </div>

                    <div className="contact-info-block border-orange">
                      <div className="contact-block-icon">
                        <UserCheck size={24} />
                      </div>
                      <div className="contact-block-content">
                        <h4 className="contact-block-title">
                          Nodal Grievance Officer (RBI Guidelines)
                        </h4>
                        <p className="contact-block-text">
                          <strong>{COMPANY_CONFIG.grievanceOfficer.name}</strong>{" "}
                          ({COMPANY_CONFIG.grievanceOfficer.designation})
                          <br />
                          Email:{" "}
                          <a href={COMPANY_CONFIG.emailMailto}>
                            {COMPANY_CONFIG.grievanceOfficer.email}
                          </a>{" "}
                          | Tel:{" "}
                          <a href={COMPANY_CONFIG.phoneTel}>
                            {COMPANY_CONFIG.grievanceOfficer.phoneDisplay}
                          </a>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="contact-card-footer">
                  <span>{COMPANY_CONFIG.workingHours}</span>
                  <Link
                    to="/rbi-guidelines"
                    className="text-secondary font-semibold"
                  >
                    RBI Guidelines &amp; Grievance Matrix &rarr;
                  </Link>
                </div>
              </div>

              {/* Box 2 (Right): Quick Message Form */}
              <div className="contact-main-card contact-card-orange">
                <div>
                  <div className="contact-card-header">
                    <h3 className="contact-card-title">
                      Send an Inquiry or Support Request
                    </h3>
                    <p className="contact-card-subtitle">
                      Have a question about MSME loans, CIBIL eligibility,
                      interest rates, or your application? Message us below.
                    </p>
                  </div>

                  {contactSubmitted ? (
                    <div className="text-center p-8 bg-light rounded-xl">
                      <svg
                        width="72"
                        height="72"
                        viewBox="0 0 72 72"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="mx-auto mb-3"
                      >
                        <circle
                          cx="36"
                          cy="36"
                          r="32"
                          stroke="#F37022"
                          strokeWidth="1.5"
                          strokeDasharray="4 4"
                          opacity="0.4"
                        />
                        <circle cx="36" cy="36" r="28" fill="#ECFDF5" />
                        <circle cx="36" cy="36" r="22" fill="#10B981" />
                        <path
                          d="M26 36L33 43L46 29"
                          stroke="#FFFFFF"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <h3 className="text-primary mb-2">
                        Message Sent Successfully!
                      </h3>
                      <p className="text-secondary mb-5 text-sm">
                        Thank you! Your inquiry has been recorded
                        {contactRefCode ? ` (Ref: ${contactRefCode})` : ""}. Our support
                        desk will respond within 1 business day (
                        {COMPANY_CONFIG.workingHours}).
                      </p>
                      <button
                        onClick={() => {
                          setContactSubmitted(false);
                          setContactErrors({});
                          setContactData({
                            name: "",
                            phone: "",
                            email: "",
                            subject: "General Enquiry",
                            message: "",
                          });
                        }}
                        className="btn btn-outline btn-sm"
                      >
                        Send Another Message
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleContactSubmit}
                      className="contact-form"
                      noValidate
                    >
                      {contactSubmitError && (
                        <div className="field-error mb-3" role="alert">
                          <AlertCircle size={14} />
                          <span>{contactSubmitError}</span>
                        </div>
                      )}
                      <div className="form-group">
                        <label className="form-label">Full Name *</label>
                        <input
                          type="text"
                          className={`form-input ${contactErrors.name ? "input-error" : ""}`}
                          placeholder="Your full name"
                          value={contactData.name}
                          onChange={(e) =>
                            handleContactChange("name", e.target.value)
                          }
                        />
                        {contactErrors.name && (
                          <div className="field-error">
                            <AlertCircle size={14} />
                            <span>{contactErrors.name}</span>
                          </div>
                        )}
                      </div>

                      <div className="grid md-grid-2 gap-4">
                        <div className="form-group">
                          <label className="form-label">Phone Number *</label>
                          <input
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength="10"
                            className={`form-input ${contactErrors.phone ? "input-error" : ""}`}
                            placeholder="10-digit mobile number"
                            value={contactData.phone}
                            onChange={(e) =>
                              handleContactChange("phone", e.target.value)
                            }
                          />
                          {contactErrors.phone && (
                            <div className="field-error">
                              <AlertCircle size={14} />
                              <span>{contactErrors.phone}</span>
                            </div>
                          )}
                        </div>
                        <div className="form-group">
                          <label className="form-label">Email Address *</label>
                          <input
                            type="email"
                            className={`form-input ${contactErrors.email ? "input-error" : ""}`}
                            placeholder="name@email.com"
                            value={contactData.email}
                            onChange={(e) =>
                              handleContactChange("email", e.target.value)
                            }
                          />
                          {contactErrors.email && (
                            <div className="field-error">
                              <AlertCircle size={14} />
                              <span>{contactErrors.email}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Enquiry Category</label>
                        <select
                          className="form-select"
                          value={contactData.subject}
                          onChange={(e) =>
                            handleContactChange("subject", e.target.value)
                          }
                        >
                          <option value="General Enquiry">
                            General Loan Enquiry
                          </option>
                          <option value="MSME Loan Enquiry">
                            MSME / Udyam Loan Support
                          </option>
                          <option value="Application Help">
                            Application Status / Document Help
                          </option>
                          <option value="Grievance Redressal">
                            Grievance / Escalation
                          </option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label">
                          Message / Enquiry *
                        </label>
                        <textarea
                          rows="4"
                          className={`form-textarea ${contactErrors.message ? "input-error" : ""}`}
                          placeholder="Describe your inquiry (minimum 5 characters)..."
                          value={contactData.message}
                          onChange={(e) =>
                            handleContactChange("message", e.target.value)
                          }
                        ></textarea>
                        {contactErrors.message && (
                          <div className="field-error">
                            <AlertCircle size={14} />
                            <span>{contactErrors.message}</span>
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={contactLoading}
                        className="btn btn-secondary contact-submit-btn w-full"
                      >
                        {contactLoading ? (
                          "Submitting Enquiry..."
                        ) : (
                          <>
                            Submit Enquiry <Send size={18} />
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>

                <div className="contact-form-footer-note">
                  Protected under our{" "}
                  <Link to="/privacy-policy">Privacy Policy</Link> &amp; DPDP
                  norms. No spam or unauthorized data sharing.
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // 4. Unknown route fallback
  if (!product) {
    return (
      <div className="loan-details-page">
        <section className="section-padding text-center">
          <div className="container">
            <div className="card p-10 max-w-2xl mx-auto">
              <h2 className="text-primary mb-3">Page Not Found</h2>
              <p className="text-secondary mb-6">
                The requested loan page or resource could not be found. Browse
                our active MSME, Personal, Home, and Business loan offerings
                below.
              </p>
              <div className="flex justify-center gap-3 flex-wrap">
                <Link to="/" className="btn btn-primary">
                  Back to Home
                </Link>
                <Link to="/msme-loan" className="btn btn-secondary">
                  Explore MSME Loan
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // 5. Product-Specific Loan Details Page (including enriched MSME Loan page)
  const rep = product.representativeExample;

  return (
    <div className="loan-details-page">
      <section className="page-header text-center">
        <div className="container">
          <span className="text-secondary font-semibold text-uppercase">
            {product.shortTag} &bull; MSME Reg: {COMPANY_CONFIG.udyamNumber}
          </span>
          <h1 className="hero-title text-primary mt-2">{product.title}</h1>
          <p className="hero-desc mx-auto" style={{ maxWidth: "700px" }}>
            {product.heroDesc}
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="container">
          {/* Transparent Product Key Metrics Strip */}
          <div className="product-metrics-grid">
            <div className="metric-box">
              <span>Interest Rate (p.a.)</span>
              <strong>{product.rateSummary}</strong>
            </div>
            <div className="metric-box">
              <span>Indicative APR</span>
              <strong>{product.aprSummary}</strong>
            </div>
            <div className="metric-box">
              <span>Repayment Tenure</span>
              <strong>{product.tenureSummary}</strong>
            </div>
            <div className="metric-box">
              <span>Loan Amount</span>
              <strong>{product.amountSummary}</strong>
            </div>
            <div className="metric-box">
              <span>Processing Fee</span>
              <strong>{product.processingFee}</strong>
            </div>
            <div className="metric-box">
              <span>Credit Eligibility</span>
              <strong>{product.minCibil}</strong>
            </div>
          </div>

          {/* Balanced Two-Column Layout: Key Features vs Eligibility & Documents */}
          <div className="loan-main-grid">
            {/* Left Card: Key Features & CTAs */}
            <div className="loan-panel-card loan-panel-orange">
              <div>
                <h2 className="loan-panel-title text-primary">
                  Key Features of Utkarsh {product.title}
                </h2>
                <p className="text-secondary text-sm mb-6">
                  All sanctions include an upfront Key Fact Statement (KFS) in
                  compliance with RBI Digital Lending &amp; Fair Practices Code.
                </p>

                <ul className="loan-benefits-list">
                  {product.benefits.map((item, idx) => (
                    <li key={idx} className="loan-benefit-item">
                      <CheckCircle2
                        className="text-secondary flex-shrink-0"
                        size={20}
                        style={{ marginTop: "3px" }}
                      />
                      <span>
                        <strong>{item.title}:</strong> {item.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="loan-panel-actions">
                <Link
                  to={`/online-loan-apply?loan=${encodeURIComponent(product.categoryValue)}`}
                  className="btn btn-secondary btn-lg"
                >
                  Apply for {product.title} <ArrowRight size={20} />
                </Link>
                <Link to="/emi-calculator" className="btn btn-outline btn-lg">
                  Calculate Custom EMI
                </Link>
              </div>
            </div>

            {/* Right Card: Eligibility, CIBIL Policy & Documents */}
            <div className="loan-panel-card loan-panel-blue">
              <div>
                <h2 className="loan-panel-title text-primary">
                  Eligibility, CIBIL Policy &amp; Documents
                </h2>

                <div className="eligibility-blocks-stack">
                  <div
                    className="p-4 bg-light rounded-sm"
                    style={{ borderLeft: "3px solid #F37022" }}
                  >
                    <h5 className="text-primary mb-1">
                      Age &amp; Applicant Profile
                    </h5>
                    <p className="text-sm text-secondary-text mb-0">
                      {product.eligibility.ageAndEntity}
                    </p>
                  </div>

                  <div
                    className="p-4 bg-light rounded-sm"
                    style={{ borderLeft: "3px solid #0A3871" }}
                  >
                    <h5 className="text-primary mb-1">
                      Income / Business Continuity
                    </h5>
                    <p className="text-sm text-secondary-text mb-0">
                      {product.eligibility.businessAndIncome}
                    </p>
                  </div>

                  <div className="cibil-policy-alert">
                    <div className="flex items-start gap-2">
                      <AlertTriangle
                        size={18}
                        className="flex-shrink-0"
                        style={{ marginTop: "2px", color: "#B45309" }}
                      />
                      <div>
                        <h5 className="mb-1" style={{ color: "#92400E" }}>
                          CIBIL / Credit Score Policy
                        </h5>
                        <p className="text-sm mb-0" style={{ color: "#78350F" }}>
                          {product.eligibility.creditRequirement}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    className="p-4 bg-light rounded-sm"
                    style={{ borderLeft: "3px solid #F37022" }}
                  >
                    <h5 className="text-primary mb-2">Required Documents</h5>
                    <ul className="doc-checklist">
                      {product.eligibility.documents.map((doc, idx) => (
                        <li key={idx}>{doc}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="eligibility-help-strip">
                <p className="text-xs text-secondary font-semibold mb-1">
                  Need help with {product.title} eligibility or documents?
                </p>
                <p className="text-primary font-bold mb-1">
                  Helpline:{" "}
                  <a href={COMPANY_CONFIG.phoneTel} className="text-primary">
                    {COMPANY_CONFIG.phoneDisplay}
                  </a>
                </p>
                <p className="text-xs mb-0">
                  Email:{" "}
                  <a
                    href={COMPANY_CONFIG.emailMailto}
                    className="text-secondary font-semibold"
                  >
                    {COMPANY_CONFIG.email}
                  </a>
                </p>
              </div>
            </div>
          </div>

          {/* Full-Width Representative Cost Example Card */}
          <div className="rep-summary-card">
            <div className="rep-summary-header">
              <div className="flex items-center gap-2">
                <Calculator size={22} className="text-secondary" />
                <h3 className="text-primary mb-0">
                  Representative Cost Example ({product.title})
                </h3>
              </div>
              <span className="rep-apr-badge">
                Indicative APR: {rep.indicativeApr}
              </span>
            </div>

            <div className="rep-summary-grid">
              <div className="rep-stat-tile">
                <span>Loan Principal</span>
                <strong>{rep.loanAmount}</strong>
              </div>
              <div className="rep-stat-tile">
                <span>Repayment Tenure</span>
                <strong>{rep.tenure}</strong>
              </div>
              <div className="rep-stat-tile">
                <span>Reducing Interest Rate</span>
                <strong>{rep.interestRate}</strong>
              </div>
              <div className="rep-stat-tile">
                <span>Processing Fee + 18% GST</span>
                <strong>{rep.processingFee}</strong>
              </div>
              <div className="rep-stat-tile">
                <span>Monthly EMI</span>
                <strong>{rep.monthlyEmi}</strong>
              </div>
              <div className="rep-stat-tile">
                <span>Total Interest Payable</span>
                <strong>{rep.totalInterest}</strong>
              </div>
              <div className="rep-stat-tile">
                <span>Total Repayment (P + I)</span>
                <strong>{rep.totalPayable}</strong>
              </div>
              <div className="rep-stat-tile highlight-tile">
                <span>Total Cost (incl. Fees &amp; GST)</span>
                <strong>{rep.totalCostInclFees}</strong>
              </div>
            </div>

            <p className="text-xs text-muted mt-4 mb-0">
              *Illustration for transparent cost disclosure per RBI Digital
              Lending Guidelines. Final terms are specified in your Key Fact
              Statement (KFS) subject to KYC and CIBIL assessment.
            </p>
          </div>

          {/* Other Products Quick Links */}
          <div className="other-loans-bar">
            <h4 className="text-primary mb-4">Explore Other Loan Solutions</h4>
            <div className="flex flex-wrap gap-3">
              {LOAN_PRODUCTS.filter((p) => p.slug !== product.slug).map((p) => (
                <Link
                  key={p.slug}
                  to={`/${p.slug}`}
                  className="btn btn-outline btn-sm"
                >
                  {p.title}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LoanDetails;
