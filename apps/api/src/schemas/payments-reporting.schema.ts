import { z } from 'zod';
import {
  EXPORT_TYPES,
  INTEGRATION_MODES,
  PAYMENT_STATUSES,
  REGEX_PATTERNS,
} from '@utkarsh/contracts';
import {
  booleanQuerySchema,
  createPaginationQuerySchema,
  exportFormatSchema,
  lenderOutcomeValueSchema,
  nonEmptyPatchMessage,
  nullableOptionalTrimmedString,
  optionalIsoDateSchema,
  optionalTrimmedString,
  uuidParamSchema,
  uuidSchema,
} from './common.schema.js';

export const customerReceiptIdParamSchema = {
  params: uuidParamSchema,
};

export const recordLenderOutcomeSchema = {
  params: uuidParamSchema,
  body: z.object({
    outcome: lenderOutcomeValueSchema,
    evidenceReference: z.string().trim().min(4).max(160),
    sanctionAmountPaise: z.number().int().min(1).nullable().optional(),
    remarksSafe: nullableOptionalTrimmedString(500),
  }),
};

export const listAdminPaymentsSchema = {
  query: z.object({
    status: z.enum(PAYMENT_STATUSES).optional(),
    search: optionalTrimmedString(100),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const createPaymentOrderSchema = {
  body: z.object({
    applicationId: uuidSchema,
    customerId: uuidSchema,
    category: z.string().trim().min(2).max(48),
    amountPaise: z.number().int().min(1),
    providerAccountRefMasked: z.string().trim().min(4).max(80),
    idempotencyKey: z.string().trim().min(6).max(160),
  }),
};

export const reconcilePaymentSchema = {
  params: uuidParamSchema,
  body: z.object({
    targetStatus: z.enum(PAYMENT_STATUSES),
    reason: z.string().trim().min(4).max(240),
    evidenceReference: z.string().trim().min(3).max(120),
  }),
};

export const listAdminCustomersSchema = {
  query: z.object({
    search: optionalTrimmedString(100),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const adminCustomerIdParamSchema = {
  params: uuidParamSchema,
};

export const adminDashboardQuerySchema = {
  query: z.object({
    from: optionalIsoDateSchema,
    to: optionalIsoDateSchema,
    stateCode: optionalTrimmedString(16),
    productSlug: optionalTrimmedString(64),
  }),
};

export const createReportExportSchema = {
  body: z.object({
    exportType: z.enum(EXPORT_TYPES),
    format: exportFormatSchema.default('CSV'),
    filters: z.record(z.string(), z.unknown()).optional(),
  }),
};

export const downloadReportExportSchema = {
  params: uuidParamSchema,
  query: z.object({
    raw: booleanQuerySchema,
  }),
};

export const createProductSchema = {
  body: z.object({
    slug: z
      .string()
      .trim()
      .transform((s) => s.toLowerCase())
      .refine((s) => s.length >= 3 && s.length <= 64 && REGEX_PATTERNS.SLUG.test(s), {
        message: 'Product slug must be 3-64 lowercase alphanumeric or hyphen characters',
      }),
    title: z.string().trim().min(3).max(120),
    categoryValue: z.string().trim().min(2).max(80),
    shortTag: z.string().trim().min(2).max(120),
    minAmountPaise: z.number().int().min(100_000),
    maxAmountPaise: z.number().int().min(100_000),
    minTenureMonths: z.number().int().min(1).max(480),
    maxTenureMonths: z.number().int().min(1).max(480),
    rateSummary: z.string().trim().max(80),
    aprSummary: z.string().trim().max(80),
    processingFeeSummary: z.string().trim().max(120),
    minCibilLabel: z.string().trim().max(80),
  }),
};

export const publishFormVersionSchema = {
  params: uuidParamSchema,
  body: z.object({
    stepsSchema: z.object({
      steps: z
        .array(
          z.object({
            key: z.string().min(1),
            title: z.string().min(1),
            required: z.boolean(),
          })
        )
        .min(1),
    }),
  }),
};

export const updateIntegrationConfigSchema = {
  params: z.object({
    provider: z.string().trim().min(2).max(48),
  }),
  body: z
    .object({
      isEnabled: z.boolean().optional(),
      mode: z.enum(INTEGRATION_MODES).optional(),
      nonSecretConfig: z.record(z.string(), z.unknown()).optional(),
    })
    .refine(
      (data) => Object.values(data).some((v) => v !== undefined),
      nonEmptyPatchMessage
    ),
};
