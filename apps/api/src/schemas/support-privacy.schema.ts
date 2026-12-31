import { z } from 'zod';
import {
  COMMUNICATION_CHANNELS,
  DELIVERY_STATUSES,
  PAGINATION_DEFAULTS,
  PRIVACY_PROCESS_STATUSES,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
  STAFF_REPLY_TARGET_STATUSES,
  TEMPLATE_STATUSES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '@utkarsh/contracts';
import {
  booleanQuerySchema,
  createPaginationQuerySchema,
  languageSchema,
  nonEmptyPatchMessage,
  nullableOptionalTrimmedString,
  optionalTrimmedString,
  uuidParamSchema,
  uuidSchema,
} from './common.schema.js';

export const supportTicketIdParamSchema = {
  params: uuidParamSchema,
};

export const listCustomerTicketsSchema = {
  query: z.object({
    status: z.enum(TICKET_STATUSES).optional(),
    ...createPaginationQuerySchema(
      PAGINATION_DEFAULTS.CUSTOMER_DEFAULT_LIMIT,
      PAGINATION_DEFAULTS.CUSTOMER_MAX_LIMIT
    ),
  }),
};

export const createCustomerTicketSchema = {
  body: z.object({
    category: z.enum(TICKET_CATEGORIES),
    subject: z.string().trim().min(4).max(200),
    message: z.string().trim().min(5).max(3000),
    applicationId: uuidSchema.nullable().optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
  }),
};

export const addCustomerTicketMessageSchema = {
  params: uuidParamSchema,
  body: z.object({
    body: z.string().trim().min(1).max(3000),
  }),
};

export const reopenCustomerTicketSchema = {
  params: uuidParamSchema,
  body: z.object({
    reason: z.string().trim().min(3).max(240),
  }),
};

export const updateCustomerPreferencesSchema = {
  body: z
    .object({
      preferredLanguage: languageSchema.optional(),
      marketingOptIn: z.boolean().optional(),
    })
    .refine(
      (data) => data.preferredLanguage !== undefined || data.marketingOptIn !== undefined,
      nonEmptyPatchMessage
    ),
};

export const revokeConsentSchema = {
  params: z.object({
    purpose: z.string().trim().min(3).max(64),
  }),
  body: z.object({
    reason: nullableOptionalTrimmedString(240),
  }),
};

export const listCustomerPrivacyRequestsSchema = {
  query: z.object({
    ...createPaginationQuerySchema(
      PAGINATION_DEFAULTS.CUSTOMER_DEFAULT_LIMIT,
      PAGINATION_DEFAULTS.CUSTOMER_MAX_LIMIT
    ),
  }),
};

export const createPrivacyRequestSchema = {
  body: z.object({
    requestType: z.enum(PRIVACY_REQUEST_TYPES),
    details: z.string().trim().min(5).max(1500),
  }),
};

export const listStaffTicketsSchema = {
  query: z.object({
    status: z.enum(TICKET_STATUSES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    search: optionalTrimmedString(100),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const addStaffTicketReplySchema = {
  params: uuidParamSchema,
  body: z.object({
    body: z.string().trim().min(1).max(3000),
    nextStatus: z.enum(STAFF_REPLY_TARGET_STATUSES).optional(),
    resolutionReason: z.string().trim().max(240).optional(),
  }),
};

export const addInternalTicketNoteSchema = {
  params: uuidParamSchema,
  body: z.object({
    body: z.string().trim().min(1).max(3000),
  }),
};

export const escalateTicketSchema = {
  params: uuidParamSchema,
  body: z.object({
    reason: z.string().trim().min(3).max(240),
  }),
};

export const listAdminTicketsSchema = {
  query: z.object({
    status: z.enum(TICKET_STATUSES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    slaBreachedOnly: booleanQuerySchema,
    search: optionalTrimmedString(100),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const assignTicketSchema = {
  params: uuidParamSchema,
  body: z.object({
    assignedStaffId: uuidSchema,
    reason: z.string().trim().max(240).optional(),
  }),
};

export const transitionTicketSchema = {
  params: uuidParamSchema,
  body: z.object({
    toStatus: z.enum(TICKET_STATUSES),
    reason: z.string().trim().min(3).max(240),
  }),
};

export const listAdminPrivacyRequestsSchema = {
  query: z.object({
    status: z.enum(PRIVACY_REQUEST_STATUSES).optional(),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const processPrivacyRequestSchema = {
  params: uuidParamSchema,
  body: z.object({
    status: z.enum(PRIVACY_PROCESS_STATUSES),
    resolutionNote: z.string().trim().min(3).max(500),
  }),
};

export const listCommunicationSettingsSchema = {
  query: z.object({
    channel: z.enum(COMMUNICATION_CHANNELS).optional(),
    status: z.enum(DELIVERY_STATUSES).optional(),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const updateCommunicationTemplateSchema = {
  params: uuidParamSchema,
  body: z
    .object({
      subject: nullableOptionalTrimmedString(200),
      bodyTemplate: z.string().trim().min(5).max(3000).optional(),
      externalTemplateId: nullableOptionalTrimmedString(120),
      status: z.enum(TEMPLATE_STATUSES).optional(),
    })
    .refine(
      (data) => Object.values(data).some((v) => v !== undefined),
      nonEmptyPatchMessage
    ),
};
