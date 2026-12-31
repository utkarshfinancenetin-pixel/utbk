import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';
import { z } from 'zod';

export interface ServerConfig {
  nodeEnv: 'development' | 'test' | 'production' | 'staging';
  appUrl: string;
  apiUrl: string;
  appPort: number;
  appTimezone: string;
  databaseUrl: string;
  redisUrl: string;
  auth: {
    sessionSecret: string;
    refreshSecret: string;
    mfaEncryptionKey: string;
    tokenIssuer: string;
    tokenAudience: string;
    otpPepper: string;
    cookieDomain: string | undefined;
    cookieSecure: boolean;
    accessTtlSeconds: number;
    refreshTtlSeconds: number;
  };
  allowedOrigins: string[];
  trustProxy: boolean;
  meta: {
    appId: string;
    appSecret: string;
    webhookVerifyToken: string;
    accessToken: string;
  };
  sms: {
    provider: 'mock' | 'msg91' | 'twilio';
    apiKey: string;
    senderId: string;
    otpTemplateId: string;
    twilioAccountSid: string;
    twilioAuthToken: string;
    twilioFromNumber: string;
  };
  whatsapp: {
    provider: 'mock' | 'meta' | 'msg91';
    phoneNumberId: string;
    accessToken: string;
  };
  email: {
    provider: 'mailpit' | 'mock' | 'resend' | 'ses' | 'smtp' | 'msg91';
    from: string;
    smtpHost: string;
    smtpPort: number;
    apiKey: string;
    resendApiKey: string;
  };
  msg91: {
    authKey: string;
    smsSenderId: string;
    smsOtpTemplateId: string;
    whatsappIntegratedNumber: string;
    whatsappNamespace: string;
    emailDomain: string;
    emailFromName: string;
    webhookSecret: string;
  };
  storage: {
    provider: 'mock' | 's3';
    region: string;
    bucket: string;
    credentialRef: string;
    s3AccessKeyId: string;
    s3SecretAccessKey: string;
    s3Endpoint: string;
  };
  payment: {
    provider: 'disabled' | 'sandbox' | 'razorpay';
    webhookSecret: string;
  };
  lender: {
    provider: 'sandbox' | 'custom';
    apiSecret: string;
  };
  googleSheet: {
    syncEnabled: boolean;
    webAppUrl: string;
  };
  features: {
    sensitiveDocuments: boolean;
    lenderHandoff: boolean;
    customerPaymentCollection: boolean;
    realSms: boolean;
    realEmail: boolean;
    sseStream: boolean;
  };
}

function loadWorkspaceEnv(): void {
  let cursor = process.cwd();
  for (let i = 0; i < 5; i += 1) {
    const candidate = path.join(cursor, '.env');
    if (fs.existsSync(candidate)) {
      dotenv.config({ path: candidate, override: false });
      return;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
}

function envBoolean(defaultValue: boolean) {
  return z.preprocess((val) => {
    if (val === undefined || val === null || val === '') return undefined;
    if (val === true || val === 'true') return true;
    if (val === false || val === 'false') return false;
    return val;
  }, z.boolean().default(defaultValue));
}

function envString(defaultValue: string, minLength?: number) {
  const base = minLength !== undefined ? z.string().min(minLength) : z.string();
  return z.preprocess((val) => (val === '' || val === undefined ? undefined : val), base.default(defaultValue));
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production', 'staging']).default('development'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  API_URL: z.string().url().default('http://localhost:4000'),
  APP_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_TIMEZONE: z.string().default('Asia/Kolkata'),
  DATABASE_URL: z
    .string()
    .url()
    .refine((u) => u.startsWith('postgres://') || u.startsWith('postgresql://'), {
      message: 'DATABASE_URL must use postgres:// or postgresql:// scheme',
    })
    .default('postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance'),
  REDIS_URL: z
    .string()
    .url()
    .refine((u) => u.startsWith('redis://') || u.startsWith('rediss://'), {
      message: 'REDIS_URL must use redis:// or rediss:// scheme',
    })
    .default('redis://localhost:56379'),
  AUTH_SESSION_SECRET: envString('dev-only-session-secret-change-in-production-32bytes', 32),
  AUTH_REFRESH_SECRET: envString('dev-only-refresh-secret-change-in-production-32bytes', 32),
  AUTH_MFA_ENCRYPTION_KEY: envString(
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    32
  ),
  AUTH_TOKEN_ISSUER: z.string().default('utkarsh-finance-api'),
  AUTH_TOKEN_AUDIENCE: z.string().default('utkarsh-finance-web'),
  OTP_PEPPER: envString('dev-only-otp-pepper-secret', 16),
  COOKIE_DOMAIN: z.string().default(''),
  COOKIE_SECURE: envBoolean(false),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  TRUST_PROXY: envBoolean(false),

  META_APP_ID: z.string().default(''),
  META_APP_SECRET: z.string().default(''),
  META_WEBHOOK_VERIFY_TOKEN: z.string().default(''),
  META_ACCESS_TOKEN_SECRET_REF: z.string().default(''),

  SMS_PROVIDER: z.enum(['mock', 'msg91', 'twilio']).default('mock'),
  SMS_API_KEY_SECRET_REF: z.string().default(''),
  SMS_SENDER_ID: z.string().default('UTKFNC'),
  SMS_TEMPLATE_ID_OTP: z.string().default(''),
  TWILIO_ACCOUNT_SID: z.string().default(''),
  TWILIO_AUTH_TOKEN: z.string().default(''),
  TWILIO_FROM_NUMBER: z.string().default(''),

  WHATSAPP_PROVIDER: z.enum(['mock', 'meta', 'msg91']).default('mock'),
  WHATSAPP_PHONE_NUMBER_ID: z.string().default(''),
  WHATSAPP_ACCESS_TOKEN: z.string().default(''),

  EMAIL_PROVIDER: z.enum(['mailpit', 'mock', 'resend', 'ses', 'smtp', 'msg91']).default('mailpit'),
  EMAIL_FROM: z.string().email().default('support@utkarshfinance.net'),
  EMAIL_SMTP_HOST: z.string().default('localhost'),
  EMAIL_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(11025),
  EMAIL_API_KEY_SECRET_REF: z.string().default(''),
  RESEND_API_KEY: z.string().default(''),

  MSG91_AUTH_KEY: z.string().default(''),
  MSG91_SMS_SENDER_ID: z.string().default(''),
  MSG91_SMS_OTP_TEMPLATE_ID: z.string().default(''),
  MSG91_WHATSAPP_INTEGRATED_NUMBER: z.string().default(''),
  MSG91_WHATSAPP_NAMESPACE: z.string().default(''),
  MSG91_EMAIL_DOMAIN: z.string().default(''),
  MSG91_EMAIL_FROM_NAME: z.string().default('Utkarsh Finance'),
  MSG91_WEBHOOK_SECRET: z.string().default(''),

  DOCUMENT_STORAGE_PROVIDER: z.enum(['mock', 's3']).default('mock'),
  DOCUMENT_STORAGE_REGION: z.string().default('ap-south-1'),
  DOCUMENT_STORAGE_BUCKET: z.string().default(''),
  DOCUMENT_STORAGE_CREDENTIAL_SECRET_REF: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  S3_ENDPOINT_HOST: z.string().default(''),

  PAYMENT_PROVIDER: z.enum(['disabled', 'sandbox', 'razorpay']).default('disabled'),
  PAYMENT_WEBHOOK_SECRET_REF: z.string().default(''),
  LENDER_PROVIDER: z.enum(['sandbox', 'custom']).default('sandbox'),
  LENDER_API_SECRET_REF: z.string().default(''),

  GOOGLE_SHEET_SYNC_ENABLED: envBoolean(false),
  GOOGLE_SHEET_WEB_APP_URL: z.string().default(''),

  FEATURE_SENSITIVE_DOCUMENTS: envBoolean(false),
  FEATURE_LENDER_HANDOFF: envBoolean(false),
  FEATURE_CUSTOMER_PAYMENT_COLLECTION: envBoolean(false),
  FEATURE_REAL_SMS: envBoolean(false),
  FEATURE_REAL_EMAIL: envBoolean(false),
  FEATURE_SSE_STREAM: envBoolean(true),
});

export function validateServerConfig(
  rawEnv: Record<string, string | undefined> = process.env
): ServerConfig {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'env'}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid server environment configuration: ${details}`);
  }
  const value = parsed.data;

  if (
    value.FEATURE_REAL_SMS &&
    (value.SMS_PROVIDER === 'mock' ||
      !(value.SMS_API_KEY_SECRET_REF || value.MSG91_AUTH_KEY))
  ) {
    throw new Error(
      'FEATURE_REAL_SMS=true requires a non-mock SMS_PROVIDER and SMS_API_KEY_SECRET_REF (or MSG91_AUTH_KEY)'
    );
  }
  if (
    value.FEATURE_REAL_EMAIL &&
    value.EMAIL_PROVIDER !== 'mailpit' &&
    value.EMAIL_PROVIDER !== 'mock' &&
    !(value.EMAIL_API_KEY_SECRET_REF || value.MSG91_AUTH_KEY || value.RESEND_API_KEY)
  ) {
    throw new Error(
      'FEATURE_REAL_EMAIL=true requires EMAIL_API_KEY_SECRET_REF (or MSG91_AUTH_KEY / RESEND_API_KEY) for external email providers'
    );
  }
  if (value.FEATURE_CUSTOMER_PAYMENT_COLLECTION && value.PAYMENT_PROVIDER === 'disabled') {
    throw new Error(
      'FEATURE_CUSTOMER_PAYMENT_COLLECTION=true requires a configured PAYMENT_PROVIDER'
    );
  }
  if (value.NODE_ENV === 'production') {
    if (value.AUTH_SESSION_SECRET.startsWith('dev-only-')) {
      throw new Error('Production requires explicit AUTH_SESSION_SECRET');
    }
    if (value.AUTH_REFRESH_SECRET.startsWith('dev-only-')) {
      throw new Error('Production requires explicit AUTH_REFRESH_SECRET');
    }
    if (value.OTP_PEPPER.startsWith('dev-only-')) {
      throw new Error('Production requires explicit OTP_PEPPER');
    }
  }

  return {
    nodeEnv: value.NODE_ENV,
    appUrl: value.APP_URL,
    apiUrl: value.API_URL,
    appPort: value.APP_PORT,
    appTimezone: value.APP_TIMEZONE,
    databaseUrl: value.DATABASE_URL,
    redisUrl: value.REDIS_URL,
    auth: {
      sessionSecret: value.AUTH_SESSION_SECRET,
      refreshSecret: value.AUTH_REFRESH_SECRET,
      mfaEncryptionKey: value.AUTH_MFA_ENCRYPTION_KEY,
      tokenIssuer: value.AUTH_TOKEN_ISSUER,
      tokenAudience: value.AUTH_TOKEN_AUDIENCE,
      otpPepper: value.OTP_PEPPER,
      cookieDomain: value.COOKIE_DOMAIN ? value.COOKIE_DOMAIN : undefined,
      cookieSecure: value.COOKIE_SECURE,
      accessTtlSeconds: 15 * 60,
      refreshTtlSeconds: 7 * 24 * 60 * 60,
    },
    allowedOrigins: value.ALLOWED_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    trustProxy: value.TRUST_PROXY,
    meta: {
      appId: value.META_APP_ID,
      appSecret: value.META_APP_SECRET,
      webhookVerifyToken: value.META_WEBHOOK_VERIFY_TOKEN,
      accessToken: value.META_ACCESS_TOKEN_SECRET_REF,
    },
    sms: {
      provider: value.SMS_PROVIDER,
      apiKey: value.SMS_API_KEY_SECRET_REF,
      senderId: value.SMS_SENDER_ID,
      otpTemplateId: value.SMS_TEMPLATE_ID_OTP,
      twilioAccountSid: value.TWILIO_ACCOUNT_SID,
      twilioAuthToken: value.TWILIO_AUTH_TOKEN,
      twilioFromNumber: value.TWILIO_FROM_NUMBER,
    },
    whatsapp: {
      provider: value.WHATSAPP_PROVIDER,
      phoneNumberId: value.WHATSAPP_PHONE_NUMBER_ID,
      accessToken: value.WHATSAPP_ACCESS_TOKEN,
    },
    email: {
      provider: value.EMAIL_PROVIDER,
      from: value.EMAIL_FROM,
      smtpHost: value.EMAIL_SMTP_HOST,
      smtpPort: value.EMAIL_SMTP_PORT,
      apiKey: value.EMAIL_API_KEY_SECRET_REF,
      resendApiKey: value.RESEND_API_KEY,
    },
    msg91: {
      authKey: value.MSG91_AUTH_KEY || value.SMS_API_KEY_SECRET_REF,
      smsSenderId: value.MSG91_SMS_SENDER_ID || value.SMS_SENDER_ID,
      smsOtpTemplateId: value.MSG91_SMS_OTP_TEMPLATE_ID || value.SMS_TEMPLATE_ID_OTP,
      whatsappIntegratedNumber: value.MSG91_WHATSAPP_INTEGRATED_NUMBER,
      whatsappNamespace: value.MSG91_WHATSAPP_NAMESPACE,
      emailDomain:
        value.MSG91_EMAIL_DOMAIN || (value.EMAIL_FROM.split('@')[1] ?? ''),
      emailFromName: value.MSG91_EMAIL_FROM_NAME,
      webhookSecret: value.MSG91_WEBHOOK_SECRET,
    },
    storage: {
      provider: value.DOCUMENT_STORAGE_PROVIDER,
      region: value.DOCUMENT_STORAGE_REGION,
      bucket: value.DOCUMENT_STORAGE_BUCKET,
      credentialRef: value.DOCUMENT_STORAGE_CREDENTIAL_SECRET_REF,
      s3AccessKeyId: value.S3_ACCESS_KEY_ID,
      s3SecretAccessKey: value.S3_SECRET_ACCESS_KEY,
      s3Endpoint: value.S3_ENDPOINT_HOST,
    },
    payment: {
      provider: value.PAYMENT_PROVIDER,
      webhookSecret: value.PAYMENT_WEBHOOK_SECRET_REF,
    },
    lender: {
      provider: value.LENDER_PROVIDER,
      apiSecret: value.LENDER_API_SECRET_REF,
    },
    googleSheet: {
      syncEnabled: value.GOOGLE_SHEET_SYNC_ENABLED,
      webAppUrl: value.GOOGLE_SHEET_WEB_APP_URL,
    },
    features: {
      sensitiveDocuments: value.FEATURE_SENSITIVE_DOCUMENTS,
      lenderHandoff: value.FEATURE_LENDER_HANDOFF,
      customerPaymentCollection: value.FEATURE_CUSTOMER_PAYMENT_COLLECTION,
      realSms: value.FEATURE_REAL_SMS,
      realEmail: value.FEATURE_REAL_EMAIL,
      sseStream: value.FEATURE_SSE_STREAM,
    },
  };
}

export function loadServerConfig(): ServerConfig {
  loadWorkspaceEnv();
  return validateServerConfig(process.env);
}

export function getLocalBusinessDate(date: Date = new Date(), timeZone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}
