import { z } from 'zod';
import {
  EXPORT_FORMATS,
  LENDER_OUTCOME_VALUES,
  PAGINATION_DEFAULTS,
  REGEX_PATTERNS,
  SUPPORTED_LANGUAGES,
} from '@utkarsh/contracts';

export const emptyToUndefined = (val: unknown) =>
  val === '' || val === null ? undefined : val;

export const emptyToNull = (val: unknown) => (val === '' ? null : val);

export const uuidSchema = z.string().uuid();
export const uuidParamSchema = z.object({ id: uuidSchema });

export function optionalTrimmedString(maxLen: number) {
  return z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(maxLen).optional()
  );
}

export const nullableOptionalEmailSchema = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
  z.string().trim().email().max(254).nullable().optional()
);

export function nullableOptionalTrimmedString(maxLen: number) {
  return z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().trim().max(maxLen).nullable().optional()
  );
}

export const booleanQuerySchema = z.preprocess((v) => {
  if (v === '' || v === undefined || v === null) return undefined;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const normalized = v.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return v;
}, z.boolean().optional());

export function intQuerySchema(min: number, max: number, fallback: number) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(min).max(max).default(fallback)
  );
}

export function createPaginationQuerySchema(
  defaultLimit: number = PAGINATION_DEFAULTS.DEFAULT_LIMIT,
  maxLimit: number = PAGINATION_DEFAULTS.MAX_LIMIT
) {
  return {
    limit: intQuerySchema(1, maxLimit, defaultLimit),
    offset: intQuerySchema(0, 1_000_000, PAGINATION_DEFAULTS.DEFAULT_OFFSET),
  };
}

export const optionalIsoDateSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid ISO date string' })
    .optional()
);

export const nullableIsoDateSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid ISO date string' })
    .nullable()
    .optional()
);

export const requiredIsoDateSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid ISO date string' });

export const otpCodeSchema = z.string().trim().regex(REGEX_PATTERNS.OTP_6_DIGITS, {
  message: 'Must be a 6-digit numeric code',
});

export const sha256HexSchema = z.string().trim().regex(REGEX_PATTERNS.SHA256_HEX, {
  message: 'Must be a 64-character SHA-256 hex digest',
});

export const nonEmptyPatchMessage = {
  message: 'At least one field must be provided for update',
} as const;

export const languageSchema = z.enum(SUPPORTED_LANGUAGES);
export const exportFormatSchema = z.enum(EXPORT_FORMATS);
export const lenderOutcomeValueSchema = z.enum(LENDER_OUTCOME_VALUES);
