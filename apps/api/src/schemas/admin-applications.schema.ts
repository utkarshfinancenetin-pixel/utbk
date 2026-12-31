import { z } from 'zod';
import {
  APPLICATION_STATUSES,
  DOCUMENT_REVIEW_DECISIONS,
  DOCUMENT_STATUSES,
  NOTE_VISIBILITIES,
} from '@utkarsh/contracts';
import {
  createPaginationQuerySchema,
  nullableOptionalTrimmedString,
  optionalTrimmedString,
  uuidParamSchema,
} from './common.schema.js';

export const operationalApplicationIdParamSchema = {
  params: uuidParamSchema,
};

export const createInformationRequestSchema = {
  params: uuidParamSchema,
  body: z.object({
    requestType: z.string().trim().max(48).default('MISSING_INFORMATION'),
    messageToCustomer: z.string().trim().min(5).max(1000),
  }),
};

export const staffCreateInformationRequestSchema = {
  params: uuidParamSchema,
  body: z.object({
    requestType: z.string().trim().max(48).default('CLARIFICATION'),
    messageToCustomer: z.string().trim().min(5).max(1000),
  }),
};

export const listAdminApplicationsSchema = {
  query: z.object({
    status: z.enum(APPLICATION_STATUSES).optional(),
    productSlug: optionalTrimmedString(64),
    search: optionalTrimmedString(120),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const addApplicationReviewNoteSchema = {
  params: uuidParamSchema,
  body: z.object({
    visibility: z.enum(NOTE_VISIBILITIES).default('INTERNAL_ONLY'),
    body: z.string().trim().min(2).max(2000),
  }),
};

export const transitionApplicationSchema = {
  params: uuidParamSchema,
  body: z.object({
    toStatus: z.enum(APPLICATION_STATUSES),
    customerSafeNote: nullableOptionalTrimmedString(500),
    reason: z.string().trim().min(3).max(240),
    expectedVersion: z.number().int().min(1).optional(),
  }),
};

export const lenderHandoffSchema = {
  params: uuidParamSchema,
  body: z.object({
    lenderCode: z.string().trim().min(2).max(64),
    lenderName: z.string().trim().min(2).max(120),
  }),
};

export const listAdminDocumentsSchema = {
  query: z.object({
    status: z.enum(DOCUMENT_STATUSES).optional(),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const reviewDocumentSchema = {
  params: uuidParamSchema,
  body: z.object({
    decision: z.enum(DOCUMENT_REVIEW_DECISIONS),
    reasonSafe: nullableOptionalTrimmedString(240),
  }),
};
