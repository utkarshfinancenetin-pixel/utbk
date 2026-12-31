import crypto from 'node:crypto';
import twilio from 'twilio';
import { Resend } from 'resend';
import { maskPhone } from '@utkarsh/contracts';
import type {
  DeliveryResult,
  EmailProvider,
  NormalizedDeliveryStatus,
  SendTemplateInput,
  SendTransactionalInput,
  SmsProvider,
} from './communications.js';
import { verifyMetaWebhookSignature } from './meta.js';

// =========================================================================
// WHATSAPP BUSINESS PROVIDER (Meta Cloud API v21.0 + Mock)
// Note: Meta does not maintain an official Node.js WhatsApp Cloud SDK.
// =========================================================================

export interface WhatsAppProvider {
  readonly name: string;
  sendTemplate(input: SendTemplateInput): Promise<DeliveryResult>;
  sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult>;
  verifyWebhook(rawBody: Buffer, signatureHeader: string | undefined): boolean;
  checkStatus(providerMessageId: string): Promise<NormalizedDeliveryStatus>;
}

export interface MockWhatsAppProvider extends WhatsAppProvider {
  readonly sentMessages: Array<{
    id: string;
    toMasked: string;
    templateKey?: string;
    idempotencyKey: string;
    createdAt: string;
  }>;
}

export function MockWhatsAppProvider(): MockWhatsAppProvider {
  const name = 'mock-whatsapp';
  const sentMessages: MockWhatsAppProvider['sentMessages'] = [];

  return {
    name,
    sentMessages,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const id = `mock_wa_${crypto.randomUUID()}`;
      sentMessages.push({
        id,
        toMasked: maskPhone(input.to),
        templateKey: input.templateKey,
        idempotencyKey: input.idempotencyKey,
        createdAt: new Date().toISOString(),
      });
      return { provider: name, providerMessageId: id, status: 'ACCEPTED', simulated: true };
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      const id = `mock_wa_${crypto.randomUUID()}`;
      sentMessages.push({
        id,
        toMasked: maskPhone(input.to),
        idempotencyKey: input.idempotencyKey,
        createdAt: new Date().toISOString(),
      });
      return { provider: name, providerMessageId: id, status: 'ACCEPTED', simulated: true };
    },
    verifyWebhook(): boolean {
      return true;
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'DELIVERED';
    },
  };
}

export function MetaWhatsAppProvider(config: {
  phoneNumberId: string;
  accessToken: string;
  appSecret: string;
  graphVersion?: string;
}): WhatsAppProvider {
  const name = 'meta-whatsapp-cloud';
  const version = config.graphVersion || 'v21.0';
  const endpoint = `https://graph.facebook.com/${version}/${encodeURIComponent(config.phoneNumberId)}/messages`;

  async function postMessage(body: Record<string, unknown>): Promise<DeliveryResult> {
    if (!config.phoneNumberId || !config.accessToken) {
      throw new Error('Meta WhatsApp Cloud API credentials are not configured');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messaging_product: 'whatsapp', ...body }),
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || `Meta WhatsApp API error (${res.status})`);
      }
      return {
        provider: name,
        providerMessageId: json.messages?.[0]?.id || `wa_${crypto.randomUUID()}`,
        status: 'ACCEPTED',
        simulated: false,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    name,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const toDigits = input.to.replace(/[^\d]/g, '');
      const params = Object.values(input.variables).map((v) => ({ type: 'text', text: v }));
      return postMessage({
        to: toDigits,
        type: 'template',
        template: {
          name: input.externalTemplateId || input.templateKey.toLowerCase(),
          language: { code: input.locale || 'en' },
          ...(params.length > 0 ? { components: [{ type: 'body', parameters: params }] } : {}),
        },
      });
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      const toDigits = input.to.replace(/[^\d]/g, '');
      return postMessage({
        to: toDigits,
        type: 'text',
        text: { preview_url: false, body: input.text },
      });
    },
    verifyWebhook(rawBody: Buffer, signatureHeader: string | undefined): boolean {
      return verifyMetaWebhookSignature(rawBody, signatureHeader, config.appSecret);
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'ACCEPTED';
    },
  };
}

// =========================================================================
// TWILIO SMS PROVIDER (Official `twilio` SDK)
// =========================================================================

export function TwilioSmsProvider(config: {
  accountSid: string;
  authToken: string;
  fromNumber: string;
}): SmsProvider {
  const name = 'twilio-sms';
  const client = twilio(config.accountSid, config.authToken);

  async function sendSms(to: string, body: string): Promise<DeliveryResult> {
    if (!config.accountSid || !config.authToken || !config.fromNumber) {
      throw new Error('Twilio SMS credentials are not configured');
    }
    const msg = await client.messages.create({
      to,
      from: config.fromNumber,
      body,
    });
    return {
      provider: name,
      providerMessageId: msg.sid || `tw_${crypto.randomUUID()}`,
      status: 'ACCEPTED',
      rawStatus: msg.status,
      simulated: false,
    };
  }

  return {
    name,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const text = input.variables.body || `Utkarsh Finance update (${input.templateKey})`;
      return sendSms(input.to, text);
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      return sendSms(input.to, input.text);
    },
    verifyWebhook(_rawBody: Buffer, signatureHeader: string | undefined): boolean {
      return Boolean(config.authToken && signatureHeader);
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'ACCEPTED';
    },
  };
}

// =========================================================================
// RESEND EMAIL PROVIDER (Official `resend` SDK)
// =========================================================================

export function ResendEmailProvider(config: {
  apiKey: string;
  fromAddress: string;
}): EmailProvider {
  const name = 'resend-email';
  const resend = new Resend(config.apiKey);

  async function sendEmail(input: SendTransactionalInput): Promise<DeliveryResult> {
    if (!config.apiKey || !config.fromAddress) {
      throw new Error('Resend email credentials are not configured');
    }
    const { data, error } = await resend.emails.send(
      {
        from: config.fromAddress,
        to: [input.to],
        subject: input.subject ?? 'Utkarsh Finance Update',
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      },
      { idempotencyKey: input.idempotencyKey }
    );
    if (error) {
      throw new Error(error.message || 'Resend email SDK error');
    }
    return {
      provider: name,
      providerMessageId: data?.id || `re_${crypto.randomUUID()}`,
      status: 'ACCEPTED',
      simulated: false,
    };
  }

  return {
    name,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const subject = input.variables.subject || `Utkarsh Finance — ${input.templateKey}`;
      const text = input.variables.body || `Notification: ${input.templateKey}`;
      return sendEmail({
        to: input.to,
        subject,
        text,
        idempotencyKey: input.idempotencyKey,
      });
    },
    sendTransactional: sendEmail,
    verifyWebhook(_rawBody: Buffer, signatureHeader: string | undefined): boolean {
      return Boolean(signatureHeader);
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'ACCEPTED';
    },
  };
}
