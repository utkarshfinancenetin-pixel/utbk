import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Send,
  Lock,
  AlertCircle,
} from "lucide-react";
import { submitLoanApplicationData } from "../services/sheetService";
import { useSubmitPublicEnquiryMutation } from "../api/baseApi";
import { validateLoanApplication } from "../utils/validation";
import { COMPANY_CONFIG } from "../data/companyConfig";
import "./ApplyLoan.css";

const ALLOWED_LOAN_TYPES = [
  "MSME Loan",
  "Personal Loan",
  "Home Loan",
  "Business Loan",
  "Loan Against Property",
  "Vehicle Loan",
  "Education Loan",
];

const ApplyLoan = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryLoan = new URLSearchParams(location.search).get("loan");
  const initialLoanType = ALLOWED_LOAN_TYPES.includes(queryLoan)
    ? queryLoan
    : "MSME Loan";

  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [errors, setErrors] = useState({});
  const [submitPublicEnquiry] = useSubmitPublicEnquiryMutation();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    city: "",
    employmentType: "Salaried",
    monthlyIncome: "",
    loanType: initialLoanType,
    loanAmount: "",
    message: "",
    termsAccepted: false,
  });

  useEffect(() => {
    if (queryLoan && ALLOWED_LOAN_TYPES.includes(queryLoan)) {
      setFormData((prev) => ({ ...prev, loanType: queryLoan }));
    }
  }, [queryLoan]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let val = type === "checkbox" ? checked : value;

    if (name === "phone") {
      val = value.replace(/\D/g, "").slice(0, 10);
    }

    setFormData((prev) => ({ ...prev, [name]: val }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validation = validateLoanApplication(formData);
    if (!validation.isValid) {
      setErrors(validation.errors);
      const firstErrorField = Object.keys(validation.errors)[0];
      const element = document.getElementById(firstErrorField);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        element.focus();
      }
      return;
    }

    setLoading(true);
    setErrors({});
    setSubmitError("");

    const submissionTime = new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    let referenceCode = null;
    try {
      const apiRes = await submitPublicEnquiry({
        enquiryKind: "loan_application",
        fullName: validation.cleanedData.fullName,
        phone: validation.cleanedData.phone,
        email: validation.cleanedData.email,
        city: validation.cleanedData.city,
        loanType: validation.cleanedData.loanType,
        loanAmount: Number(validation.cleanedData.loanAmount || 0),
        employmentType: validation.cleanedData.employmentType,
        monthlyIncome: validation.cleanedData.monthlyIncome
          ? Number(validation.cleanedData.monthlyIncome)
          : null,
        message: validation.cleanedData.message || "",
        consentContact: true,
        consentMarketing: false,
      }).unwrap();
      referenceCode = apiRes?.data?.referenceCode || null;
    } catch {
      // Fallback only if API server is not attached in static preview
      const sheetFallback = await submitLoanApplicationData({
        applicationId: "UTK-" + Math.floor(100000 + Math.random() * 900000),
        ...validation.cleanedData,
      });
      if (!sheetFallback || !sheetFallback.success) {
        setLoading(false);
        setSubmitError(
          "Unable to submit your enquiry right now. Please check your internet connection and try again."
        );
        return;
      }
      referenceCode = "UTK-LOCAL-" + Math.floor(100000 + Math.random() * 900000);
    }

    setLoading(false);

    navigate("/thank-you", {
      replace: true,
      state: {
        fromSubmit: true,
        applicationId: referenceCode,
        submissionTime,
        applicantSummary: {
          fullName: validation.cleanedData.fullName,
          phone: validation.cleanedData.phone,
          email: validation.cleanedData.email,
          city: validation.cleanedData.city,
          employmentType: validation.cleanedData.employmentType,
          monthlyIncome: validation.cleanedData.monthlyIncome,
          loanType: validation.cleanedData.loanType,
          loanAmount: validation.cleanedData.loanAmount,
        },
      },
    });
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
            Loan Eligibility &amp; Enquiry Form
          </h1>
          <p className="hero-desc mx-auto" style={{ maxWidth: "660px" }}>
            Submit your loan enquiry to{" "}
            <strong>{COMPANY_CONFIG.legalEntityName}</strong>. All requests are
            assessed transparently under RBI guidelines, KYC norms, and CIBIL
            eligibility (650+).
          </p>
        </div>
      </section>

      <section className="loan-section-padding">
        <div className="container">
          <div className="loan-card-box">
              <form onSubmit={handleSubmit} className="loan-form" noValidate>
                <div className="loan-form-header">
                  <h3 className="text-primary mb-0">
                    Loan Eligibility &amp; Application Form
                  </h3>
                  <span className="text-xs font-semibold text-secondary flex items-center gap-1 flex-shrink-0">
                    <Lock size={12} /> 256-Bit SSL Secure
                  </span>
                </div>

                {submitError && (
                  <div className="field-error mb-4" role="alert">
                    <AlertCircle size={16} />
                    <span>{submitError}</span>
                  </div>
                )}



                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label" htmlFor="fullName">
                      Full Name (As per Aadhaar/PAN) *
                    </label>
                    <input
                      type="text"
                      id="fullName"
                      name="fullName"
                      className={`form-input ${errors.fullName ? "input-error" : ""}`}
                      value={formData.fullName}
                      onChange={handleChange}
                      placeholder="e.g. Ramesh Kumar"
                    />
                    {errors.fullName && (
                      <div className="field-error">
                        <AlertCircle size={14} />
                        <span>{errors.fullName}</span>
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="phone">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength="10"
                      className={`form-input ${errors.phone ? "input-error" : ""}`}
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="10-digit mobile number"
                    />
                    {errors.phone && (
                      <div className="field-error">
                        <AlertCircle size={14} />
                        <span>{errors.phone}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-grid mt-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="email">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      className={`form-input ${errors.email ? "input-error" : ""}`}
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="name@example.com"
                    />
                    {errors.email && (
                      <div className="field-error">
                        <AlertCircle size={14} />
                        <span>{errors.email}</span>
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="city">
                      City / District *
                    </label>
                    <input
                      type="text"
                      id="city"
                      name="city"
                      className={`form-input ${errors.city ? "input-error" : ""}`}
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="e.g. Mainpuri, Ahmedabad, Surat"
                    />
                    {errors.city && (
                      <div className="field-error">
                        <AlertCircle size={14} />
                        <span>{errors.city}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-grid mt-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="loanType">
                      Select Loan Category *
                    </label>
                    <select
                      id="loanType"
                      name="loanType"
                      className={`form-select ${errors.loanType ? "input-error" : ""}`}
                      value={formData.loanType}
                      onChange={handleChange}
                    >
                      <option value="MSME Loan">
                        MSME Loan (Udyam Registered)
                      </option>
                      <option value="Personal Loan">Personal Loan</option>
                      <option value="Home Loan">Home Loan</option>
                      <option value="Business Loan">Business Loan</option>
                      <option value="Loan Against Property">
                        Loan Against Property (LAP)
                      </option>
                      <option value="Vehicle Loan">
                        Vehicle &amp; Car Loan
                      </option>
                      <option value="Education Loan">Education Loan</option>
                    </select>
                    {errors.loanType && (
                      <div className="field-error">
                        <AlertCircle size={14} />
                        <span>{errors.loanType}</span>
                      </div>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="loanAmount">
                      Required Amount (₹) *
                    </label>
                    <input
                      type="number"
                      id="loanAmount"
                      name="loanAmount"
                      className={`form-input ${errors.loanAmount ? "input-error" : ""}`}
                      value={formData.loanAmount}
                      onChange={handleChange}
                      placeholder="e.g. 500000"
                    />
                    {errors.loanAmount && (
                      <div className="field-error">
                        <AlertCircle size={14} />
                        <span>{errors.loanAmount}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-grid mt-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="employmentType">
                      Employment / Business Type
                    </label>
                    <select
                      id="employmentType"
                      name="employmentType"
                      className="form-select"
                      value={formData.employmentType}
                      onChange={handleChange}
                    >
                      <option value="Salaried">
                        Salaried (Private / Govt)
                      </option>
                      <option value="Self-Employed Professional">
                        Self-Employed Professional
                      </option>
                      <option value="Business Owner">
                        Business Owner / MSME / Trader
                      </option>
                      <option value="Agriculture / Allied">
                        Agriculture / Allied
                      </option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="monthlyIncome">
                      Approx. Monthly Income (₹)
                    </label>
                    <input
                      type="number"
                      id="monthlyIncome"
                      name="monthlyIncome"
                      className={`form-input ${errors.monthlyIncome ? "input-error" : ""}`}
                      value={formData.monthlyIncome}
                      onChange={handleChange}
                      placeholder="e.g. 45000"
                    />
                    {errors.monthlyIncome && (
                      <div className="field-error">
                        <AlertCircle size={14} />
                        <span>{errors.monthlyIncome}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-group mt-2">
                  <label className="form-label" htmlFor="message">
                    Additional Details (Udyam No. for MSME / Remarks)
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    className="form-textarea"
                    rows="3"
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Enter tenure preference, Udyam Registration number (for MSME), or remarks..."
                  ></textarea>
                </div>

                <div className="form-group mt-4">
                  <label
                    className="flex items-start gap-2 text-sm text-secondary"
                    style={{ cursor: "pointer" }}
                  >
                    <input
                      type="checkbox"
                      id="termsAccepted"
                      name="termsAccepted"
                      checked={formData.termsAccepted}
                      onChange={handleChange}
                      style={{ accentColor: "#F37022", marginTop: "4px" }}
                    />
                    <span>
                      I have read and accept the{" "}
                      <Link to="/term-of-use" className="font-semibold">
                        Terms &amp; Conditions
                      </Link>
                      ,{" "}
                      <Link to="/privacy-policy" className="font-semibold">
                        Privacy Policy
                      </Link>
                      , and{" "}
                      <Link to="/rbi-guidelines" className="font-semibold">
                        RBI Guidelines
                      </Link>
                      . I confirm my credit score meets standard eligibility and
                      authorize {COMPANY_CONFIG.legalEntityName} to perform
                      KYC/CIBIL verification and contact me via Call, SMS,
                      WhatsApp, or Email.
                    </span>
                  </label>
                  {errors.termsAccepted && (
                    <div className="field-error">
                      <AlertCircle size={14} />
                      <span>{errors.termsAccepted}</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-secondary w-full mt-6"
                  style={{
                    padding: "0.9rem",
                    fontSize: "1.05rem",
                    fontWeight: 700,
                  }}
                >
                  {loading ? (
                    "Submitting Enquiry..."
                  ) : (
                    <>
                      Submit Loan Enquiry <Send size={18} />
                    </>
                  )}
                </button>
              </form>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ApplyLoan;
