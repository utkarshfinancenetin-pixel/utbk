import React from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  FileCheck2,
  Building2,
} from "lucide-react";
import logoSvg from "../assets/logo.svg";
import { COMPANY_CONFIG } from "../data/companyConfig";
import "./Footer.css";

const Footer = () => {
  return (
    <footer className="footer">
      <div className="container">
        {/* Trust & Compliance Highlight Banner */}
        <div className="footer-trust-banner">
          <div className="trust-item">
            <Building2 size={28} className="trust-icon" />
            <div>
              <strong>Udyam MSME Registered</strong>
              <p>
                {COMPANY_CONFIG.udyamNumber} ({COMPANY_CONFIG.legalEntityName})
              </p>
            </div>
          </div>
          <div className="trust-item">
            <ShieldCheck size={28} className="trust-icon" />
            <div>
              <strong>RBI Guidelines Compliant</strong>
              <p>Transparent KFS, APR &amp; CIBIL-assessed lending</p>
            </div>
          </div>
          <div className="trust-item">
            <Phone size={28} className="trust-icon" />
            <div>
              <strong>Inquiry &amp; Help Desk</strong>
              <p>
                <a href={COMPANY_CONFIG.phoneTel} style={{ color: "inherit" }}>
                  {COMPANY_CONFIG.phoneDisplay}
                </a>{" "}
                &bull;{" "}
                <a href={COMPANY_CONFIG.emailMailto} style={{ color: "inherit" }}>
                  {COMPANY_CONFIG.email}
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="footer-grid">
          {/* Company Info */}
          <div className="footer-col company-col">
            <Link to="/" className="footer-logo">
              <img
                src={logoSvg}
                alt="Utkarsh Finance Logo"
                className="footer-logo-img"
              />
            </Link>
            <p className="footer-tagline">
              <strong>{COMPANY_CONFIG.taglineHindi}</strong>
            </p>
            <p className="footer-desc">
              Operated by <strong>{COMPANY_CONFIG.legalEntityName}</strong>{" "}
              (Govt. of India MSME Reg: {COMPANY_CONFIG.udyamNumber}). We
              facilitate transparent retail, housing, and MSME financial
              solutions aligned with RBI Digital Lending Guidelines and Fair
              Practices Code.
            </p>
            <div className="compliance-badges-row">
              <span className="footer-compliance-pill">
                <FileCheck2 size={14} /> Udyam: {COMPANY_CONFIG.udyamNumber}
              </span>
              <span className="footer-compliance-pill">
                <ShieldCheck size={14} /> Min. CIBIL 650+ Required
              </span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="footer-col">
            <h4>Quick Links</h4>
            <ul className="footer-links">
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/about-us">About Us</Link>
              </li>
              <li>
                <Link to="/emi-calculator">EMI Calculator</Link>
              </li>
              <li>
                <Link to="/online-loan-apply">Apply For Loan</Link>
              </li>
              <li>
                <Link to="/rbi-guidelines">RBI Guidelines &amp; FPC</Link>
              </li>
              <li>
                <Link to="/lender-disclosures">Lender Disclosures</Link>
              </li>
              <li>
                <Link to="/auth/login">Customer &amp; Staff Portal</Link>
              </li>
              <li>
                <Link to="/contact-us">Inquiry &amp; Grievance Desk</Link>
              </li>
            </ul>
          </div>

          {/* Loan Services */}
          <div className="footer-col">
            <h4>Loan Solutions</h4>
            <ul className="footer-links">
              <li>
                <Link to="/msme-loan">MSME Loan (Udyam)</Link>
              </li>
              <li>
                <Link to="/personal-loan">Personal Loan</Link>
              </li>
              <li>
                <Link to="/home-loan">Home Loan</Link>
              </li>
              <li>
                <Link to="/business-loan">Business Loan</Link>
              </li>
              <li>
                <Link to="/loan-against-property">Loan Against Property</Link>
              </li>
              <li>
                <Link to="/education-loan">Education Loan</Link>
              </li>
              <li>
                <Link to="/car-loan">Vehicle &amp; Car Loan</Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="footer-col contact-col">
            <h4>Registered &amp; Support Offices</h4>
            <ul className="footer-contact">
              <li>
                <MapPin size={20} className="contact-icon flex-shrink-0" />
                <div>
                  <strong style={{ color: "#FFFFFF", display: "block" }}>
                    Registered Office:
                  </strong>
                  <span>{COMPANY_CONFIG.registeredOffice.full}</span>
                </div>
              </li>
              <li>
                <MapPin size={20} className="contact-icon flex-shrink-0" />
                <div>
                  <strong style={{ color: "#FFFFFF", display: "block" }}>
                    Operations Office:
                  </strong>
                  <span>{COMPANY_CONFIG.branchOffice.full}</span>
                </div>
              </li>
              <li>
                <Mail size={18} className="contact-icon flex-shrink-0" />
                <div>
                  <a href={COMPANY_CONFIG.emailMailto}>
                    {COMPANY_CONFIG.email}
                  </a>
                </div>
              </li>
              <li>
                <Phone size={18} className="contact-icon flex-shrink-0" />
                <div>
                  <a href={COMPANY_CONFIG.phoneTel}>
                    {COMPANY_CONFIG.phoneDisplay}
                  </a>
                  <span
                    style={{
                      display: "block",
                      fontSize: "0.78rem",
                      color: "#94A3B8",
                    }}
                  >
                    {COMPANY_CONFIG.workingHours}
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-disclaimer">
          <p>
            <strong>Regulatory &amp; Fair Lending Disclosure:</strong>{" "}
            {COMPANY_CONFIG.brandName} is operated by{" "}
            <strong>{COMPANY_CONFIG.legalEntityName}</strong> (Proprietary MSME
            Micro Enterprise, Udyam Reg. No.:{" "}
            <strong>{COMPANY_CONFIG.udyamNumber}</strong>, NIC Code 64300).
            Typical repayment tenures range from{" "}
            <strong>12 to 360 months</strong> (minimum 12 months) with
            indicative interest rates from{" "}
            <strong>8.50% to 24.00% p.a.</strong> (indicative APR{" "}
            <strong>8.83% to 26.50%</strong>) and processing fees of{" "}
            <strong>0.50% – 2.50% + 18% GST</strong>. All loans are processed
            in strict adherence to Reserve Bank of India (RBI) Digital Lending
            Guidelines and Fair Practices Code and are subject to full KYC,
            income verification, and CIBIL / credit bureau assessment (minimum{" "}
            <strong>650+ CIBIL score</strong>).{" "}
            <strong>
              We do NOT offer loans on low or defaulted CIBIL scores and do not
              guarantee approval.
            </strong>{" "}
            We never ask for advance fees, deposits, UPI transfers, or OTPs
            before loan sanction. Grievance Redressal Officer:{" "}
            <strong>{COMPANY_CONFIG.grievanceOfficer.name}</strong> (
            {COMPANY_CONFIG.grievanceOfficer.email} |{" "}
            {COMPANY_CONFIG.grievanceOfficer.phoneDisplay}).
          </p>
        </div>

        <div className="footer-bottom">
          <p>
            &copy; {new Date().getFullYear()} {COMPANY_CONFIG.legalEntityName} (
            {COMPANY_CONFIG.brandName}). All Rights Reserved.
          </p>
          <ul className="bottom-links">
            <li>
              <Link to="/term-of-use">Terms &amp; Conditions</Link>
            </li>
            <li>
              <Link to="/privacy-policy">Privacy Policy</Link>
            </li>
            <li>
              <Link to="/cookie-policy">Cookie Policy</Link>
            </li>
            <li>
              <Link to="/rbi-guidelines">RBI Guidelines</Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
