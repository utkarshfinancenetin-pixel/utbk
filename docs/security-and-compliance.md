# Security, Privacy (DPDP) & RBI Digital Lending Compliance Controls

> **Disclaimer:** This technical control specification implements engineering safeguards for review by qualified legal/compliance counsel; it does not substitute for formal regulatory legal certification.

## 1. Regulatory & Role Safeguards (RBI Digital Lending Directions, 2025 Review Alignment)

- **No Fake Approvals or Receipts:** A public enquiry (`UTK-ENQ-*`) or customer application (`UTK-APP-*`) is strictly an application intake record—never an offer, sanction, or disbursement. Generic status updates cannot set `LENDER_*` statuses; only `POST /api/v1/admin/applications/:id/lender-outcomes` with an explicit `evidenceReference` and MFA can record an external lender decision.
- **Zero Intermediary Borrowing Fee:** `FEATURE_CUSTOMER_PAYMENT_COLLECTION` defaults to `false`. Customer payment screen displays explicit *"No payment due"* messaging and never gates form submission, tracking, withdrawal, or support access behind fees.
- **Direct Lender Flow & Immutability:** When authorized payments are enabled in sandbox/production, gateway webhook verification checks raw HMAC signature, exact `amount_paise`, and `currency = 'INR'`. Mismatches flag `RECONCILIATION_REQUIRED`. Operators cannot alter amounts or manually flip `FAILED -> SUCCESS_VERIFIED`.
- **Sensitive Borrower Data Minimization:** Unapproved sensitive fields (such as `rawAadhaar`, `bankAccountNumber`, `ifsc`, `cardNumber`, `cvv`, `otp`) are actively rejected by step payload validation (`400 BadInputError`). Local document uploads remain disabled (`FEATURE_SENSITIVE_DOCUMENTS=false`) in favor of `LENDER_MANAGED` readiness tracking until approved India-region vault storage is signed off.

## 2. Threat Model & OWASP Mitigations

- **Authentication & Sessions:** Password hashes use randomized-salt `scrypt`; OTP challenges use keyed HMAC (`OTP_PEPPER`) and atomic one-time consumption; JWTs + HttpOnly/SameSite=Lax session cookies validate active DB session revocation (`sessions.revoked_at`) on every request; refresh token replay revokes the entire `token_family_id`; staff/admin require TOTP MFA (`AES-256-GCM` encrypted secret at rest).
- **CSRF & Rate Limiting:** Double-submit `utk_csrf` header verified in constant time against hashed session CSRF token for all cookie-authenticated mutating calls. Redis atomic `INCR`/`EXPIRE` rate limiters protect OTP, auth login, public enquiry, and public grievance endpoints.
- **IDOR & Scope Enforcement:** Customer routes scope every query/mutation by `customer_id`; staff routes scope by `assigned_staff_id`; unassigned access returns `403`.
- **Internal Note Isolation:** `application_notes` (`INTERNAL_ONLY`) and `ticket_messages` (`INTERNAL_NOTE`) are filtered at SQL level AND in domain services, and `support.internal_note_added.v1` is handled by `internal-note-isolation-guard` in worker so internal notes never leave via notifications or email/SMS.
- **CSV / Spreadsheet Formula Injection:** `escapeCsvCell` in `@utkarsh/contracts` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'` on all exported CSV cells.

## 3. Data Privacy (DPDP) & Retention

- **Versioned Consents:** Explicit consent purposes (`LEAD_CONTACT`, `APPLICATION_SUBMISSION`, `MARKETING_UPDATES`) recorded in `consent_records` linked to `consent_versions` with IP/source timestamps.
- **Revocation & Suppression:** Revoking `MARKETING_UPDATES` or `LEAD_CONTACT` flips `customers.marketing_opt_in = false` and sets `leads.consent_opt_out = true` transactionally.
- **DPDP Rights Workflow:** Customers submit `ACCESS`, `CORRECTION`, `ERASURE`, and `CONSENT_WITHDRAWAL` requests (`UTK-PRV-YYYY-NNNNNN`), tracked and resolved with mandatory audit reasons by authorized admins (`privacy.manage`).
- **Retention Jobs:** `POST /api/v1/admin/settings/retention/run` cleans expired `otp_challenges` and expired `idempotency_keys` and logs results in `retention_jobs`.
