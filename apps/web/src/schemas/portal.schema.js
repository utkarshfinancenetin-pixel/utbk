import { z } from 'zod';
import {
  PRIVACY_REQUEST_TYPES,
  REGEX_PATTERNS,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
} from '@utkarsh/contracts';

export const supportTicketCreateSchema = z.object({
  category: z.enum(TICKET_CATEGORIES),
  subject: z.string().trim().min(4, 'Subject must be at least 4 characters').max(200),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(3000),
  applicationId: z.string().uuid().nullable().optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
});

export const privacyRequestCreateSchema = z.object({
  requestType: z.enum(PRIVACY_REQUEST_TYPES),
  details: z.string().trim().min(5, 'Please provide at least 5 characters describing your request').max(1500),
});

export const adminProductCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .transform((s) => s.toLowerCase())
    .refine((s) => s.length >= 3 && s.length <= 64 && REGEX_PATTERNS.SLUG.test(s), {
      message: 'Slug must be 3-64 lowercase alphanumeric or hyphen characters',
    }),
  title: z.string().trim().min(3).max(120),
  categoryValue: z.string().trim().min(2).max(80),
  shortTag: z.string().trim().min(2).max(120),
  minAmountPaise: z.coerce.number().int().min(100000),
  maxAmountPaise: z.coerce.number().int().min(100000),
  minTenureMonths: z.coerce.number().int().min(1).max(480),
  maxTenureMonths: z.coerce.number().int().min(1).max(480),
});
