# Customer & Public Web Portal (`apps/web` — Port `5173`)

**Domain:** `https://www.utkarshfinance.net`  
**Local:** `http://localhost:5173`  
**Auth:** Isolated cookie session (`Mobile / Email OTP` default, or `Password`)  
**Login UI:** Full-screen navy→blue hero with warm orange `#EF8125` glow (`variant="customer"`)

---

## ✅ Already Covered (Done)

- **Preserved Public Website & SEO:** `/`, `/about-us`, `/loans`, `/loans/:loanType`, `/online-loan-apply`, `/apply`, `/thank-you`, `/lender-disclosures`, SEO redirects.
- **Dedicated Customer Auth:** `/auth/login` (OTP + Password, zero Staff MFA clutter), `/auth/register`, `/auth/verify`, `/auth/recover`.
- **Customer Portal Shell:** Separate `dist/` bundle (no Staff/Admin code included), mobile bottom nav, smooth `framer-motion` route transitions.
- **Dashboard & Applications:** `/customer/dashboard`, `/customer/applications`, `/customer/applications/new`.
- **Unified Multi-Step Wizard:** `/customer/applications/:id/edit/:step` (server autosave + optimistic locking `409`), `/summary`, `/track`.
- **Documents (Feature-Gated):** `/customer/documents` (safe default disabled until approved).
- **Payments & Receipts:** `/customer/payments` (verified records + `PrintableDocumentSlip` PDF/print renderer, no intermediary fee gating).
- **Support & Grievances:** `/customer/support`, `/customer/support/:ticketId` (create, reply, reopen; internal notes strictly hidden).
- **Profile, Consents & DPDP Privacy:** `/customer/profile`, `/customer/privacy` (view/revoke consents, submit privacy requests).
- **Notifications:** `/customer/notifications` (in-app inbox, mark read/all read).

---

## ⏳ Pending (To Build / Connect)

- [ ] **Live DLT SMS OTP & Verified Email:** Replace sandbox/Mailpit once production vendor credentials & SPF/DKIM/DMARC are ready.
- [ ] **Standalone Help & Grievance Page:** Dedicated page instead of redirecting `/help` and `/grievance` to `/contact-us`.
- [ ] **Multi-language (i18n):** Hindi (`hi`) first, then Gujarati (`gu`) / Marathi (`mr`) toggle.
- [ ] **Real India-Region S3 Document Upload:** Enable only after legal/partner approval (`FEATURE_SENSITIVE_DOCUMENTS=true`).
- [ ] **Public Copy & Disclosure Alignment:** Confirm legal entity role & update legacy marketing badges/counters.
- [ ] **Mobile Wizard Polish:** Offline/retry banner for flaky mobile connections + auto-scroll to first invalid field.

---

## 💡 Ideas & Future Enhancements

- **EMI & Eligibility Estimator (Educational):** Interactive sliders with `recharts` principal vs interest breakdown (clearly labeled illustrative, never an approval promise).
- **WhatsApp / Push Updates:** Optional opt-in status reminders after DLT/template approval.
- **Smart Draft Resume Card:** Prominent "Continue where you left off (Step X of 6)" banner with last-saved IST timestamp on the home/dashboard page.
- **WebP / AVIF Asset Optimization:** Compress hero/about PNG images (~1 MB combined → ~250 kB) + Vite chunk splitting to bring initial JS under 500 kB.
- **Document Checklist Pre-Flight:** Interactive checklist showing *why* each document is needed before starting Step 5.
- **CSAT Feedback:** Simple 1-click satisfaction rating after a support ticket is resolved.
- **PWA Install Prompt (Optional):** Lightweight manifest for public pages only (strictly never caching private `/customer/*` responses).
