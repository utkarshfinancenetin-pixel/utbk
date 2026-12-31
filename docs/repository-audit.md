# Utkarsh Finance — Repository Audit & Inventory

**Audit Date:** 2026-12-28 (Asia/Kolkata)  
**Repository:** `utkarshfinancenetin-pixel/utbk` (branch `main` @ `1ef4227`)  
**Audited Working Directory:** `/Users/tutree/Desktop/Bank/Utkarsh Finance`

---

## 1. Current Stack & Tooling Inventory

| Area | Current Implementation | Status |
|---|---|---|
| Frontend Framework | React `19.2.7`, React DOM `19.2.7`, React Router DOM `7.18.2` | Working |
| Build & Bundler | Vite `8.1.1` (`@vitejs/plugin-react` `6.0.3`), SPA rewrite via `vercel.json` | Working |
| Icons & Validation | `lucide-react` `1.27.0`, `react-icons` `5.7.0`, `validator` `13.15.35`, `zod` `4.6.7` | Working |
| Linting | `oxlint` `1.71.0` (`.oxlintrc.json`) — baseline passes with 0 errors, 7 warnings (`google-apps-script.js` unused globals + 2 regex escapes in `src/utils/validation.js`) | Working (warnings to clean) |
| Node / Package Manager | Node `v22.14.0`, npm `10.9.2` (`package-lock.json`), Corepack `0.31.0` (`pnpm@9.15.9` verified) | Working |
| Backend / Worker / DB | None in repo; Google Apps Script (`google-apps-script.js`) acts as browser-direct webhook sink | Missing (to build) |
| Automated Tests | None (no unit, integration, or E2E test suite present) | Missing (to build) |
| Local Infra | Docker `28.0.1` + Docker Compose `v2.33.1`, local Redis `7.2.8` binary, local PostgreSQL 13 binary | Available locally |

---

## 2. Public URL & Route Inventory

All existing public URLs in `src/App.jsx` and `src/pages/LoanDetails.jsx` must remain reachable:

| Path | Component / Behavior | Preservation Strategy |
|---|---|---|
| `/` | `Home` (hero, quick EMI estimator, about snippet, 7 loan products, why choose us, customer reviews, CTA) | Preserve verbatim at `/` |
| `/about-us` | `About` (MSME Udyam `UDYAM-UP-53-0047690`, Mainpuri & Ahmedabad offices, core values) | Preserve at `/about-us`; alias `/about` |
| `/online-loan-apply` | `ApplyLoan` (`?loan=...` query preselection, validated enquiry form, redirects to `/thank-you`) | Preserve at `/online-loan-apply`; alias `/apply` |
| `/thank-you` | `ThankYou` (in-memory navigation state slip, reference ID copy, `@media print` printable acknowledgement) | Preserve at `/thank-you` + integrate into print/PDF module |
| `/msme-loan`, `/personal-loan`, `/home-loan`, `/business-loan`, `/loan-against-property`, `/car-loan`, `/education-loan` | `LoanDetails` (product metrics, benefits, eligibility, CIBIL policy, required docs, representative cost example) | Preserve at `/:slug` AND `/loans/:slug`; add `/loans` index |
| `/emi-calculator` | `LoanDetails` full interactive reducing-balance EMI & processing fee + GST calculator | Preserve at `/emi-calculator` |
| `/contact-us` | `LoanDetails` office details, Grievance Officer (`Prateek Sagar`), contact form + Meta Pixel `Lead` event | Preserve at `/contact-us`; alias `/contact`, `/help`, `/grievance` |
| `/privacy-policy`, `/term-of-use`, `/terms-and-conditions`, `/cookie-policy`, `/rbi-guidelines` | `PolicyPages` (Terms, RBI Guidelines & FPC, DPDP 2023 Privacy, Cookie Policy) | Preserve exact slugs; alias `/privacy`, `/terms`, add `/lender-disclosures` |

> **Routing Conflict Identified:** `src/App.jsx` currently registers `<Route path="/:loanType" element={<LoanDetails />} />` as a single-segment catch-all. When migrating to a single multi-portal SPA, explicit public routes, `/auth/*`, `/customer/*`, `/staff/*`, `/admin/*`, and `/loans/:slug` must take precedence cleanly, and unknown slugs must continue rendering the friendly 404 fallback.

---

## 3. Assets, Branding & Print/PDF Inventory

| Asset / Module | Location | Notes |
|---|---|---|
| Primary Brand Tokens | `src/index.css` | Corporate Deep Blue `#0A3871` (`hover: #07264D`, `light: #EBF3FA`), Utkarsh Orange `#F37022` (`hover: #D45B12`, `light: #FFF2EB`), Gold `#FFAA00`, Font `Open Sans` |
| Brand Vector & Favicons | `src/assets/logo.svg`, `public/favicon.svg`, `public/favicon.png`, `public/icons.svg` | Preserve intact |
| Brand Asset Pack | `brand-assets/` (9 PNG variants: favicons & logos on blue/light/white/transparent) | Preserve intact |
| Marketing Illustrations | `src/assets/hero-loan.png`, `src/assets/about-trust.png`, `src/assets/logo.png`, `src/assets/hero.png` | Preserve intact |
| Print / PDF Slip | `src/pages/ThankYou.jsx` + `@media print` in `src/pages/ApplyLoan.css` | Hides `header, footer, nav, .page-header, .receipt-actions-row, .copy-id-btn` and prints clean formatted acknowledgement slip; extract reusable renderer into `packages/ui` while keeping `/thank-you` print identical |

---

## 4. Existing Integrations & Environment Variables

| Integration | Current Mechanism | Audit Status | Migration Action |
|---|---|---|---|
| Google Sheets (`google-apps-script.js`, `src/services/sheetService.js`, `src/config/sheetConfig.js`) | Browser `fetch(..., { mode: 'no-cors' })` directly to Google Apps Script Web App URL (also has hardcoded fallback URL in `sheetConfig.js`) | Working but fragile (`no-cors` hides errors, no DB source of truth, client-generated `UTK-XXXXXX` IDs) | Make **PostgreSQL** canonical source of truth via `POST /api/v1/public/enquiries`; move optional one-way Google Sheets sync into backend `integrations` adapter triggered asynchronously by worker after DB commit |
| Meta Pixel (`index.html`, `src/pages/LoanDetails.jsx`) | `facebook-domain-verification` meta tag + `fbq('init', '...')` + `fbq('track', 'PageView')` + `fbq('track', 'Lead')` on contact submit | Working | Preserve Meta domain verification and Pixel in `apps/web/index.html`; add server-side Meta Lead Ads webhook (`GET/POST /api/v1/webhooks/meta`) with HMAC-SHA256 verification and async lead retrieval |
| `.env` | Contains `VITE_GOOGLE_SHEET_URL` only (credential/URL value redacted) | Present, gitignored | Keep `.env` untracked; move server-only URLs/secrets out of `VITE_*` client bundle |

---

## 5. Compliance, Security & Launch-Blocker Findings

1. **Regulatory Claim Discrepancy (Launch Blocker — Business Confirmation Required):**
   - `Navbar.jsx` (`line 63`) displays `"RBI Registered Financial Institution"` and `Home.jsx` displays `"RBI Regulated Finance Institution"`, `"Instant Loan Approval"`, `"10,000+ Customers"`, `"₹2,000+ Cr Total Loan Disbursed"`, and `"10+ Branches Across 5 States"`.
   - Meanwhile, `companyConfig.js` and `PolicyPages.jsx` describe **Utkarsh Finance Service** as a Proprietary Micro Enterprise (`UDYAM-UP-53-0047690`, NIC `64300`, incorporated `15 Nov 2026`) operating in alignment with RBI Digital Lending Guidelines and stating it does not guarantee instant approvals.
   - **Action:** Preserve existing public homepage copy during initial migration (per prompt instruction to retain existing website & branding) while surfacing this discrepancy prominently in the **Launch Blocker List** for owner/legal sign-off before production go-live. In all new portals, APIs, and workflows, strictly represent Utkarsh as loan enquiry/facilitation unless verified RBI registration/lender agreement is provided.
2. **Hardcoded Fallback URL in Frontend (`src/config/sheetConfig.js`):** Remove client-side direct reliance once API proxy/endpoint is active (keep optional fallback/compat toggle documented).
3. **Client-Generated Application IDs (`ApplyLoan.jsx`):** `UTK-XXXXXX` random 6-digit client IDs risk collisions; replace with server-generated atomic sequential references (`UTK-APP-YYYY-000001` / `UTK-ENQ-YYYY-000001`) backed by PostgreSQL sequences.
4. **No Auth, RBAC, Audit, Storage, Payment, or Support Infrastructure:** All backend capabilities, PostgreSQL schema, Redis/BullMQ worker, and portals must be built from scratch with strict security and default-disabled feature flags (`FEATURE_SENSITIVE_DOCUMENTS=false`, `FEATURE_LENDER_HANDOFF=false`, `FEATURE_CUSTOMER_PAYMENT_COLLECTION=false`, `FEATURE_REAL_SMS=false`, `FEATURE_REAL_EMAIL=false`).
