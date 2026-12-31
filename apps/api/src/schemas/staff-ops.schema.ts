import { z } from 'zod';
import {
  LEAD_DISPOSITIONS,
  LEAD_STATUSES,
  TASK_STATUSES,
  TICKET_PRIORITIES,
} from '@utkarsh/contracts';
import {
  booleanQuerySchema,
  createPaginationQuerySchema,
  nonEmptyPatchMessage,
  nullableIsoDateSchema,
  nullableOptionalTrimmedString,
  optionalIsoDateSchema,
  optionalTrimmedString,
  requiredIsoDateSchema,
  uuidParamSchema,
  uuidSchema,
} from './common.schema.js';

export const listStaffLeadsSchema = {
  query: z.object({
    search: optionalTrimmedString(120),
    status: z.enum(LEAD_STATUSES).optional(),
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const staffLeadIdParamSchema = {
  params: uuidParamSchema,
};

export const staffLeadDispositionSchema = {
  params: uuidParamSchema,
  body: z.object({
    disposition: z.enum(LEAD_DISPOSITIONS),
    notes: nullableOptionalTrimmedString(1000),
    nextFollowUpAt: nullableIsoDateSchema,
  }),
};

export const staffLeadNoteSchema = {
  params: uuidParamSchema,
  body: z.object({
    notes: z.string().trim().min(2).max(1000),
  }),
};

export const listStaffTasksSchema = {
  query: z.object({
    status: z.enum(TASK_STATUSES).optional(),
    overdueOnly: booleanQuerySchema,
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const createStaffTaskSchema = {
  body: z.object({
    taskType: z.string().trim().max(48).default('FOLLOW_UP'),
    priority: z.enum(TICKET_PRIORITIES).default('MEDIUM'),
    title: z.string().trim().min(3).max(180),
    notes: nullableOptionalTrimmedString(1000),
    leadId: uuidSchema.nullable().optional(),
    applicationId: uuidSchema.nullable().optional(),
    dueAt: requiredIsoDateSchema,
  }),
};

export const updateStaffTaskSchema = {
  params: uuidParamSchema,
  body: z
    .object({
      status: z.enum(TASK_STATUSES).optional(),
      dueAt: optionalIsoDateSchema,
      notes: optionalTrimmedString(1000),
      completionNotes: optionalTrimmedString(1000),
    })
    .refine(
      (data) => Object.values(data).some((v) => v !== undefined),
      nonEmptyPatchMessage
    ),
};

export const listNotificationsSchema = {
  query: z.object({
    ...createPaginationQuerySchema(25, 100),
  }),
};

export const notificationIdParamSchema = {
  params: uuidParamSchema,
};
