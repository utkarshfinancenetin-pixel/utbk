import { describe, expect, it } from 'vitest';
import { validateServerConfig } from '@utkarsh/config';
import {
  buildNotificationIdempotencyKey,
  normalizeNotificationChannel,
  parseNotificationPayload,
} from '../src/helpers/payload.helper.js';
import {
  renderTemplateString,
  resolveChannelVariables,
} from '../src/helpers/template.helper.js';
import {
  resolveEmailProvider,
  resolveSmsProvider,
  resolveWhatsAppProvider,
} from '../src/factories/messaging-provider.factory.js';

describe('Worker helpers', () => {
  it('parses notification payloads and normalizes channel safely', () => {
    expect(normalizeNotificationChannel('sms')).toBe('SMS');
    expect(normalizeNotificationChannel('UNKNOWN')).toBe('EMAIL');

    const parsed = parseNotificationPayload({
      channel: 'whatsapp',
      templateKey: 'APP_APPROVED',
      recipientContact: '+919876543210',
      variables: { name: 'Asha', amount: 50000 },
      ephemeralOtpRef: '123456',
    });

    expect(parsed.channel).toBe('WHATSAPP');
    expect(parsed.templateKey).toBe('APP_APPROVED');
    expect(parsed.variables).toEqual({ name: 'Asha', amount: '50000' });
    expect(parsed.ephemeralOtp).toBe('123456');
    expect(
      buildNotificationIdempotencyKey('evt-1', parsed.channel, parsed.templateKey)
    ).toBe('evt-1:WHATSAPP:APP_APPROVED');
  });

  it('renders both {{var}} and {var} placeholders in one pass', () => {
    const out = renderTemplateString('Hi {{name}}, ref {ref} ({missing})', {
      name: 'Ravi',
      ref: 'UTK-1',
    });
    expect(out).toBe('Hi Ravi, ref UTK-1 ()');
  });

  it('builds default email subject and OTP body when template is absent', () => {
    const vars = resolveChannelVariables({
      channel: 'EMAIL',
      templateKey: 'OTP_LOGIN',
      variables: { minutes: '10' },
      ephemeralOtp: '998877',
      template: null,
    });
    expect(vars.subject).toBe('Utkarsh Finance — OTP_LOGIN');
    expect(vars.body).toBe('Your verification code is 998877. Valid for 10 minutes.');
  });
});

describe('Worker messaging provider factory', () => {
  it('resolves MSG91 providers for all 3 channels when configured', () => {
    const config = validateServerConfig({
      NODE_ENV: 'test',
      SMS_PROVIDER: 'msg91',
      EMAIL_PROVIDER: 'msg91',
      WHATSAPP_PROVIDER: 'msg91',
      MSG91_AUTH_KEY: 'test-msg91-key',
      MSG91_SMS_SENDER_ID: 'UTKFNC',
      MSG91_SMS_OTP_TEMPLATE_ID: 'tpl-otp',
      MSG91_EMAIL_DOMAIN: 'utkarshfinance.net',
      MSG91_WHATSAPP_INTEGRATED_NUMBER: '919999999999',
    });

    expect(resolveSmsProvider(config).name).toBe('msg91-sms');
    expect(resolveEmailProvider(config).name).toBe('msg91-email');
    expect(resolveWhatsAppProvider(config).name).toBe('msg91-whatsapp');
  });

  it('falls back to mock providers when credentials are missing', () => {
    const config = validateServerConfig({
      NODE_ENV: 'test',
      SMS_PROVIDER: 'mock',
      EMAIL_PROVIDER: 'mock',
      WHATSAPP_PROVIDER: 'mock',
    });

    expect(resolveSmsProvider(config).name).toBe('mock-sms');
    expect(resolveEmailProvider(config).name).toBe('mock-email');
    expect(resolveWhatsAppProvider(config).name).toBe('mock-whatsapp');
  });
});
