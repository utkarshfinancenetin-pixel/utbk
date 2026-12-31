import { describe, it, expect, vi } from 'vitest';
import {
  MESSAGE_CHANNELS,
  MessageService,
  MockEmailProvider,
  MockSmsProvider,
  MockWhatsAppProvider,
  applyTemplateVariables,
  estimateSmsSegments,
  sanitizeSmsText,
} from '../src/index.js';

describe('MessageService', () => {
  it('sanitizes smart punctuation to GSM-7 and estimates segments', () => {
    const cleaned = sanitizeSmsText('“Hello” — it’s Utkarsh… • Welcome');
    expect(cleaned).toBe('"Hello" - it\'s Utkarsh... - Welcome');
    const seg = estimateSmsSegments(cleaned);
    expect(seg.isUnicode).toBe(false);
    expect(seg.segments).toBe(1);
  });

  it('interpolates flat and nested template variables safely', () => {
    const out = applyTemplateVariables(
      'Hi {user.name}, your code is {code} ({missing})',
      { user: { name: 'Asha' }, code: '1234' }
    );
    expect(out).toBe('Hi Asha, your code is 1234 ({missing})');
  });

  it('routes SMS, EMAIL, and WHATSAPP through the unified service', async () => {
    const sms = MockSmsProvider();
    const email = MockEmailProvider();
    const whatsapp = MockWhatsAppProvider();
    const service = MessageService({
      providers: { sms, email, whatsapp },
      retry: { maxAttempts: 2, baseDelayMs: 1 },
    });

    const batch = await service.sendBatch([
      {
        channel: MESSAGE_CHANNELS.SMS,
        to: '+919876543210',
        text: 'Hello {name}!',
        variables: { name: 'Ravi' },
        priority: 'URGENT',
      },
      {
        channel: MESSAGE_CHANNELS.EMAIL,
        to: 'ravi@example.com',
        subject: 'Welcome {name}',
        text: 'Your application is received.',
        variables: { name: 'Ravi' },
      },
      {
        channel: MESSAGE_CHANNELS.WHATSAPP,
        to: '+919876543210',
        templateKey: 'APP_RECEIVED',
        variables: { name: 'Ravi' },
      },
    ]);

    expect(batch.total).toBe(3);
    expect(batch.sent).toBe(3);
    expect(batch.failed).toBe(0);
    expect(sms.sentMessages).toHaveLength(1);
    expect(email.sentEmails).toHaveLength(1);
    expect(whatsapp.sentMessages).toHaveLength(1);
  });

  it('skips unsubscribed users without calling provider', async () => {
    const sms = MockSmsProvider();
    const service = MessageService({
      providers: {
        sms,
        email: MockEmailProvider(),
        whatsapp: MockWhatsAppProvider(),
      },
      isUnsubscribed: vi.fn(async () => true),
    });

    const res = await service.send({
      channel: MESSAGE_CHANNELS.SMS,
      to: '+919876543210',
      userId: 'user-1',
      text: 'Promo update',
    });

    expect(res.status).toBe('SKIPPED_UNSUBSCRIBED');
    expect(sms.sentMessages).toHaveLength(0);
  });
});
