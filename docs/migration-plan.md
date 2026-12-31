# Utkarsh Finance — Migration & Compatibility Plan

## 1. Existing Repo to Monorepo Migration Sequence

1. **Preserve Baseline:** Work on local branch `feat/utkarsh-crm-platform` created from `main` (`1ef4227`). Do not discard or overwrite existing copy, SEO tags, Meta Pixel snippet, brand assets, or print styles.
2. **Phase A — Workspace & Shared Packages:**
   - Create root `pnpm-workspace.yaml`, `turbo.json`, updated root `package.json`, `.env.example`, and `infra/compose/docker-compose.yml` (PostgreSQL 16, Redis 7, Mailpit).
   - Create `packages/config`, `packages/contracts`, `packages/ui`, `packages/domain`, `packages/db`, `packages/integrations`, `packages/testing`.
3. **Phase B — Frontend App Migration (`apps/web`):**
   - Move `index.html`, `vite.config.js`, `public/`, `src/` into `apps/web/` cleanly.
   - Keep `brand-assets/` and `google-apps-script.js` at repo root (plus update `vercel.json` or keep root build proxy script `pnpm --filter @utkarsh/web build` so existing deploy commands continue working).
   - Refactor `apps/web/src/App.jsx` so every existing public URL renders identically inside `PublicLayout`, while `/auth/*`, `/customer/*`, `/staff/*`, and `/admin/*` lazy-load in dedicated layouts.
   - Move `ApplyLoan` and `ContactUs` submission path to `POST /api/v1/public/enquiries` and `POST /api/v1/public/grievances` (with graceful local/API handling and optional server-side one-way Google Sheets export adapter).
   - Extract `ThankYou.jsx` print/PDF acknowledgement layout into reusable `packages/ui` receipt/slip component preserving exact `@media print` appearance.
4. **Phase C — API & Worker Apps (`apps/api`, `apps/worker`):**
   - Initialize Express `/api/v1` transport, middleware stack, health endpoints, and worker outbox relay + BullMQ consumers.

## 2. Database & Legacy Data Migration Strategy

- **Existing Data Store:** Currently there is no PostgreSQL database—only Google Sheets (`Loan Applications` and `Contact Enquiries` tabs populated via `google-apps-script.js`).
- **PostgreSQL as Source of Truth:** All new website enquiries, Meta leads, applications, and support requests write directly to PostgreSQL inside ACID transactions.
- **Google Sheets One-Way Sync & Optional Import:**
  - Any historical rows exported from Google Sheets as CSV can be imported idempotently via `POST /api/v1/admin/leads/imports` (preview, dry-run validation, `(source, source_external_id)` deduplication, zero mass notifications on historical import).
  - Outbound one-way sync to `GOOGLE_SHEET_WEB_APP_URL` (if configured) runs asynchronously in `apps/worker` as a non-authoritative mirror consumer after PostgreSQL commit.

## 3. URL Preservation & Rollback Strategy

- **URLs Preserved 100%:** `/`, `/about-us`, `/online-loan-apply`, `/thank-you`, `/msme-loan`, `/personal-loan`, `/home-loan`, `/business-loan`, `/loan-against-property`, `/car-loan`, `/education-loan`, `/emi-calculator`, `/contact-us`, `/privacy-policy`, `/term-of-use`, `/terms-and-conditions`, `/cookie-policy`, `/rbi-guidelines`.
- **Canonical New Aliases Added:** `/about`, `/loans`, `/loans/:slug`, `/apply`, `/contact`, `/help`, `/grievance`, `/privacy`, `/terms`, `/lender-disclosures`.
- **Zero-Downtime & Rollback:**
  - All database migrations are additive forward SQL migrations (`packages/db/migrations/NNNN_*.sql`). Never perform destructive drops without prior deprecation release.
  - Feature flags (`FEATURE_SENSITIVE_DOCUMENTS`, `FEATURE_LENDER_HANDOFF`, `FEATURE_CUSTOMER_PAYMENT_COLLECTION`, `FEATURE_REAL_SMS`, `FEATURE_REAL_EMAIL`) default to `false` so restricted flows stay disabled until validated and legally signed off.
  - If an API/portal deployment regresses, public static routes can revert to `apps/web` static build while API/worker containers roll back cleanly without breaking additive DB columns.
