/**
 * Structured Product Catalog with RBI Digital Lending & Meta AI Compliance Disclosures
 * All representative numbers are mathematically verified reducing-balance calculations.
 */

export const LOAN_PRODUCTS = [
  {
    slug: "msme-loan",
    title: "MSME Loan",
    categoryValue: "MSME Loan",
    shortTag: "Udyam & Enterprise Finance",
    rateSummary: "11.00% – 21.00% p.a.",
    aprSummary: "12.10% – 23.50% APR",
    tenureSummary: "12 – 60 Months",
    amountSummary: "₹1,00,000 – ₹50,00,000",
    processingFee: "1.50% – 2.00% + 18% GST",
    minCibil: "650+ CIBIL / Good CMR",
    eligibilitySummary: "Age 23–65 yrs • Udyam & 2 Yr Vintage • 650+ CIBIL",
    homeDesc:
      "Tailored working capital, machinery, and expansion loans for Udyam-registered Micro, Small & Medium Enterprises with transparent KFS terms.",
    heroDesc:
      "Structured working capital, equipment purchase, and business expansion financing designed for Udyam-registered Micro, Small, and Medium Enterprises under RBI PSL and MSME norms.",
    benefits: [
      {
        title: "Aligned with RBI MSME & PSL Norms",
        detail:
          "Structured credit solutions supporting manufacturing, trading, and service enterprises with Udyam registration.",
      },
      {
        title: "Transparent Key Fact Statement (KFS)",
        detail:
          "Upfront disclosure of interest rate (11.00%–21.00% p.a.), APR, processing fee, GST, and exact EMI schedule before execution.",
      },
      {
        title: "Flexible Repayment (12–60 Months)",
        detail:
          "Monthly installment plans aligned to your business cash flow and seasonal revenue cycles.",
      },
      {
        title: "Working Capital & Equipment Support",
        detail:
          "Finance inventory restocking, machinery upgrades, GST working capital, or workshop expansion.",
      },
      {
        title: "Merit-Based Credit Underwriting",
        detail:
          "Evaluated on Udyam registration, GST/ITR filings, banking vintage, and a healthy CIBIL / credit bureau score (650+).",
      },
    ],
    eligibility: {
      ageAndEntity:
        "Proprietorships, Partnerships, LLPs, and Pvt. Ltd. MSMEs with active Udyam Registration; applicant age 23 to 65 years.",
      businessAndIncome:
        "Minimum 2 years of business vintage with verifiable bank statements, GST returns (if applicable), or latest ITR.",
      creditRequirement:
        "Minimum CIBIL score of 650+ (and clean CMR / credit bureau record) required. MSME loans are NOT offered for defaulted or low CIBIL profiles.",
      documents: [
        "Udyam Registration Certificate & Business Registration Proof",
        "Applicant PAN, Aadhaar & Current Address Proof",
        "Last 12 Months Business Bank Account Statements",
        "Last 2 Years ITR with Balance Sheet / Profit & Loss & GST Returns",
      ],
    },
    representativeExample: {
      loanAmount: "₹5,00,000",
      tenure: "36 Months",
      interestRate: "12.50% p.a.",
      processingFee: "₹10,000 (2.00%) + ₹1,800 GST = ₹11,800",
      monthlyEmi: "₹16,727",
      totalInterest: "₹1,02,172",
      totalPayable: "₹6,02,172",
      totalCostInclFees: "₹6,13,972",
      indicativeApr: "14.17% p.a.",
    },
  },
  {
    slug: "personal-loan",
    title: "Personal Loan",
    categoryValue: "Personal Loan",
    shortTag: "Salaried & Self-Employed",
    rateSummary: "10.49% – 24.00% p.a.",
    aprSummary: "11.60% – 26.50% APR",
    tenureSummary: "12 – 60 Months",
    amountSummary: "₹50,000 – ₹15,00,000",
    processingFee: "1.50% – 2.50% + 18% GST",
    minCibil: "675+ CIBIL Score",
    eligibilitySummary: "Age 21–60 yrs • Income ₹20K+/mo • 675+ CIBIL",
    homeDesc:
      "Unsecured personal finance for medical, wedding, travel, or household needs with transparent EMI schedules and CIBIL-based assessment.",
    heroDesc:
      "Structured personal loans for salaried and self-employed individuals with clear Key Fact Statement (KFS) disclosures and fixed monthly EMIs.",
    benefits: [
      {
        title: "Clear Interest & APR Bands",
        detail:
          "Reducing-balance interest rates between 10.49% and 24.00% p.a. depending on income stability and credit bureau profile.",
      },
      {
        title: "Manageable Tenure Options",
        detail:
          "Choose repayment tenures between 12 months and 60 months—no hidden balloon payments or sub-60-day terms.",
      },
      {
        title: "No Collateral Required",
        detail:
          "Unsecured personal credit assessed strictly on verified monthly income, employment record, and credit bureau score.",
      },
      {
        title: "Upfront Fee & KFS Disclosure",
        detail:
          "Processing fee (1.5%–2.5% + GST) is transparently shown in your sanction letter and never collected before approval.",
      },
      {
        title: "RBI Cooling-Off Protection",
        detail:
          "Includes a documented cooling-off / look-up window as governed by RBI Digital Lending Directions.",
      },
    ],
    eligibility: {
      ageAndEntity:
        "Indian resident aged 21 to 60 years (salaried) or up to 65 years (self-employed).",
      businessAndIncome:
        "Minimum net monthly salary/income of ₹20,000 credited to an active bank account with minimum 1 year of work/business continuity.",
      creditRequirement:
        "Minimum CIBIL / credit score of 675+ with clean repayment history. We do NOT provide personal loans on low or defaulted CIBIL scores.",
      documents: [
        "PAN Card & Aadhaar / Passport / Voter ID (KYC)",
        "Last 3 Months Salary Slips & 6 Months Bank Statement (Salaried)",
        "Last 2 Years ITR & 6 Months Bank Statement (Self-Employed)",
        "Employment ID / Address Verification Proof",
      ],
    },
    representativeExample: {
      loanAmount: "₹2,00,000",
      tenure: "24 Months",
      interestRate: "12.00% p.a.",
      processingFee: "₹4,000 (2.00%) + ₹720 GST = ₹4,720",
      monthlyEmi: "₹9,415",
      totalInterest: "₹25,960",
      totalPayable: "₹2,25,960",
      totalCostInclFees: "₹2,30,680",
      indicativeApr: "14.42% p.a.",
    },
  },
  {
    slug: "home-loan",
    title: "Home Loan",
    categoryValue: "Home Loan",
    shortTag: "Housing & Construction",
    rateSummary: "8.50% – 12.50% p.a.",
    aprSummary: "8.65% – 13.00% APR",
    tenureSummary: "36 – 360 Months",
    amountSummary: "₹5,00,000 – ₹3,00,00,000",
    processingFee: "0.50% – 1.00% + 18% GST",
    minCibil: "675+ CIBIL Score",
    eligibilitySummary: "Age 21–65 yrs • 2 Yr Income Continuity • 675+ CIBIL",
    homeDesc:
      "Affordable housing finance for home purchase, self-construction, or balance transfer with long tenure up to 30 years.",
    heroDesc:
      "Long-tenure housing finance for ready homes, under-construction residential properties, or plot-plus-construction with transparent legal and technical verification.",
    benefits: [
      {
        title: "Long Repayment Horizon",
        detail:
          "Repay comfortably over 3 to 30 years (36–360 months) to keep monthly EMIs affordable.",
      },
      {
        title: "Competitive Housing Rates",
        detail:
          "Interest rates starting from 8.50% p.a. subject to property valuation, legal title clarity, and CIBIL score.",
      },
      {
        title: "Balance Transfer & Top-Up",
        detail:
          "Transfer existing high-cost housing loans under transparent RBI-compliant foreclosure and transfer norms.",
      },
      {
        title: "Complete Legal & Valuation Clarity",
        detail:
          "Independent technical and legal title verification to safeguard your property investment.",
      },
      {
        title: "Zero Prepayment Penalty on Floating Retail Loans",
        detail:
          "In alignment with RBI guidelines for individual borrowers on floating-rate housing loans.",
      },
    ],
    eligibility: {
      ageAndEntity:
        "Salaried or self-employed Indian residents aged 21 to 65 years at loan maturity.",
      businessAndIncome:
        "Stable verifiable income with minimum 2 years of employment or business continuity.",
      creditRequirement:
        "Minimum CIBIL score of 675+ with clean EMI track record. Applications with low or defaulted CIBIL scores are ineligible.",
      documents: [
        "PAN, Aadhaar, & Residence Proof of Applicant & Co-Applicant",
        "Salary Slips / Form 16 / 2–3 Years ITR & Bank Statements",
        "Registered Sale Agreement, Title Deed & Approved Building Plan",
        "NOC from Builder / Housing Society",
      ],
    },
    representativeExample: {
      loanAmount: "₹20,00,000",
      tenure: "240 Months (20 Years)",
      interestRate: "8.75% p.a.",
      processingFee: "₹10,000 (0.50%) + ₹1,800 GST = ₹11,800",
      monthlyEmi: "₹17,674",
      totalInterest: "₹22,41,760",
      totalPayable: "₹42,41,760",
      totalCostInclFees: "₹42,53,560",
      indicativeApr: "8.83% p.a.",
    },
  },
  {
    slug: "business-loan",
    title: "Business Loan",
    categoryValue: "Business Loan",
    shortTag: "Commercial Expansion",
    rateSummary: "11.99% – 24.00% p.a.",
    aprSummary: "13.10% – 26.20% APR",
    tenureSummary: "12 – 60 Months",
    amountSummary: "₹1,00,000 – ₹75,00,000",
    processingFee: "1.50% – 2.50% + 18% GST",
    minCibil: "650+ CIBIL Score",
    eligibilitySummary: "Age 23–65 yrs • 2 Yr Business Vintage • 650+ CIBIL",
    homeDesc:
      "Structured term loans for business expansion, inventory procurement, and cash-flow management with transparent sanction terms.",
    heroDesc:
      "Unsecured and collateral-backed business term loans tailored for traders, service firms, and growing commercial enterprises.",
    benefits: [
      {
        title: "Growth & Working Capital Financing",
        detail:
          "Support inventory expansion, vendor payments, office upgrades, and seasonal business scaling.",
      },
      {
        title: "Structured Term Repayments",
        detail:
          "Fixed monthly EMIs over 12 to 60 months for predictable business budgeting.",
      },
      {
        title: "Transparent Cost & KFS",
        detail:
          "Every sanction includes a full Key Fact Statement detailing interest, APR, processing fees, and taxes.",
      },
      {
        title: "Dedicated Commercial Advisory",
        detail:
          "Guided documentation review from our Ahmedabad and Mainpuri support desks.",
      },
      {
        title: "Strict Underwriting Compliance",
        detail:
          "Evaluated on audited financials, banking turnover, and credit bureau score (650+).",
      },
    ],
    eligibility: {
      ageAndEntity:
        "Self-employed business owners, proprietors, partnerships, and private limited entities (age 23–65 years).",
      businessAndIncome:
        "Minimum 2 years of business operations with verifiable banking turnover and ITR filings.",
      creditRequirement:
        "Minimum CIBIL score of 650+ and clean commercial bureau history. No loans offered on low or defaulted CIBIL profiles.",
      documents: [
        "Business Registration (GST / Shop Act / Udyam / Incorporation Certificate)",
        "KYC of Proprietor / Partners / Directors (PAN & Aadhaar)",
        "Last 12 Months Current / OD Bank Account Statements",
        "Last 2 Years Audited ITR & Financial Statements",
      ],
    },
    representativeExample: {
      loanAmount: "₹5,00,000",
      tenure: "36 Months",
      interestRate: "13.00% p.a.",
      processingFee: "₹10,000 (2.00%) + ₹1,800 GST = ₹11,800",
      monthlyEmi: "₹16,847",
      totalInterest: "₹1,06,492",
      totalPayable: "₹6,06,492",
      totalCostInclFees: "₹6,18,292",
      indicativeApr: "14.68% p.a.",
    },
  },
  {
    slug: "loan-against-property",
    title: "Loan Against Property",
    categoryValue: "Loan Against Property",
    shortTag: "Mortgage Finance",
    rateSummary: "9.25% – 15.50% p.a.",
    aprSummary: "9.55% – 16.20% APR",
    tenureSummary: "24 – 180 Months",
    amountSummary: "₹5,00,000 – ₹2,50,00,000",
    processingFee: "1.00% – 1.50% + 18% GST",
    minCibil: "650+ CIBIL Score",
    eligibilitySummary: "Age 23–65 yrs • Marketable Property • 650+ CIBIL",
    homeDesc:
      "Unlock equity in residential or commercial real estate for long-term personal or business needs at secured mortgage rates.",
    heroDesc:
      "Secured mortgage financing against self-occupied, rented, or commercial property with clear valuation norms and long repayment tenure.",
    benefits: [
      {
        title: "Lower Secured Interest Rates",
        detail:
          "Collateral-backed rates starting from 9.25% p.a., significantly lower than unsecured credit.",
      },
      {
        title: "Extended Repayment Up to 15 Years",
        detail:
          "Tenure options from 24 to 180 months to keep monthly repayments comfortable.",
      },
      {
        title: "Clear LTV & Valuation Standards",
        detail:
          "Loan-to-Value (LTV) sanctioned strictly as per independent property valuation and RBI guidelines.",
      },
      {
        title: "Multi-Purpose Utilization",
        detail:
          "Use funds for legitimate business expansion, medical needs, education, or debt consolidation.",
      },
      {
        title: "Transparent Legal Verification",
        detail:
          "Complete upfront fee disclosure in KFS prior to property mortgage execution.",
      },
    ],
    eligibility: {
      ageAndEntity:
        "Salaried, self-employed professionals, or business owners aged 23 to 65 years owning marketable property.",
      businessAndIncome:
        "Verifiable repayment capacity through salary, ITR, or business cash flow.",
      creditRequirement:
        "Minimum CIBIL score of 650+ with clean existing debt obligations. Not eligible for defaulted/low CIBIL records.",
      documents: [
        "Applicant & Property Co-Owner KYC (PAN & Aadhaar)",
        "Complete Chain of Property Title Deeds & Approved Map",
        "Last 12 Months Bank Statements & 2 Years ITR / Salary Proofs",
        "Latest Property Tax Receipt & Encumbrance Certificate",
      ],
    },
    representativeExample: {
      loanAmount: "₹15,00,000",
      tenure: "120 Months (10 Years)",
      interestRate: "9.75% p.a.",
      processingFee: "₹15,000 (1.00%) + ₹2,700 GST = ₹17,700",
      monthlyEmi: "₹19,616",
      totalInterest: "₹8,53,920",
      totalPayable: "₹23,53,920",
      totalCostInclFees: "₹23,71,620",
      indicativeApr: "10.03% p.a.",
    },
  },
  {
    slug: "car-loan",
    title: "Vehicle & Car Loan",
    categoryValue: "Vehicle Loan",
    shortTag: "New & Commercial Vehicles",
    rateSummary: "8.85% – 16.50% p.a.",
    aprSummary: "9.30% – 17.40% APR",
    tenureSummary: "12 – 84 Months",
    amountSummary: "₹1,00,000 – ₹75,00,000",
    processingFee: "0.75% – 1.50% + 18% GST",
    minCibil: "650+ CIBIL Score",
    eligibilitySummary: "Age 21–65 yrs • Verifiable Income • 650+ CIBIL",
    homeDesc:
      "Auto finance for new passenger cars, pre-owned vehicles, and commercial transport with clear hypothecation and EMI terms.",
    heroDesc:
      "Transparent vehicle financing for personal cars and commercial transport vehicles with flexible tenures up to 7 years.",
    benefits: [
      {
        title: "New & Used Vehicle Options",
        detail:
          "Financing available for passenger cars, SUVs, and commercial vehicles subject to vehicle valuation.",
      },
      {
        title: "Flexible 1 to 7 Year Tenure",
        detail:
          "Choose repayment periods from 12 to 84 months with predictable fixed EMIs.",
      },
      {
        title: "Transparent Proforma & Insurance Terms",
        detail:
          "Clear breakup of ex-showroom funding, processing charges, and hypothecation documentation.",
      },
      {
        title: "No Advance Cash Collection",
        detail:
          "All sanction and disbursal transactions are routed exclusively via verified bank accounts.",
      },
      {
        title: "Credit Bureau Assessed Approval",
        detail:
          "Fair pricing based on down payment, income proof, and CIBIL score (650+).",
      },
    ],
    eligibility: {
      ageAndEntity:
        "Salaried individuals, self-employed professionals, or fleet operators aged 21 to 65 years.",
      businessAndIncome:
        "Stable monthly income or business cash flow supporting proposed EMI obligations.",
      creditRequirement:
        "Minimum CIBIL score of 650+ required. Loans are not offered for severely low or defaulted CIBIL histories.",
      documents: [
        "PAN, Aadhaar & Valid Driving License / Residence Proof",
        "Last 6 Months Bank Statement & Income Proof (Salary Slips / ITR)",
        "Dealer Proforma Invoice (New Vehicle) or RC & Valuation (Used Vehicle)",
      ],
    },
    representativeExample: {
      loanAmount: "₹6,00,000",
      tenure: "48 Months",
      interestRate: "9.50% p.a.",
      processingFee: "₹6,000 (1.00%) + ₹1,080 GST = ₹7,080",
      monthlyEmi: "₹15,074",
      totalInterest: "₹1,23,552",
      totalPayable: "₹7,23,552",
      totalCostInclFees: "₹7,30,632",
      indicativeApr: "10.13% p.a.",
    },
  },
  {
    slug: "education-loan",
    title: "Education Loan",
    categoryValue: "Education Loan",
    shortTag: "Higher Studies Support",
    rateSummary: "9.50% – 14.50% p.a.",
    aprSummary: "9.90% – 15.20% APR",
    tenureSummary: "12 – 120 Months",
    amountSummary: "₹1,00,000 – ₹50,00,000",
    processingFee: "0.50% – 1.00% + 18% GST",
    minCibil: "650+ Co-Applicant CIBIL",
    eligibilitySummary: "Confirmed Admission • Earning Co-Applicant • 650+ CIBIL",
    homeDesc:
      "Academic financing for recognized universities and technical programs in India and abroad with structured co-applicant support.",
    heroDesc:
      "Empowering students pursuing higher education in recognized Indian and international institutions with transparent tuition coverage and structured repayment terms.",
    benefits: [
      {
        title: "Covers Tuition & Academic Expenses",
        detail:
          "Direct disbursement to recognized university/college fee accounts as per verified admission letter.",
      },
      {
        title: "Structured Tenure Up to 10 Years",
        detail:
          "Repayment schedules ranging from 12 to 120 months with transparent moratorium terms where applicable.",
      },
      {
        title: "Parent / Guardian Co-Applicant Support",
        detail:
          "Assessed based on university admission credentials and co-applicant income & credit profile.",
      },
      {
        title: "Clear KFS & Interest Schedule",
        detail:
          "Zero ambiguity on interest accrual, processing fees, or repayment start dates.",
      },
      {
        title: "RBI & IBA Aligned Norms",
        detail:
          "Transparent processing without advance fees or misleading approval promises.",
      },
    ],
    eligibility: {
      ageAndEntity:
        "Indian national student (18+ years) with confirmed admission to a recognized university/college, along with earning co-applicant (parent/guardian).",
      businessAndIncome:
        "Co-applicant must demonstrate stable salaried or business income via bank statements/ITR.",
      creditRequirement:
        "Co-applicant must maintain a minimum CIBIL score of 650+ with clean repayment record. Not offered on defaulted credit profiles.",
      documents: [
        "Admission Offer Letter & Official Fee Structure from Institution",
        "Academic Marksheets & Entrance Exam Scorecard",
        "Student & Co-Applicant KYC (PAN, Aadhaar, Passport if abroad)",
        "Co-Applicant Income Proof (Salary Slips / 2 Years ITR & Bank Statements)",
      ],
    },
    representativeExample: {
      loanAmount: "₹5,00,000",
      tenure: "60 Months",
      interestRate: "10.00% p.a.",
      processingFee: "₹5,000 (1.00%) + ₹900 GST = ₹5,900",
      monthlyEmi: "₹10,624",
      totalInterest: "₹1,37,440",
      totalPayable: "₹6,37,440",
      totalCostInclFees: "₹6,43,340",
      indicativeApr: "10.52% p.a.",
    },
  },
];

export const LOAN_PRODUCTS_BY_SLUG = Object.fromEntries(
  LOAN_PRODUCTS.map((product) => [product.slug, product])
);
