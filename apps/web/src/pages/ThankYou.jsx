import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BadgeCheck,
  Briefcase,
  Check,
  Clock,
  Copy,
  CreditCard,
  FileText,
  Home,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  Printer,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";
import { COMPANY_CONFIG } from "../data/companyConfig";
import "./ApplyLoan.css";

const ThankYou = () => {
  const location = useLocation();
  const hasProcessedSubmit = useRef(false);

  // Capture in-memory submission data once; URL stays clean (/thank-you)
  const [receipt] = useState(() =>
    location.state?.fromSubmit ? location.state : null
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (hasProcessedSubmit.current) return;
    hasProcessedSubmit.current = true;

    if (location.state?.fromSubmit) {
      // Clear history state so a page refresh or revisit is not treated as a new submission
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const applicant = receipt?.applicantSummary;
  const applicationId = receipt?.applicationId;
  const submissionTime = receipt?.submissionTime;

  const handleCopyId = () => {
    if (applicationId && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(applicationId).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <div className="apply-loan-page">
      <section className="page-header text-center">
        <div className="container">
          <span className="text-secondary font-semibold text-uppercase">
            {COMPANY_CONFIG.taglineHindi} &bull; MSME:{" "}
            {COMPANY_CONFIG.udyamNumber}
          </span>
          <h1 className="hero-title text-primary mt-2">
            Thank You for Contacting Us
          </h1>
          <p className="hero-desc mx-auto" style={{ maxWidth: "640px" }}>
            Your enquiry has been received successfully by{" "}
            <strong>{COMPANY_CONFIG.legalEntityName}</strong>.
          </p>
        </div>
      </section>

      <section className="loan-section-padding">
        <div className="container">
          <div className="loan-card-box confirmation-container">
            <div className="success-screen-wrapper">
              {/* SVG Animated Success Hero */}
              <div className="success-hero">
                <div className="success-svg-wrap">
                  <svg
                    width="104"
                    height="104"
                    viewBox="0 0 104 104"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="success-svg"
                  >
                    <circle
                      cx="52"
                      cy="52"
                      r="48"
                      stroke="#F37022"
                      strokeWidth="2"
                      strokeDasharray="6 6"
                      opacity="0.4"
                      className="pulse-circle"
                    />
                    <circle cx="52" cy="52" r="42" fill="#ECFDF5" />
                    <circle
                      cx="52"
                      cy="52"
                      r="34"
                      fill="url(#successGradient)"
                    />
                    <defs>
                      <linearGradient
                        id="successGradient"
                        x1="18"
                        y1="18"
                        x2="86"
                        y2="86"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop stopColor="#10B981" />
                        <stop offset="1" stopColor="#047857" />
                      </linearGradient>
                    </defs>
                    <path d="M20 32L23 35L20 38L17 35Z" fill="#F37022" />
                    <path d="M84 28L87 31L84 34L81 31Z" fill="#0A3871" />
                    <path d="M16 70L18 72L16 74L14 72Z" fill="#10B981" />
                    <path d="M88 72L90 74L88 76L86 74Z" fill="#F37022" />
                    <circle cx="28" cy="20" r="2.5" fill="#F59E0B" />
                    <circle cx="76" cy="20" r="2.5" fill="#10B981" />
                    <path
                      d="M42 53L49 60L64 44"
                      stroke="#FFFFFF"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="official-seal-pill">
                  <BadgeCheck size={16} />
                  <span>Enquiry Acknowledgement</span>
                </div>

                <h2 className="success-hero-title">
                  Your enquiry has been received successfully.
                </h2>
                <p className="success-hero-desc">
                  {applicant?.fullName ? (
                    <>
                      Thank you, <strong>{applicant.fullName}</strong>. Your
                      enquiry has been logged with{" "}
                      <strong>{COMPANY_CONFIG.legalEntityName}</strong>. Our
                      team will review your details and contact you during
                      working hours.
                    </>
                  ) : (
                    <>
                      Thank you for your interest in{" "}
                      <strong>{COMPANY_CONFIG.legalEntityName}</strong>. If you
                      submitted an enquiry, our team will contact you during
                      working hours ({COMPANY_CONFIG.workingHours}).
                    </>
                  )}{" "}
                  Submission of an enquiry does not guarantee loan approval; all
                  requests are subject to KYC, income, and credit eligibility
                  verification.
                </p>
              </div>

              {applicationId && (
                <div className="ref-id-card">
                  <div className="ref-id-header">
                    <div>
                      <span className="ref-id-label">
                        Enquiry Reference ID
                      </span>
                      <div className="ref-id-number-row">
                        <h3 className="ref-id-val">{applicationId}</h3>
                        <button
                          type="button"
                          onClick={handleCopyId}
                          className="copy-id-btn"
                          title="Copy Reference ID"
                        >
                          {copied ? (
                            <>
                              <Check size={13} style={{ color: "#10B981" }} />
                              <span style={{ color: "#10B981" }}>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="status-indicator-wrap">
                      <span className="live-status-pill">
                        <span className="pulsing-green-dot"></span> Under Review
                      </span>
                      <div className="submission-timestamp">
                        <Clock size={12} /> {submissionTime || "Just now"}
                      </div>
                    </div>
                  </div>

                  <div className="ref-card-footer">
                    <span>
                      {COMPANY_CONFIG.legalEntityName} &bull; Udyam:{" "}
                      {COMPANY_CONFIG.udyamNumber}
                    </span>
                    <span className="ref-card-secure-tag">
                      <ShieldCheck size={15} style={{ color: "#F37022" }} />{" "}
                      256-Bit SSL Encrypted
                    </span>
                  </div>
                </div>
              )}

              {applicant && (
                <div className="summary-slip-card">
                  <div className="slip-section-title">
                    <FileText size={16} style={{ color: "#F37022" }} />
                    <span>Enquiry Summary Details</span>
                  </div>

                  <div className="summary-slip-grid">
                    <div className="slip-tile">
                      <span className="slip-tile-label">
                        <User size={13} style={{ color: "#F37022" }} /> Full
                        Name
                      </span>
                      <strong className="slip-tile-value">
                        {applicant.fullName}
                      </strong>
                    </div>

                    <div className="slip-tile">
                      <span className="slip-tile-label">
                        <Phone size={13} style={{ color: "#F37022" }} /> Contact
                        Number
                      </span>
                      <strong className="slip-tile-value">
                        +91 {applicant.phone}
                      </strong>
                    </div>

                    <div className="slip-tile">
                      <span className="slip-tile-label">
                        <CreditCard size={13} style={{ color: "#F37022" }} />{" "}
                        Loan Category
                      </span>
                      <strong className="slip-tile-value">
                        {applicant.loanType}
                      </strong>
                    </div>

                    <div className="slip-tile highlight-gold">
                      <span className="slip-tile-label">
                        <Wallet size={13} style={{ color: "#F37022" }} />{" "}
                        Requested Amount
                      </span>
                      <strong className="slip-tile-value">
                        ₹
                        {Number(applicant.loanAmount || 0).toLocaleString(
                          "en-IN"
                        )}
                      </strong>
                    </div>

                    <div className="slip-tile">
                      <span className="slip-tile-label">
                        <Mail size={13} style={{ color: "#F37022" }} /> Email
                        Address
                      </span>
                      <strong className="slip-tile-value">
                        {applicant.email}
                      </strong>
                    </div>

                    <div className="slip-tile">
                      <span className="slip-tile-label">
                        <MapPin size={13} style={{ color: "#F37022" }} /> City /
                        District
                      </span>
                      <strong
                        className="slip-tile-value"
                        style={{ textTransform: "capitalize" }}
                      >
                        {applicant.city}
                      </strong>
                    </div>

                    <div className="slip-tile">
                      <span className="slip-tile-label">
                        <Briefcase size={13} style={{ color: "#F37022" }} />{" "}
                        Employment Type
                      </span>
                      <strong className="slip-tile-value">
                        {applicant.employmentType}
                      </strong>
                    </div>

                    <div className="slip-tile">
                      <span className="slip-tile-label">
                        <TrendingUp size={13} style={{ color: "#F37022" }} />{" "}
                        Monthly Income
                      </span>
                      <strong className="slip-tile-value">
                        {applicant.monthlyIncome
                          ? `₹${Number(applicant.monthlyIncome).toLocaleString("en-IN")}`
                          : "Not specified"}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* 4-Step Verification Process */}
              <div className="roadmap-card">
                <div className="slip-section-title">
                  <Sparkles size={16} style={{ color: "#F37022" }} />
                  <span>Next Steps (Subject to Eligibility)</span>
                </div>

                <div className="roadmap-grid">
                  <div className="step-tile step-tile-completed">
                    <div className="step-tile-top">
                      <span className="step-badge-num completed">✓</span>
                      <span className="step-title" style={{ color: "#065F46" }}>
                        1. Received
                      </span>
                    </div>
                    <p className="step-desc">
                      {applicationId
                        ? `Enquiry logged with reference ${applicationId}.`
                        : "Your enquiry has been received by our desk."}
                    </p>
                  </div>

                  <div className="step-tile step-tile-active">
                    <div className="step-tile-top">
                      <span className="step-badge-num active">2</span>
                      <span className="step-title" style={{ color: "#9A3412" }}>
                        2. KYC &amp; CIBIL Review
                      </span>
                    </div>
                    <p className="step-desc">
                      Our support desk contacts you during{" "}
                      {COMPANY_CONFIG.workingHours} to review documents and
                      eligibility.
                    </p>
                  </div>

                  <div className="step-tile">
                    <div className="step-tile-top">
                      <span className="step-badge-num upcoming">3</span>
                      <span className="step-title">3. KFS &amp; Terms</span>
                    </div>
                    <p className="step-desc">
                      If eligible under lender norms, Key Fact Statement (KFS)
                      and terms are shared.
                    </p>
                  </div>

                  <div className="step-tile">
                    <div className="step-tile-top">
                      <span className="step-badge-num upcoming">4</span>
                      <span className="step-title">4. Bank Disbursal</span>
                    </div>
                    <p className="step-desc">
                      Only after formal approval and agreement completion, funds
                      are transferred directly to the verified bank account.
                    </p>
                  </div>
                </div>
              </div>

              {/* Security Tip Box */}
              <div className="security-tip-card">
                <ShieldCheck
                  size={22}
                  style={{
                    color: "#D97706",
                    flexShrink: 0,
                    marginTop: "2px",
                  }}
                />
                <div>
                  <strong>RBI &amp; Anti-Fraud Advisory:</strong>{" "}
                  {COMPANY_CONFIG.legalEntityName} never demands advance
                  processing fees, security deposits, OTPs, or UPI transfers
                  before formal sanction. Verify all communication via{" "}
                  <strong>{COMPANY_CONFIG.email}</strong> or{" "}
                  <strong>{COMPANY_CONFIG.phoneDisplay}</strong>.
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="receipt-actions-row">
                {receipt && (
                  <button
                    type="button"
                    onClick={handlePrintReceipt}
                    className="btn btn-outline"
                  >
                    <Printer size={16} /> Print / Save Slip
                  </button>
                )}

                <a href={COMPANY_CONFIG.phoneTel} className="btn btn-secondary">
                  <PhoneCall size={16} /> Helpline:{" "}
                  {COMPANY_CONFIG.phoneDisplay}
                </a>

                <Link to="/" className="btn btn-outline">
                  <Home size={16} /> Back to Home
                </Link>

                <Link to="/online-loan-apply" className="btn btn-primary">
                  Submit Another Enquiry
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ThankYou;
