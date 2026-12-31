import React from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Target,
  TrendingUp,
  Award,
  Building2,
  FileCheck2,
  ArrowRight,
  MapPin,
  PhoneCall,
} from "lucide-react";
import { COMPANY_CONFIG } from "../data/companyConfig";

const About = () => {
  return (
    <div className="about-page">
      {/* Page Header */}
      <section className="page-header text-center">
        <div className="container">
          <span
            className="text-secondary font-semibold text-uppercase"
            style={{ letterSpacing: "1px" }}
          >
            {COMPANY_CONFIG.taglineHindi}
          </span>
          <h1 className="hero-title text-primary mt-2">
            About {COMPANY_CONFIG.brandName}
          </h1>
          <p className="hero-desc mx-auto" style={{ maxWidth: "680px" }}>
            Operated by <strong>{COMPANY_CONFIG.legalEntityName}</strong> (Govt.
            of India MSME Udyam Reg: {COMPANY_CONFIG.udyamNumber}), committed to
            transparent, RBI-guidelines-compliant financial assistance.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="section-padding">
        <div className="container">
          <div
            className="card p-6 md:p-12 mb-12"
            style={{
              borderTop: "3px solid var(--secondary-color)",
            }}
          >
            <h2 className="section-title text-center mb-8 text-primary">
              Enterprise Profile &amp; Fair Lending Commitment
            </h2>
            <div
              className="grid md-grid-2 gap-8 text-secondary"
              style={{ fontSize: "1.02rem", lineHeight: "1.8" }}
            >
              <div>
                <p>
                  <strong>{COMPANY_CONFIG.legalEntityName}</strong> (operating
                  under the brand <strong>{COMPANY_CONFIG.brandName}</strong>)
                  is a Government of India MSME-registered enterprise holding
                  Udyam Registration Number{" "}
                  <strong>{COMPANY_CONFIG.udyamNumber}</strong> (Micro
                  Enterprise under NIC Code 64300 — Financial Service
                  Activities).
                </p>
                <p>
                  Incorporated on{" "}
                  <strong>{COMPANY_CONFIG.incorporationDate}</strong> with
                  registered head office in{" "}
                  <strong>Mainpuri, Uttar Pradesh</strong> and operational
                  office in <strong>Maninagar, Ahmedabad, Gujarat</strong>, we
                  assist eligible individuals, salaried professionals, and
                  Udyam-registered MSMEs in accessing structured credit
                  products.
                </p>
              </div>
              <div>
                <p>
                  Guided by our core principle,{" "}
                  <em>&ldquo;{COMPANY_CONFIG.taglineEnglish}&rdquo;</em>, every
                  loan inquiry and sanction follows Reserve Bank of India (RBI)
                  Digital Lending Guidelines and Fair Practices Code—featuring
                  upfront Key Fact Statements (KFS), transparent Annual
                  Percentage Rate (APR) disclosures, and documented cooling-off
                  rights.
                </p>
                <p>
                  We adhere strictly to responsible credit underwriting:
                  mandatory KYC, income verification, and a healthy CIBIL /
                  credit bureau score (<strong>650+</strong>) are required.{" "}
                  <strong>
                    We do not offer loans on low or defaulted CIBIL scores and
                    never charge advance fees prior to sanction.
                  </strong>
                </p>
              </div>
            </div>
          </div>

          {/* Verified MSME & Regulatory Highlights */}
          <div className="grid md-grid-4 gap-6 mb-12">
            <div
              className="card text-center p-6"
              style={{ borderTop: "3px solid var(--primary-color)" }}
            >
              <Building2 size={38} className="text-secondary mx-auto mb-3" />
              <h4 className="text-primary mb-1">Udyam MSME</h4>
              <p className="text-sm text-secondary mb-0">
                Reg. No: {COMPANY_CONFIG.udyamNumber}
              </p>
            </div>
            <div
              className="card text-center p-6"
              style={{ borderTop: "3px solid var(--primary-color)" }}
            >
              <ShieldCheck size={38} className="text-secondary mx-auto mb-3" />
              <h4 className="text-primary mb-1">RBI Aligned</h4>
              <p className="text-sm text-secondary mb-0">
                Fair Practices &amp; Digital Lending Norms
              </p>
            </div>
            <div
              className="card text-center p-6"
              style={{ borderTop: "3px solid var(--primary-color)" }}
            >
              <FileCheck2 size={38} className="text-secondary mx-auto mb-3" />
              <h4 className="text-primary mb-1">650+ CIBIL</h4>
              <p className="text-sm text-secondary mb-0">
                Responsible Credit Bureau Assessment
              </p>
            </div>
            <div
              className="card text-center p-6"
              style={{ borderTop: "3px solid var(--primary-color)" }}
            >
              <MapPin size={38} className="text-secondary mx-auto mb-3" />
              <h4 className="text-primary mb-1">UP &amp; Gujarat</h4>
              <p className="text-sm text-secondary mb-0">
                Mainpuri Registered &amp; Ahmedabad Office
              </p>
            </div>
          </div>

          {/* Core Values */}
          <div className="text-center mb-12">
            <h6 className="text-secondary font-semibold mb-2 text-uppercase">
              What Drives Us
            </h6>
            <h2 className="section-title text-primary">Our Core Values</h2>
            <p className="max-w-2xl mx-auto text-secondary-text">
              The principles governing our transparent pricing, customer data
              privacy, and regulatory accountability.
            </p>
          </div>

          <div className="grid md-grid-4 gap-6 mb-12">
            <div
              className="card text-center p-6"
              style={{ borderTop: "4px solid #0A3871" }}
            >
              <ShieldCheck size={44} className="text-secondary mx-auto mb-4" />
              <h4 className="mb-2 text-primary">KFS &amp; APR Clarity</h4>
              <p className="text-sm text-secondary">
                Upfront disclosure of interest rates, APR, tenure (12–360
                months), and applicable charges with zero advance fees.
              </p>
            </div>
            <div
              className="card text-center p-6"
              style={{ borderTop: "4px solid #0A3871" }}
            >
              <Target size={44} className="text-secondary mx-auto mb-4" />
              <h4 className="mb-2 text-primary">Responsible Underwriting</h4>
              <p className="text-sm text-secondary">
                Fair credit decisions based on KYC, verified repayment capacity,
                and CIBIL bureau standing—no misleading promises.
              </p>
            </div>
            <div
              className="card text-center p-6"
              style={{ borderTop: "4px solid #0A3871" }}
            >
              <TrendingUp size={44} className="text-secondary mx-auto mb-4" />
              <h4 className="mb-2 text-primary">MSME Empowerment</h4>
              <p className="text-sm text-secondary">
                Dedicated guidance for Udyam-registered micro, small, and medium
                enterprises seeking compliant working capital.
              </p>
            </div>
            <div
              className="card text-center p-6"
              style={{ borderTop: "4px solid #0A3871" }}
            >
              <Award size={44} className="text-secondary mx-auto mb-4" />
              <h4 className="mb-2 text-primary">Dedicated Grievance Desk</h4>
              <p className="text-sm text-secondary">
                Structured redressal led by Grievance Officer{" "}
                {COMPANY_CONFIG.grievanceOfficer.name} with RBI escalation
                support.
              </p>
            </div>
          </div>

          {/* Call to action */}
          <div
            className="card text-center p-8 bg-light"
            style={{ border: "1px solid #CBD5E1", borderRadius: "14px" }}
          >
            <h3 className="text-primary mb-2">
              Need Loan Guidance or MSME Support?
            </h3>
            <p className="text-secondary mb-6 max-w-2xl mx-auto">
              Contact our official support desk at{" "}
              <strong>{COMPANY_CONFIG.phoneDisplay}</strong> or{" "}
              <strong>{COMPANY_CONFIG.email}</strong> ({COMPANY_CONFIG.workingHours}).
            </p>
            <div className="flex justify-center gap-4 flex-wrap">
              <Link to="/online-loan-apply" className="btn btn-secondary">
                Submit Loan Application <ArrowRight size={18} />
              </Link>
              <Link to="/rbi-guidelines" className="btn btn-outline">
                Read RBI Guidelines
              </Link>
              <a href={COMPANY_CONFIG.phoneTel} className="btn btn-outline">
                <PhoneCall size={16} /> Call {COMPANY_CONFIG.phoneDisplay}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;
