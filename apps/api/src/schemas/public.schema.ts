import { z } from 'zod';
import { ENQUIRY_KINDS, TICKET_CATEGORIES } from '@utkarsh/contracts';
import {
  languageSchema,
  nullableOptionalEmailSchema,
  nullableOptionalTrimmedString,
} from './common.schema.js';

export const publicEnquirySchema = {
  body: z.object({
    enquiryKind: z.enum(ENQUIRY_KINDS).default('loan_application'),
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(10).max(20),
    email: nullableOptionalEmailSchema,
    city: nullableOptionalTrimmedString(100),
    stateCode: nullableOptionalTrimmedString(16),
    loanType: nullableOptionalTrimmedString(80),
    loanAmount: z.number().min(0).max(1_000_000_000).nullable().optional(),
    employmentType: nullableOptionalTrimmedString(80),
    monthlyIncome: z.number().min(0).max(1_000_000_000).nullable().optional(),
    subject: nullableOptionalTrimmedString(120),
    message: nullableOptionalTrimmedString(1000),
    languagePreference: languageSchema.default('en'),
    consentContact: z.literal(true),
    consentMarketing: z.boolean().default(false),
    utmParams: z.record(z.string(), z.string().max(120)).optional(),
  }),
};

export const publicGrievanceSchema = {
  body: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: nullableOptionalEmailSchema,
    phone: z.string().trim().min(10).max(20),
    category: z.enum(TICKET_CATEGORIES).default('COMPLAINT'),
    subject: z.string().trim().min(4).max(180),
    message: z.string().trim().min(5).max(2000),
    applicationReference: nullableOptionalTrimmedString(40),
  }),
};
