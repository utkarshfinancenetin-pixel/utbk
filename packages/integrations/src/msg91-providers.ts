import crypto from 'node:crypto';
import type {
  DeliveryResult,
  EmailProvider,
  NormalizedDeliveryStatus,
  SendTemplateInput,
  SendTransactionalInput,
  SmsProvider,
} from './communications.js';
import type { WhatsAppProvider } from './messaging-providers.js';
import {
  MessageService,
  type MessageServiceConfig,
} from './message-service.js';

// =========================================================================
// SHARED MSG91 HELPERS (India-first phone normalization, timeout fetch, HMAC)
// =========================================================================

const MSG91_DEFAULT_BASE_URL = 'https://control.msg91.com';
const MSG91_WA_DEFAULT_BASE_URL = 'https://api.msg91.com';
const MSG91_REQUEST_TIMEOUT_MS = 8_000;

/**
 * Normalizes Indian & international phone numbers to digits-only format
 * expected by MSG91 (e.g. "+91 98765-43210" -> "919876543210", "9876543210" -> "919876543210").
 */
export function normalizeMsg91Phone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function verifyMsg91WebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  webhookSecret?: string
): boolean {
  if (!webhookSecret || !signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  const provided = signatureHeader.trim().replace(/^sha256=/i, '');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

interface Msg91JsonResponse {
  type?: string;
  message?: string;
  request_id?: string;
  data?: {
    unique_id?: string;
    message_id?: string;
    request_id?: string;
  };
  errors?: unknown;
}

async function postMsg91Json(
  url: string,
  authKey: string,
  body: Record<string, unknown>,
  timeoutMs: number = MSG91_REQUEST_TIMEOUT_MS
): Promise<Msg91JsonResponse> {
  if (!authKey) {
    throw new Error('MSG91 authKey is not configured');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => ({}))) as Msg91JsonResponse;
    if (!res.ok || json.type === 'error') {
      const details =
        json.errors && typeof json.errors === 'object'
          ? `: ${JSON.stringify(json.errors)}`
          : '';
      throw new Error(`${json.message || `MSG91 API error (${res.status})`}${details}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

function extractMsg91MessageId(json: Msg91JsonResponse, prefix: string): string {
  return (
    json.request_id ||
    json.data?.unique_id ||
    json.data?.message_id ||
    json.data?.request_id ||
    `${prefix}_${crypto.randomUUID()}`
  );
}

// =========================================================================
// 1. MSG91 SMS PROVIDER (DLT Flow v5 + OTP v5)
// =========================================================================

export interface Msg91SmsConfig {
  authKey: string;
  senderId: string;
  otpTemplateId?: string;
  baseUrl?: string;
  webhookSecret?: string;
  timeoutMs?: number;
}

export function Msg91SmsProvider(config: Msg91SmsConfig): SmsProvider {
  const name = 'msg91-sms';
  const baseUrl = (config.baseUrl || MSG91_DEFAULT_BASE_URL).replace(/\/+$/, '');

  return {
    name,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const mobile = normalizeMsg91Phone(input.to);
      const isOtpFlow =
        Boolean(input.variables.otp) &&
        Boolean(input.externalTemplateId || config.otpTemplateId);
      const templateId =
        input.externalTemplateId ||
        (isOtpFlow ? config.otpTemplateId : undefined) ||
        input.templateKey;

      if (isOtpFlow && templateId) {
        const params = new URLSearchParams({
          template_id: templateId,
          mobile,
          otp: input.variables.otp!,
        });
        const json = await postMsg91Json(
          `${baseUrl}/api/v5/otp?${params.toString()}`,
          config.authKey,
          { ...input.variables, otp: input.variables.otp },
          config.timeoutMs
        );
        return {
          provider: name,
          providerMessageId: extractMsg91MessageId(json, 'msg91_otp'),
          status: 'ACCEPTED',
          rawStatus: json.type,
          simulated: false,
        };
      }

      const json = await postMsg91Json(
        `${baseUrl}/api/v5/flow`,
        config.authKey,
        {
          template_id: templateId,
          sender: config.senderId,
          short_url: '0',
          recipients: [{ mobiles: mobile, ...input.variables }],
        },
        config.timeoutMs
      );
      return {
        provider: name,
        providerMessageId: extractMsg91MessageId(json, 'msg91_sms'),
        status: 'ACCEPTED',
        rawStatus: json.type,
        simulated: false,
      };
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      const mobile = normalizeMsg91Phone(input.to);
      if (!config.otpTemplateId) {
        throw new Error(
          'MSG91 SMS requires a DLT-approved template_id (use sendTemplate or configure otpTemplateId)'
        );
      }
      const json = await postMsg91Json(
        `${baseUrl}/api/v5/flow`,
        config.authKey,
        {
          template_id: config.otpTemplateId,
          sender: config.senderId,
          short_url: '0',
          recipients: [{ mobiles: mobile, message: input.text, body: input.text }],
        },
        config.timeoutMs
      );
      return {
        provider: name,
        providerMessageId: extractMsg91MessageId(json, 'msg91_sms'),
        status: 'ACCEPTED',
        rawStatus: json.type,
        simulated: false,
      };
    },
    verifyWebhook(rawBody: Buffer, signatureHeader: string | undefined): boolean {
      return verifyMsg91WebhookSignature(rawBody, signatureHeader, config.webhookSecret);
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'ACCEPTED';
    },
  };
}

// =========================================================================
// 2. MSG91 EMAIL PROVIDER (Email v5 API)
// =========================================================================

export interface Msg91EmailConfig {
  authKey: string;
  fromAddress: string;
  fromName?: string;
  domain: string;
  baseUrl?: string;
  webhookSecret?: string;
  timeoutMs?: number;
}

export function Msg91EmailProvider(config: Msg91EmailConfig): EmailProvider {
  const name = 'msg91-email';
  const baseUrl = (config.baseUrl || MSG91_DEFAULT_BASE_URL).replace(/\/+$/, '');
  const fromName = config.fromName || 'Utkarsh Finance';

  return {
    name,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const payload: Record<string, unknown> = {
        recipients: [
          {
            to: [{ email: input.to, name: input.variables.name }],
            variables: input.variables,
          },
        ],
        from: { email: config.fromAddress, name: fromName },
        domain: config.domain,
      };

      if (input.externalTemplateId) {
        payload.template_id = input.externalTemplateId;
      } else {
        payload.subject = input.variables.subject || `Utkarsh Finance — ${input.templateKey}`;
        payload.body = {
          data: input.variables.html || input.variables.body || input.templateKey,
          type: input.variables.html ? 'text/html' : 'text/plain',
        };
      }

      const json = await postMsg91Json(
        `${baseUrl}/api/v5/email/send`,
        config.authKey,
        payload,
        config.timeoutMs
      );
      return {
        provider: name,
        providerMessageId: extractMsg91MessageId(json, 'msg91_email'),
        status: 'ACCEPTED',
        rawStatus: json.type,
        simulated: false,
      };
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      const json = await postMsg91Json(
        `${baseUrl}/api/v5/email/send`,
        config.authKey,
        {
          recipients: [{ to: [{ email: input.to }] }],
          from: { email: config.fromAddress, name: fromName },
          domain: config.domain,
          subject: input.subject || 'Utkarsh Finance Update',
          body: {
            data: input.html || input.text,
            type: input.html ? 'text/html' : 'text/plain',
          },
        },
        config.timeoutMs
      );
      return {
        provider: name,
        providerMessageId: extractMsg91MessageId(json, 'msg91_email'),
        status: 'ACCEPTED',
        rawStatus: json.type,
        simulated: false,
      };
    },
    verifyWebhook(rawBody: Buffer, signatureHeader: string | undefined): boolean {
      return verifyMsg91WebhookSignature(rawBody, signatureHeader, config.webhookSecret);
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'ACCEPTED';
    },
  };
}

// =========================================================================
// 3. MSG91 WHATSAPP PROVIDER (WhatsApp Outbound v5 API)
// =========================================================================

export interface Msg91WhatsAppConfig {
  authKey: string;
  integratedNumber: string;
  namespace?: string;
  baseUrl?: string;
  webhookSecret?: string;
  timeoutMs?: number;
}

export function Msg91WhatsAppProvider(config: Msg91WhatsAppConfig): WhatsAppProvider {
  const name = 'msg91-whatsapp';
  const baseUrl = (config.baseUrl || MSG91_WA_DEFAULT_BASE_URL).replace(/\/+$/, '');

  return {
    name,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const to = normalizeMsg91Phone(input.to);
      const components: Record<string, { type: 'text' | 'image'; value: string }> = {};
      if (input.variables.headerImageUrl) {
        components.header_1 = {
          type: 'image',
          value: String(input.variables.headerImageUrl),
        };
      }
      let bodyIdx = 1;
      for (const [key, val] of Object.entries(input.variables)) {
        if (key === 'headerImageUrl' || key === 'subject' || key === 'body' || key === 'html') {
          continue;
        }
        components[`body_${bodyIdx}`] = { type: 'text', value: String(val) };
        bodyIdx += 1;
      }

      const json = await postMsg91Json(
        `${baseUrl}/api/v5/whatsapp/whatsapp-outbound-message/bulk/`,
        config.authKey,
        {
          integrated_number: config.integratedNumber,
          content_type: 'template',
          payload: {
            messaging_product: 'whatsapp',
            type: 'template',
            template: {
              name: input.externalTemplateId || input.templateKey.toLowerCase(),
              language: { code: input.locale || 'en', policy: 'deterministic' },
              ...(config.namespace ? { namespace: config.namespace } : {}),
              to_and_components: [{ to: [to], components }],
            },
          },
        },
        config.timeoutMs
      );
      return {
        provider: name,
        providerMessageId: extractMsg91MessageId(json, 'msg91_wa'),
        status: 'ACCEPTED',
        rawStatus: json.type,
        simulated: false,
      };
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      const to = normalizeMsg91Phone(input.to);
      const json = await postMsg91Json(
        `${baseUrl}/api/v5/whatsapp/whatsapp-outbound-message/`,
        config.authKey,
        {
          integrated_number: config.integratedNumber,
          recipient_number: to,
          content_type: 'text',
          text: input.text,
        },
        config.timeoutMs
      );
      return {
        provider: name,
        providerMessageId: extractMsg91MessageId(json, 'msg91_wa'),
        status: 'ACCEPTED',
        rawStatus: json.type,
        simulated: false,
      };
    },
    verifyWebhook(rawBody: Buffer, signatureHeader: string | undefined): boolean {
      return verifyMsg91WebhookSignature(rawBody, signatureHeader, config.webhookSecret);
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'ACCEPTED';
    },
  };
}

// =========================================================================
// UNIFIED MSG91 MESSAGE SERVICE CONVENIENCE FACTORY
// =========================================================================

export interface UnifiedMsg91Config {
  authKey: string;
  smsSenderId: string;
  smsOtpTemplateId?: string;
  emailFromAddress: string;
  emailFromName?: string;
  emailDomain: string;
  whatsappIntegratedNumber: string;
  whatsappNamespace?: string;
  webhookSecret?: string;
  baseUrl?: string;
  whatsappBaseUrl?: string;
}

export function createMsg91MessageService(
  msg91: UnifiedMsg91Config,
  options?: Omit<MessageServiceConfig, 'providers'>
): MessageService {
  return MessageService({
    ...options,
    providers: {
      sms: Msg91SmsProvider({
        authKey: msg91.authKey,
        senderId: msg91.smsSenderId,
        otpTemplateId: msg91.smsOtpTemplateId,
        baseUrl: msg91.baseUrl,
        webhookSecret: msg91.webhookSecret,
      }),
      email: Msg91EmailProvider({
        authKey: msg91.authKey,
        fromAddress: msg91.emailFromAddress,
        fromName: msg91.emailFromName,
        domain: msg91.emailDomain,
        baseUrl: msg91.baseUrl,
        webhookSecret: msg91.webhookSecret,
      }),
      whatsapp: Msg91WhatsAppProvider({
        authKey: msg91.authKey,
        integratedNumber: msg91.whatsappIntegratedNumber,
        namespace: msg91.whatsappNamespace,
        baseUrl: msg91.whatsappBaseUrl,
        webhookSecret: msg91.webhookSecret,
      }),
    },
  });
}
