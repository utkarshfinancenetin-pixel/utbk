import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { maskPhone } from '@utkarsh/contracts';

export type NormalizedDeliveryStatus =
  | 'QUEUED'
  | 'ACCEPTED'
  | 'DELIVERED'
  | 'BOUNCED'
  | 'FAILED';

export interface SendTemplateInput {
  to: string;
  templateKey: string;
  externalTemplateId?: string;
  variables: Record<string, string>;
  idempotencyKey: string;
  locale?: string;
}

export interface SendTransactionalInput {
  to: string;
  subject?: string;
  text: string;
  html?: string;
  idempotencyKey: string;
}

export interface DeliveryResult {
  provider: string;
  providerMessageId: string;
  status: NormalizedDeliveryStatus;
  rawStatus?: string;
  simulated: boolean;
}

export interface SmsProvider {
  readonly name: string;
  sendTemplate(input: SendTemplateInput): Promise<DeliveryResult>;
  sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult>;
  verifyWebhook(rawBody: Buffer, signatureHeader: string | undefined): boolean;
  checkStatus(providerMessageId: string): Promise<NormalizedDeliveryStatus>;
}

export interface EmailProvider {
  readonly name: string;
  sendTemplate(input: SendTemplateInput): Promise<DeliveryResult>;
  sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult>;
  verifyWebhook(rawBody: Buffer, signatureHeader: string | undefined): boolean;
  checkStatus(providerMessageId: string): Promise<NormalizedDeliveryStatus>;
}

export interface MockSmsProvider extends SmsProvider {
  readonly sentMessages: Array<{
    id: string;
    toMasked: string;
    templateKey?: string;
    textLength: number;
    idempotencyKey: string;
    createdAt: string;
  }>;
}

export function MockSmsProvider(): MockSmsProvider {
  const name = 'mock-sms';
  const sentMessages: MockSmsProvider['sentMessages'] = [];

  return {
    name,
    sentMessages,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const id = `mock_sms_${crypto.randomUUID()}`;
      sentMessages.push({
        id,
        toMasked: maskPhone(input.to),
        templateKey: input.templateKey,
        textLength: JSON.stringify(input.variables).length,
        idempotencyKey: input.idempotencyKey,
        createdAt: new Date().toISOString(),
      });
      return {
        provider: name,
        providerMessageId: id,
        status: 'ACCEPTED',
        simulated: true,
      };
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      const id = `mock_sms_${crypto.randomUUID()}`;
      sentMessages.push({
        id,
        toMasked: maskPhone(input.to),
        textLength: input.text.length,
        idempotencyKey: input.idempotencyKey,
        createdAt: new Date().toISOString(),
      });
      return {
        provider: name,
        providerMessageId: id,
        status: 'ACCEPTED',
        simulated: true,
      };
    },
    verifyWebhook(_rawBody: Buffer, _signatureHeader: string | undefined): boolean {
      return true;
    },
    async checkStatus(_providerMessageId: string): Promise<NormalizedDeliveryStatus> {
      return 'DELIVERED';
    },
  };
}

export function MailpitEmailProvider(
  host: string,
  port: number,
  fromAddress: string
): EmailProvider {
  const name = 'mailpit-smtp';
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: false,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
  });

  async function sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
    const info = await transporter.sendMail({
      from: fromAddress,
      to: input.to,
      subject: input.subject ?? 'Utkarsh Finance Update',
      text: input.text,
      html: input.html,
      headers: {
        'X-Idempotency-Key': input.idempotencyKey,
      },
    });
    return {
      provider: name,
      providerMessageId: info.messageId || `mailpit_${crypto.randomUUID()}`,
      status: 'ACCEPTED',
      simulated: true,
    };
  }

  return {
    name,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const subject = input.variables.subject || `Utkarsh Finance Notification (${input.templateKey})`;
      const body = input.variables.body || `Notification template: ${input.templateKey}`;
      return sendTransactional({
        to: input.to,
        subject,
        text: body,
        idempotencyKey: input.idempotencyKey,
      });
    },
    sendTransactional,
    verifyWebhook(): boolean {
      return false;
    },
    async checkStatus(): Promise<NormalizedDeliveryStatus> {
      return 'ACCEPTED';
    },
  };
}

export interface MockEmailProvider extends EmailProvider {
  readonly sentEmails: Array<{ id: string; to: string; subject: string; idempotencyKey: string }>;
}

export function MockEmailProvider(): MockEmailProvider {
  const name = 'mock-email';
  const sentEmails: MockEmailProvider['sentEmails'] = [];

  return {
    name,
    sentEmails,
    async sendTemplate(input: SendTemplateInput): Promise<DeliveryResult> {
      const id = `mock_email_${crypto.randomUUID()}`;
      sentEmails.push({
        id,
        to: input.to,
        subject: input.variables.subject ?? input.templateKey,
        idempotencyKey: input.idempotencyKey,
      });
      return { provider: name, providerMessageId: id, status: 'ACCEPTED', simulated: true };
    },
    async sendTransactional(input: SendTransactionalInput): Promise<DeliveryResult> {
      const id = `mock_email_${crypto.randomUUID()}`;
      sentEmails.push({
        id,
        to: input.to,
        subject: input.subject ?? 'Utkarsh Finance Update',
        idempotencyKey: input.idempotencyKey,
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
