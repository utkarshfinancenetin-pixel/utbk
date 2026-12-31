export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export const PAGINATION_DEFAULTS = {
  DEFAULT_LIMIT: 25,
  MAX_LIMIT: 100,
  DEFAULT_OFFSET: 0,
  CUSTOMER_DEFAULT_LIMIT: 20,
  CUSTOMER_MAX_LIMIT: 50,
  EXPORT_MAX_ROWS: 1000,
} as const;

export const AUTH_CONSTANTS = {
  ACCESS_TTL_SECONDS: 15 * 60,
  REFRESH_TTL_SECONDS: 7 * 24 * 60 * 60,
  OTP_TTL_SECONDS: 300,
  OTP_RESEND_COOLDOWN_MS: 20_000,
  OTP_MAX_ATTEMPTS: 5,
  STAFF_INVITE_TTL_HOURS: 48,
  PASSWORD_MIN_LENGTH: 8,
  STAFF_PASSWORD_MIN_LENGTH: 10,
  ADMIN_BOOTSTRAP_PASSWORD_MIN_LENGTH: 12,
} as const;

export const RATE_LIMIT_PRESETS = {
  AUTH: { keyPrefix: 'auth', max: 30, testMax: 250, windowSeconds: 60 },
  OTP: { keyPrefix: 'otp', max: 10, testMax: 50, windowSeconds: 60 },
  PUBLIC_ENQUIRY: { keyPrefix: 'public-enquiry', max: 20, windowSeconds: 60 },
  PUBLIC_GRIEVANCE: { keyPrefix: 'public-grievance', max: 10, windowSeconds: 60 },
} as const;

export const REGEX_PATTERNS = {
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  INDIAN_MOBILE_10: /^\d{10}$/,
  OTP_6_DIGITS: /^\d{6}$/,
  PINCODE_6_DIGITS: /^\d{6}$/,
  REQUEST_ID: /^[a-zA-Z0-9_-]{8,64}$/,
  SLUG: /^[a-z0-9-]+$/,
  ROLE_CODE: /^[A-Z0-9_]{3,40}$/,
  TIME_HH_MM: /^\d{2}:\d{2}$/,
  SHA256_HEX: /^[0-9a-f]{64}$/i,
} as const;

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'gu', 'mr'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const APPLICATION_STEP_KEYS = [
  'loan_request',
  'personal_contact',
  'address_geography',
  'employment_financial',
  'documents_verification',
  'review_consent',
] as const;
export type ApplicationStepKey = (typeof APPLICATION_STEP_KEYS)[number];

export const REQUIRED_APPLICATION_STEPS = [
  'loan_request',
  'personal_contact',
  'address_geography',
  'employment_financial',
] as const;

export const REQUIRED_COMPLETENESS_STEPS = [
  'loan_request',
  'personal_contact',
  'address_geography',
  'employment_financial',
  'review_consent',
] as const;

export const FORBIDDEN_APPLICATION_FIELDS = [
  'aadhaar',
  'rawAadhaar',
  'bankAccountNumber',
  'cvv',
  'pin',
  'bankingOtp',
] as const;

export const ALLOWED_DOCUMENT_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_REVIEW_DECISIONS = [
  'VERIFIED',
  'REJECTED',
  'REPLACEMENT_REQUIRED',
] as const;

export const TICKET_CATEGORIES = [
  'APPLICATION_STATUS',
  'DOCUMENT_GUIDANCE',
  'ACCESS_LOGIN',
  'PAYMENT_QUERY',
  'INCORRECT_DETAILS',
  'PRIVACY_CONSENT',
  'COMPLAINT',
  'OTHER',
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export const PRIORITY_SLA_HOURS = {
  URGENT: 4,
  HIGH: 12,
  MEDIUM: 24,
  LOW: 48,
} as const;
export const STAFF_REPLY_TARGET_STATUSES = [
  'IN_PROGRESS',
  'WAITING_FOR_CUSTOMER',
  'RESOLVED',
] as const;

export const CONSENT_PURPOSES = [
  'LEAD_CONTACT',
  'APPLICATION_SUBMISSION',
  'MARKETING_UPDATES',
] as const;

export const LEAD_SOURCES = ['WEBSITE', 'META_ADS', 'MANUAL', 'CSV_IMPORT'] as const;
export const LEAD_DISPOSITIONS = [
  'REACHED',
  'NOT_REACHED',
  'CALLBACK_REQUESTED',
  'NOT_INTERESTED',
  'OPT_OUT',
  'WRONG_NUMBER',
] as const;
export const LEAD_CLOSE_STATUSES = [
  'CLOSED_NOT_INTERESTED',
  'UNREACHABLE',
  'WITHDRAWN',
] as const;

export const ENQUIRY_KINDS = ['loan_application', 'contact_enquiry'] as const;
export const NOTE_VISIBILITIES = ['INTERNAL_ONLY', 'CUSTOMER_SAFE'] as const;

export const PRIVACY_REQUEST_TYPES = [
  'ACCESS',
  'CORRECTION',
  'ERASURE',
  'CONSENT_WITHDRAWAL',
] as const;
export const PRIVACY_REQUEST_STATUSES = [
  'SUBMITTED',
  'IN_REVIEW',
  'COMPLETED',
  'REJECTED',
] as const;
export const PRIVACY_PROCESS_STATUSES = [
  'IN_REVIEW',
  'COMPLETED',
  'REJECTED',
] as const;

export const COMMUNICATION_CHANNELS = ['SMS', 'EMAIL', 'WHATSAPP', 'IN_APP'] as const;
export const DELIVERY_STATUSES = [
  'QUEUED',
  'ACCEPTED',
  'DELIVERED',
  'BOUNCED',
  'FAILED',
] as const;
export const TEMPLATE_STATUSES = ['DRAFT', 'APPROVED', 'ARCHIVED'] as const;

export const EXPORT_TYPES = [
  'LEADS',
  'APPLICATIONS',
  'SUPPORT_TICKETS',
  'AUDIT_LOGS',
] as const;
export const EXPORT_FORMATS = ['CSV', 'JSON'] as const;

export const LENDER_OUTCOME_VALUES = ['APPROVED', 'DECLINED', 'OTHER'] as const;
export const INTEGRATION_MODES = [
  'MOCK',
  'SANDBOX',
  'MAILPIT',
  'DISABLED',
  'LIVE',
] as const;
export const PAYMENT_WEBHOOK_STATUSES = [
  'SUCCESS_VERIFIED',
  'FAILED',
  'REFUNDED',
] as const;

export const AUDIT_OUTCOMES = ['SUCCESS', 'DENIED', 'ERROR'] as const;

export const OTP_PURPOSES = [
  'LOGIN',
  'REGISTER',
  'VERIFY_CONTACT',
  'RECOVERY',
  'STEP_UP',
] as const;
export const VERIFY_OTP_PURPOSES = [
  'LOGIN',
  'REGISTER',
  'VERIFY_CONTACT',
  'RECOVERY',
] as const;

export const REFERENCE_PREFIXES = {
  LEAD: 'UTK-LEAD-',
  APPLICATION: 'UTK-APP-',
  TICKET: 'UTK-TKT-',
  PAYMENT: 'UTK-PAY-',
  RECEIPT: 'UTK-RCP-',
  PRIVACY: 'UTK-PRV-',
} as const;

export const PRODUCT_TITLE_TO_SLUG: Record<string, string> = {
  'msme loan': 'msme-loan',
  'personal loan': 'personal-loan',
  'home loan': 'home-loan',
  'business loan': 'business-loan',
  'loan against property': 'loan-against-property',
  'vehicle loan': 'car-loan',
  'vehicle & car loan': 'car-loan',
  'car loan': 'car-loan',
  'education loan': 'education-loan',
};

export const CSV_IMPORT_LIMITS = {
  MAX_ROWS: 500,
  MAX_TEXT_LENGTH: 500_000,
  MAX_FILENAME_LENGTH: 200,
} as const;
