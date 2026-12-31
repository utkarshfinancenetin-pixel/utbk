# External Provider Setup & Safe Feature-Flag Guide

Every external provider uses an adapter interface inside `@utkarsh/integrations` with deterministic sandbox doubles enabled by default in non-production environments. Never commit real credentials or `VITE_` secrets.

## 1. Feature Flags Summary (`.env.example`)

| Env Flag | Default | Requirement Before Enabling in Production |
|---|---|---|
| `FEATURE_SENSITIVE_DOCUMENTS` | `false` | Legal sign-off for India-region storage, encrypted S3/object bucket credentials, malware scanning pipeline, retention schedule |
| `FEATURE_LENDER_HANDOFF` | `false` | Executed DSA/LSP agreement with named regulated lender, verified API credentials (`LENDER_API_SECRET_REF`), borrower disclosure page updated |
| `FEATURE_CUSTOMER_PAYMENT_COLLECTION` | `false` | Legal & lender sign-off confirming RBI Digital Lending Directions 2025 compliance; direct regulated lender merchant account & verified `PAYMENT_WEBHOOK_SECRET_REF` |
| `FEATURE_REAL_SMS` | `false` | Registered DLT Principal Entity ID, approved `SMS_SENDER_ID`, approved DLT `SMS_TEMPLATE_ID_*`, provider API secret |
| `FEATURE_REAL_EMAIL` | `false` | Verified DNS SPF, DKIM, and DMARC on `utkarshfinance.net`, transactional SMTP/SES credentials, bounce webhook |

## 2. Sandbox Development Services (Docker Compose)

Run `corepack pnpm infra:up` (`infra/compose/docker-compose.yml`):
- **PostgreSQL 16:** `localhost:55432` (`utkarsh_finance` + `utkarsh_finance_test`)
- **Redis 7:** `localhost:56379` (rate limit counters & ephemeral queues)
- **Mailpit Sandbox:** SMTP on `localhost:11025`, Web UI at `http://localhost:18025`

## 3. Provider Contracts Implemented

- **SMS (`packages/integrations/src/communications.ts`):** `SmsProvider` (`MockSmsProvider` default). Supports `sendTemplate`, `sendTransactional`, `verifyWebhook`, `checkStatus`.
- **Email (`packages/integrations/src/communications.ts`):** `EmailProvider` (`MailpitEmailProvider` on port `11025` in local/sandbox; `MockEmailProvider` in isolated unit tests).
- **Meta Lead Ads (`packages/integrations/src/meta.ts`):** Constant-time `HMAC-SHA256` signature verification on `req.rawBody` (`x-hub-signature-256`), `GET /api/v1/webhooks/meta` hub verify challenge, `GraphMetaLeadAdsClient` with `SandboxMetaLeadAdsClient` fallback.
- **Document Vault & One-Way Sheets Mirror (`packages/integrations/src/storage-and-sheets.ts`):** `MockDocumentStorageProvider` + optional one-way append-only `GoogleSheetsMirrorAdapter` (PostgreSQL remains canonical source of truth).
- **Payment Gateway (`packages/integrations/src/payments.ts`):** `DisabledPaymentGatewayAdapter` default; `SandboxPaymentGatewayAdapter` validates `x-payment-signature` via `crypto.timingSafeEqual`.
- **Print / PDF Slip (`packages/ui/src/printSlip.tsx` + `ThankYou.jsx`):** Shared browser `@media print` card clearly labeled `"Application Submission Acknowledgement (Not a Sanction Letter)"` or `"Verified Payment Receipt (Not a Loan Sanction)"`.
