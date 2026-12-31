import { z } from 'zod';
import {
  ALLOCATION_STRATEGIES,
  REGEX_PATTERNS,
  STAFF_AVAILABILITIES,
  TASK_STATUSES,
  USER_ROLES,
} from '@utkarsh/contracts';
import {
  booleanQuerySchema,
  createPaginationQuerySchema,
  nonEmptyPatchMessage,
  nullableOptionalTrimmedString,
  uuidParamSchema,
  uuidSchema,
} from './common.schema.js';

const STAFF_INVITE_ROLES = USER_ROLES.filter((r) => r !== 'CUSTOMER') as [
  Exclude<(typeof USER_ROLES)[number], 'CUSTOMER'>,
  ...Exclude<(typeof USER_ROLES)[number], 'CUSTOMER'>[],
];

export const listStaffSchema = {
  query: z.object({
    availability: z.enum(STAFF_AVAILABILITIES).optional(),
    teamId: uuidSchema.optional(),
    isActive: booleanQuerySchema,
  }),
};

export const inviteStaffSchema = {
  body: z.object({
    email: z.string().trim().email().max(254),
    fullName: z.string().trim().min(2).max(120),
    mobile: nullableOptionalTrimmedString(20),
    roleCode: z.enum(STAFF_INVITE_ROLES),
    teamId: uuidSchema.nullable().optional(),
    regionScopes: z.array(z.string().trim().max(16)).default(['ALL']),
    productScopes: z.array(z.string().trim().max(64)).default(['ALL']),
    dailyQuota: z.number().int().min(0).max(500).default(10),
  }),
};

export const staffIdParamSchema = {
  params: uuidParamSchema,
};

export const updateStaffSchema = {
  params: uuidParamSchema,
  body: z
    .object({
      teamId: uuidSchema.nullable().optional(),
      availability: z.enum(STAFF_AVAILABILITIES).optional(),
      dailyQuota: z.number().int().min(0).max(500).optional(),
      maxActiveBacklog: z.number().int().min(1).max(1000).optional(),
      regionScopes: z.array(z.string().trim().max(16)).optional(),
      productScopes: z.array(z.string().trim().max(64)).optional(),
      workingDays: z.array(z.number().int().min(0).max(6)).optional(),
      shiftStartLocal: z.string().regex(REGEX_PATTERNS.TIME_HH_MM).optional(),
      shiftEndLocal: z.string().regex(REGEX_PATTERNS.TIME_HH_MM).optional(),
    })
    .refine(
      (data) => Object.values(data).some((v) => v !== undefined),
      nonEmptyPatchMessage
    ),
};

export const updateStaffAvailabilitySchema = {
  params: uuidParamSchema,
  body: z.object({
    availability: z.enum(STAFF_AVAILABILITIES),
  }),
};

export const deactivateStaffSchema = {
  params: uuidParamSchema,
  body: z.object({
    reason: z.string().trim().min(3).max(240),
  }),
};

export const createRoleSchema = {
  body: z.object({
    code: z
      .string()
      .trim()
      .transform((s) => s.toUpperCase())
      .refine((s) => REGEX_PATTERNS.ROLE_CODE.test(s), {
        message: 'Role code must be 3-40 uppercase alphanumeric or underscore characters',
      }),
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(400).default(''),
    permissions: z.array(z.string().trim()),
  }),
};

export const updateRoleSchema = {
  params: z.object({
    id: z.string().trim().max(40),
  }),
  body: z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(400).default(''),
    permissions: z.array(z.string().trim()),
  }),
};

export const updateAllocationPolicySchema = {
  params: uuidParamSchema,
  body: z
    .object({
      strategy: z.enum(ALLOCATION_STRATEGIES).optional(),
      autoAssignEnabled: z.boolean().optional(),
      skipUnavailableStaff: z.boolean().optional(),
      allowManualReassign: z.boolean().optional(),
      defaultDailyQuota: z.number().int().min(1).max(500).optional(),
    })
    .refine(
      (data) => Object.values(data).some((v) => v !== undefined),
      nonEmptyPatchMessage
    ),
};

export const previewAllocationSchema = {
  body: z.object({
    leadId: uuidSchema,
  }),
};

export const runAllocationBatchSchema = {
  body: z.object({
    limit: z.number().int().min(1).max(200).default(50),
  }),
};

export const assignLeadSchema = {
  params: uuidParamSchema,
  body: z.object({
    staffId: uuidSchema,
    reason: z.string().trim().min(3).max(240),
    overrideQuota: z.boolean().default(false),
  }),
};

export const listAdminTasksSchema = {
  query: z.object({
    status: z.enum(TASK_STATUSES).optional(),
    overdueOnly: booleanQuerySchema,
    ...createPaginationQuerySchema(30, 100),
  }),
};
