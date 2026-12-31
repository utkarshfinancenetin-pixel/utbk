import crypto from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MESSAGE_CHANNELS,
  Msg91EmailProvider,
  Msg91SmsProvider,
  Msg91WhatsAppProvider,
  createMsg91MessageService,
  normalizeMsg91Phone,
} from '../src/index.js';

describe('MSG91 Unified Providers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes Indian 10-digit and +91 formatted phone numbers', () => {
    expect(normalizeMsg91Phone('9876543210')).toBe('919876543210');
    expect(normalizeMsg91Phone('+91 98765-43210')).toBe('919876543210');
    expect(normalizeMsg91Phone('+14155551234')).toBe('14155551234');
  });

  it('sends DLT SMS via /api/v5/flow and OTP via /api/v5/otp', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ type: 'success', request_id: 'req_123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const sms = Msg91SmsProvider({
      authKey: 'test-auth-key',
      senderId: 'UTKFNC',
      otpTemplateId: 'dlt-otp-1',
    });

    const otpRes = await sms.sendTemplate({
      to: '9876543210',
      templateKey: 'OTP_VERIFICATION',
      variables: { otp: '654321', minutes: '5' },
      idempotencyKey: 'idem-otp',
    });
    expect(otpRes.provider).toBe('msg91-sms');
    expect(otpRes.providerMessageId).toBe('req_123');
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/api/v5/otp?');

    const flowRes = await sms.sendTemplate({
      to: '+91 9876543210',
      templateKey: 'APP_RECEIVED',
      externalTemplateId: 'dlt-app-1',
      variables: { ref: 'UTK-APP-1' },
      idempotencyKey: 'idem-flow',
    });
    expect(flowRes.status).toBe('ACCEPTED');
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe('https://control.msg91.com/api/v5/flow');
  });

  it('sends Email via /api/v5/email/send and WhatsApp via /api/v5/whatsapp/', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ type: 'success', data: { unique_id: 'msg_456' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const service = createMsg91MessageService({
      authKey: 'test-auth-key',
      smsSenderId: 'UTKFNC',
      smsOtpTemplateId: 'dlt-otp-1',
      emailFromAddress: 'no-reply@utkarshfinance.net',
      emailDomain: 'utkarshfinance.net',
      whatsappIntegratedNumber: '919999999999',
      whatsappNamespace: 'ns_1',
    });

    const emailRes = await service.send({
      channel: MESSAGE_CHANNELS.EMAIL,
      to: 'user@example.com',
      subject: 'Welcome',
      text: 'Hello from Utkarsh',
    });
    expect(emailRes.status).toBe('SENT');
    expect(emailRes.delivery?.provider).toBe('msg91-email');
    expect(emailRes.delivery?.providerMessageId).toBe('msg_456');

    const waRes = await service.send({
      channel: MESSAGE_CHANNELS.WHATSAPP,
      to: '9876543210',
      templateKey: 'APP_APPROVED',
      variables: { name: 'Asha' },
    });
    expect(waRes.status).toBe('SENT');
    expect(waRes.delivery?.provider).toBe('msg91-whatsapp');
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      '/api/v5/whatsapp/whatsapp-outbound-message/bulk/'
    );
  });

  it('verifies MSG91 HMAC-SHA256 webhook signatures', () => {
    const secret = 'msg91-wh-secret';
    const rawBody = Buffer.from(JSON.stringify({ event: 'delivered' }), 'utf8');
    const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    const email = Msg91EmailProvider({
      authKey: 'k',
      fromAddress: 'a@b.com',
      domain: 'b.com',
      webhookSecret: secret,
    });
    const wa = Msg91WhatsAppProvider({
      authKey: 'k',
      integratedNumber: '919999999999',
      webhookSecret: secret,
    });

    expect(email.verifyWebhook(rawBody, sig)).toBe(true);
    expect(wa.verifyWebhook(rawBody, `sha256=${sig}`)).toBe(true);
    expect(wa.verifyWebhook(rawBody, 'invalid')).toBe(false);
  });
});
