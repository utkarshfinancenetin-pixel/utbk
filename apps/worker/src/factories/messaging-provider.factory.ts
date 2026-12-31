import type { Logger } from 'pino';
import type { ServerConfig } from '@utkarsh/config';
import {
  MailpitEmailProvider,
  MessageService,
  MetaWhatsAppProvider,
  MockEmailProvider,
  MockSmsProvider,
  MockWhatsAppProvider,
  Msg91EmailProvider,
  Msg91SmsProvider,
  Msg91WhatsAppProvider,
  ResendEmailProvider,
  TwilioSmsProvider,
  type EmailProvider,
  type SmsProvider,
  type WhatsAppProvider,
} from '@utkarsh/integrations';

export interface ProviderOverrides {
  smsProvider?: SmsProvider;
  emailProvider?: EmailProvider;
  whatsappProvider?: WhatsAppProvider;
}

export interface ResolvedMessagingProviders {
  sms: SmsProvider;
  email: EmailProvider;
  whatsapp: WhatsAppProvider;
}

export function resolveSmsProvider(
  config: ServerConfig,
  override?: SmsProvider
): SmsProvider {
  if (override) return override;

  if (config.sms.provider === 'msg91' && config.msg91.authKey) {
    return Msg91SmsProvider({
      authKey: config.msg91.authKey,
      senderId: config.msg91.smsSenderId,
      otpTemplateId: config.msg91.smsOtpTemplateId || undefined,
      webhookSecret: config.msg91.webhookSecret || undefined,
    });
  }

  if (
    config.sms.provider === 'twilio' &&
    config.sms.twilioAccountSid &&
    config.sms.twilioAuthToken &&
    config.sms.twilioFromNumber
  ) {
    return TwilioSmsProvider({
      accountSid: config.sms.twilioAccountSid,
      authToken: config.sms.twilioAuthToken,
      fromNumber: config.sms.twilioFromNumber,
    });
  }

  return MockSmsProvider();
}

export function resolveEmailProvider(
  config: ServerConfig,
  override?: EmailProvider
): EmailProvider {
  if (override) return override;

  if (
    config.email.provider === 'msg91' &&
    config.msg91.authKey &&
    config.msg91.emailDomain
  ) {
    return Msg91EmailProvider({
      authKey: config.msg91.authKey,
      fromAddress: config.email.from,
      fromName: config.msg91.emailFromName,
      domain: config.msg91.emailDomain,
      webhookSecret: config.msg91.webhookSecret || undefined,
    });
  }

  if (config.email.provider === 'resend' && config.email.resendApiKey) {
    return ResendEmailProvider({
      apiKey: config.email.resendApiKey,
      fromAddress: config.email.from,
    });
  }

  if (config.email.provider === 'mailpit') {
    return MailpitEmailProvider(
      config.email.smtpHost,
      config.email.smtpPort,
      config.email.from
    );
  }

  return MockEmailProvider();
}

export function resolveWhatsAppProvider(
  config: ServerConfig,
  override?: WhatsAppProvider
): WhatsAppProvider {
  if (override) return override;

  if (
    config.whatsapp.provider === 'msg91' &&
    config.msg91.authKey &&
    config.msg91.whatsappIntegratedNumber
  ) {
    return Msg91WhatsAppProvider({
      authKey: config.msg91.authKey,
      integratedNumber: config.msg91.whatsappIntegratedNumber,
      namespace: config.msg91.whatsappNamespace || undefined,
      webhookSecret: config.msg91.webhookSecret || undefined,
    });
  }

  if (
    config.whatsapp.provider === 'meta' &&
    config.whatsapp.phoneNumberId &&
    config.whatsapp.accessToken
  ) {
    return MetaWhatsAppProvider({
      phoneNumberId: config.whatsapp.phoneNumberId,
      accessToken: config.whatsapp.accessToken,
      appSecret: config.meta.appSecret,
    });
  }

  return MockWhatsAppProvider();
}

export function createWorkerMessageService(
  config: ServerConfig,
  logger: Logger,
  overrides: ProviderOverrides = {}
): { service: MessageService; providers: ResolvedMessagingProviders } {
  const providers: ResolvedMessagingProviders = {
    sms: resolveSmsProvider(config, overrides.smsProvider),
    email: resolveEmailProvider(config, overrides.emailProvider),
    whatsapp: resolveWhatsAppProvider(config, overrides.whatsappProvider),
  };

  const service = MessageService({
    providers,
    defaultTimezone: config.appTimezone,
    logger: {
      info: (msg, meta) => logger.info(meta ?? {}, msg),
      warn: (msg, meta) => logger.warn(meta ?? {}, msg),
      error: (msg, meta) => logger.error(meta ?? {}, msg),
    },
  });

  return { service, providers };
}
