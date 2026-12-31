import { z } from 'zod';
import {
  AUDIT_OUTCOMES,
  CSV_IMPORT_LIMITS,
  LEAD_CLOSE_STATUSES,
  LEAD_SOURCES,
  LEAD_STATUSES,
} from '@utkarsh/contracts';
import {
  booleanQuerySchema,
  createPaginationQuerySchema,
  nullableOptionalEmailSchema,
  nullableOptionalTrimmedString,
  optionalTrimmedString,
  uuidParamSchema,
} from './common.schema.js';

export const listAdminLeadsSchema = {
  query: z.object({
    search: optionalTrimmedString(120),
    status: z.enum(LEAD_STATUSES).optional(),
    source: z.enum(LEAD_SOURCES).optional(),
    stateCode: optionalTrimmedString(16),
    productSlug: optionalTrimmedString(64),
    unassignedOnly: booleanQuerySchema,
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const createAdminLeadSchema = {
  body: z.object({
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(10).max(20),
    email: nullableOptionalEmailSchema,
    product: nullableOptionalTrimmedString(80),
    requestedAmountRupees: z.number().min(0).max(1_000_000_000).nullable().optional(),
    stateCode: nullableOptionalTrimmedString(16),
    city: nullableOptionalTrimmedString(100),
    consentContact: z.literal(true),
    consentMarketing: z.boolean().default(false),
  }),
};

export const leadIdParamSchema = {
  params: uuidParamSchema,
};

export const importLeadsCsvSchema = {
  body: z.object({
    filename: z
      .string()
      .trim()
      .min(1)
      .max(CSV_IMPORT_LIMITS.MAX_FILENAME_LENGTH)
      .default('leads-import.csv'),
    csvText: z.string().min(5).max(CSV_IMPORT_LIMITS.MAX_TEXT_LENGTH),
    dryRun: z.boolean().default(true),
  }),
};

export const closeLeadSchema = {
  params: uuidParamSchema,
  body: z.object({
    targetStatus: z.enum(LEAD_CLOSE_STATUSES),
    reason: z.string().trim().min(3).max(240),
    expectedVersion: z.number().int().min(1).optional(),
  }),
};

export const listAuditLogsSchema = {
  query: z.object({
    entityType: optionalTrimmedString(64),
    action: optionalTrimmedString(80),
    outcome: z.enum(AUDIT_OUTCOMES).optional(),
    ...createPaginationQuerySchema(30, 100),
  }),
};
