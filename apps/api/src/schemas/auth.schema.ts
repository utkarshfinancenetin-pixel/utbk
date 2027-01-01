import { z } from 'zod';
import {
  AUTH_CONSTANTS,
  OTP_PURPOSES,
  VERIFY_OTP_PURPOSES,
} from '@utkarsh/contracts';
import {
  languageSchema,
  nonEmptyPatchMessage,
  nullableOptionalTrimmedString,
  otpCodeSchema,
} from './common.schema.js';

export const requestOtpSchema = {
  body: z.object({
    contact: z.string().trim().min(5).max(254),
    purpose: z.enum(OTP_PURPOSES).default('LOGIN'),
  }),
};

export const verifyOtpSchema = {
  body: z.object({
    contact: z.string().trim().min(5).max(254),
    otp: otpCodeSchema,
    purpose: z.enum(VERIFY_OTP_PURPOSES).default('LOGIN'),
    fullName: z.string().trim().min(2).max(120).optional(),
  }),
};

export const registerSchema = {
  body: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    mobile: nullableOptionalTrimmedString(20),
    password: z.string().min(AUTH_CONSTANTS.PASSWORD_MIN_LENGTH).max(128),
  }),
};

export const loginSchema = {
  body: z.object({
    identifier: z.string().trim().min(4).max(254),
    password: z.string().min(1).max(128),
    totpCode: otpCodeSchema.optional(),
  }),
};

export const verifyMfaSchema = {
  body: z.object({
    code: z.string().trim().min(6).max(16),
  }),
};

export const refreshSessionSchema = {
  body: z
    .object({
      refreshToken: z.string().trim().min(1).max(512).optional(),
    })
    .optional()
    .default({}),
};

export const recoveryRequestSchema = {
  body: z.object({
    contact: z.string().trim().min(5).max(254),
  }),
};

export const recoveryConfirmSchema = {
  body: z.object({
    contact: z.string().trim().min(5).max(254),
    otp: otpCodeSchema,
    newPassword: z.string().min(AUTH_CONSTANTS.PASSWORD_MIN_LENGTH).max(128),
  }),
};

export const acceptInvitationSchema = {
  body: z.object({
    token: z.string().trim().min(16).max(256),
    password: z.string().min(AUTH_CONSTANTS.STAFF_PASSWORD_MIN_LENGTH).max(128),
  }),
};

export const updateMeSchema = {
  body: z
    .object({
      fullName: z.string().trim().min(2).max(120).optional(),
      preferredLanguage: languageSchema.optional(),
      phone: z.string().trim().min(10).max(16).optional(),
    })
    .refine(
      (data) =>
        data.fullName !== undefined ||
        data.preferredLanguage !== undefined ||
        data.phone !== undefined,
      nonEmptyPatchMessage
    ),
};
