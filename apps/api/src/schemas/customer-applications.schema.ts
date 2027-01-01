import { z } from 'zod';
import {
  ALLOWED_DOCUMENT_MIMES,
  APPLICATION_STEP_KEYS,
  MAX_DOCUMENT_BYTES,
  PAGINATION_DEFAULTS,
} from '@utkarsh/contracts';
import {
  createPaginationQuerySchema,
  sha256HexSchema,
  uuidParamSchema,
  uuidSchema,
} from './common.schema.js';

export const listCustomerApplicationsSchema = {
  query: z.object({
    ...createPaginationQuerySchema(
      PAGINATION_DEFAULTS.CUSTOMER_DEFAULT_LIMIT,
      PAGINATION_DEFAULTS.CUSTOMER_MAX_LIMIT
    ),
  }),
};

export const createCustomerApplicationSchema = {
  body: z.object({
    productSlug: z.string().trim().min(2).max(64),
    requestedAmountRupees: z.number().min(10_000).max(500_000_000),
    requestedTenureMonths: z.number().int().min(12).max(360).nullable().optional(),
    leadId: uuidSchema.nullable().optional(),
  }),
};

export const customerApplicationIdParamSchema = {
  params: uuidParamSchema,
};

export const saveApplicationStepSchema = {
  params: z.object({
    id: uuidSchema,
    stepKey: z.enum(APPLICATION_STEP_KEYS),
  }),
  body: z.object({
    expectedVersion: z.number().int().min(1),
    isComplete: z.boolean().default(true),
    payload: z.record(z.string(), z.unknown()),
  }),
};

export const submitApplicationSchema = {
  params: uuidParamSchema,
  body: z.object({
    expectedVersion: z.number().int().min(1),
    consentAccepted: z.literal(true),
    marketingOptIn: z.boolean().default(false),
  }),
};

export const withdrawApplicationSchema = {
  params: uuidParamSchema,
  body: z.object({
    reason: z.string().trim().min(3).max(240),
  }),
};

export const respondInfoRequestSchema = {
  params: uuidParamSchema,
  body: z.object({
    infoRequestId: uuidSchema,
    responseText: z.string().trim().min(2).max(1000),
  }),
};

export const createDocumentUploadIntentSchema = {
  params: uuidParamSchema,
  body: z.object({
    requirementCode: z.string().trim().max(64),
    documentCategory: z.string().trim().max(64),
    originalFileName: z.string().trim().max(255),
    mimeType: z.enum(ALLOWED_DOCUMENT_MIMES),
  }),
};

export const confirmDocumentUploadSchema = {
  params: z.object({
    id: uuidSchema,
    docId: uuidSchema,
  }),
  body: z.object({
    byteSize: z.number().int().min(1).max(MAX_DOCUMENT_BYTES),
    sha256Checksum: sha256HexSchema,
  }),
};

export const uploadCustomerDocumentSchema = {
  params: uuidParamSchema,
  body: z.object({
    requirementCode: z.string().trim().min(2).max(64),
    documentCategory: z.string().trim().min(2).max(64),
    originalFileName: z.string().trim().min(1).max(255),
    mimeType: z.enum(ALLOWED_DOCUMENT_MIMES),
    contentBase64: z.string().min(4).max(10_000_000),
  }),
};

export const customerDocumentIdParamSchema = {
  params: z.object({
    id: uuidSchema,
    docId: uuidSchema,
  }),
};

export const saveBankDetailsSchema = {
  params: uuidParamSchema,
  body: z.object({
    accountHolderName: z.string().trim().min(2).max(120),
    accountNumber: z.string().trim().regex(/^\d{6,20}$/, 'Account number must be 6 to 20 digits'),
    ifscCode: z.string().trim().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/i, 'Enter a valid 11-character IFSC code'),
    bankName: z.string().trim().min(2).max(120),
    branchName: z.string().trim().min(2).max(160),
    accountType: z.enum(['SAVINGS', 'CURRENT', 'OTHER']).default('SAVINGS'),
  }),
};
