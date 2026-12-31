import crypto from 'node:crypto';
import { maskEmail, maskPhone } from '@utkarsh/contracts';
import type {
  DeliveryResult,
  EmailProvider,
  SmsProvider,
} from './communications.js';
import type { WhatsAppProvider } from './messaging-providers.js';

// =========================================================================
// FIXED CHANNELS (matches schema.prisma MessageChannel for external sends)
// =========================================================================

export const MESSAGE_CHANNELS = {
  SMS: 'SMS',
  EMAIL: 'EMAIL',
  WHATSAPP: 'WHATSAPP',
} as const;

export type ExternalMessageChannel =
  (typeof MESSAGE_CHANNELS)[keyof typeof MESSAGE_CHANNELS];

export type MessagePriority = 'URGENT' | 'NORMAL';

export interface MessageLogger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export interface SendMessageInput {
  channel: ExternalMessageChannel;
  to: string;
  /** Optional priority. 'URGENT' (e.g. OTP/security alerts) bypasses quiet hours. */
  priority?: MessagePriority;
  /** Use templateKey for provider-approved templates (e.g. DLT SMS, Meta WA, Brevo/Resend). */
  templateKey?: string;
  externalTemplateId?: string;
  variables?: Record<string, string>;
  /** For transactional/free-form sends. */
  subject?: string;
  text?: string;
  html?: string;
  locale?: string;
  /** Optional IANA timezone for quiet-hours calculation (defaults to Asia/Kolkata). */
  timezone?: string;
  /** Set true to enforce 22:00–08:00 quiet hours for SMS/WhatsApp. */
  respectQuietHours?: boolean;
  /** Optional user identifier for unsubscribe checking. */
  userId?: string;
  /** Deterministic idempotency key (auto-generated if omitted). */
  idempotencyKey?: string;
}

export type MessageDispatchStatus =
  | 'SENT'
  | 'SKIPPED_UNSUBSCRIBED'
  | 'DEFERRED_QUIET_HOURS'
  | 'FAILED';

export interface MessageDispatchResult {
  status: MessageDispatchStatus;
  channel: ExternalMessageChannel;
  toMasked: string;
  idempotencyKey: string;
  delivery?: DeliveryResult;
  deferredUntil?: string;
  smsSegments?: number;
  smsIsUnicode?: boolean;
  error?: string;
  attempts: number;
}

export interface BatchMessageResult {
  total: number;
  sent: number;
  skipped: number;
  deferred: number;
  failed: number;
  results: MessageDispatchResult[];
}

export interface MessageServiceConfig {
  providers: {
    sms: SmsProvider;
    email: EmailProvider;
    whatsapp: WhatsAppProvider;
  };
  defaultTimezone?: string;
  quietHours?: {
    startHour: number; // default 22 (10 PM)
    endHour: number; // default 8 (8 AM)
  };
  retry?: {
    maxAttempts: number; // default 2
    baseDelayMs: number; // default 150
  };
  /** Optional hook to check user opt-out / unsubscribe status. */
  isUnsubscribed?: (
    userId: string,
    channel: ExternalMessageChannel,
    templateKey?: string
  ) => Promise<boolean>;
  /** Optional PII-safe logger. */
  logger?: MessageLogger;
}

// =========================================================================
// PURE HELPERS (GSM-7 sanitizer, segment estimator, templating, quiet hours)
// =========================================================================

/**
 * Replaces smart punctuation & unicode spaces with GSM-7 equivalents so SMS
 * stays at 160 chars/segment instead of dropping to 70 chars/segment (UCS-2).
 */
export function sanitizeSmsText(message: string): string {
  if (!message) return '';
  return message
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F]/g, ' ')
    .replace(/[\u2022\u2023\u25E6]/g, '-')
    .trim();
}

const NON_GSM7_REGEX =
  /[^A-Za-z0-9@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ^{}\\[~\]|€ÆæßÉ !"#¤%&'()*+,-./:;<=>?¡ÄÖÑÜ§¿äöñüà]/;
const GSM7_EXTENDED_REGEX = /[\^{}\\[~\]|€]/g;

export function estimateSmsSegments(message: string): {
  segments: number;
  effectiveLength: number;
  isUnicode: boolean;
} {
  if (!message) return { segments: 1, effectiveLength: 0, isUnicode: false };
  const isUnicode = NON_GSM7_REGEX.test(message);
  if (isUnicode) {
    return {
      segments: message.length <= 70 ? 1 : Math.ceil(message.length / 67),
      effectiveLength: message.length,
      isUnicode: true,
    };
  }
  const extendedCount = (message.match(GSM7_EXTENDED_REGEX) ?? []).length;
  const effectiveLength = message.length + extendedCount;
  return {
    segments: effectiveLength <= 160 ? 1 : Math.ceil(effectiveLength / 153),
    effectiveLength,
    isUnicode: false,
  };
}

/**
 * Single-pass template variable interpolation supporting `{name}` and `{user.name}`.
 */
export function applyTemplateVariables(
  template: string,
  variables: Record<string, unknown>
): string {
  if (!template) return '';
  return template.replace(/\{([\w.]+)\}/g, (match, rawKey: string) => {
    const parts = rawKey.split('.');
    let cursor: unknown = variables;
    for (const part of parts) {
      if (cursor === null || typeof cursor !== 'object') return match;
      cursor = (cursor as Record<string, unknown>)[part];
    }
    if (cursor === undefined || cursor === null) return match;
    return String(cursor);
  });
}

function getLocalHourInTimezone(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    hour: '2-digit',
  });
  const hourStr = formatter.format(date);
  const hour = Number.parseInt(hourStr, 10);
  return Number.isNaN(hour) ? date.getUTCHours() : hour % 24;
}

/**
 * Uses native Intl.DateTimeFormat (no extra date-fns-tz dependency) to check
 * whether `now` falls inside quiet hours and returns the next allowed UTC time.
 */
export function getQuietHoursDeferral(
  now: Date,
  timeZone: string,
  startHour: number,
  endHour: number
): Date | null {
  const localHour = getLocalHourInTimezone(now, timeZone);
  const inQuietHours =
    startHour > endHour
      ? localHour >= startHour || localHour < endHour
      : localHour >= startHour && localHour < endHour;

  if (!inQuietHours) return null;

  // Approximate next allowed hour by stepping forward in whole hours until localHour === endHour.
  const next = new Date(now.getTime());
  next.setUTCMinutes(0, 0, 0);
  for (let i = 1; i <= 24; i++) {
    next.setUTCHours(next.getUTCHours() + 1);
    if (getLocalHourInTimezone(next, timeZone) === endHour) {
      return next;
    }
  }
  return next;
}

function maskRecipient(channel: ExternalMessageChannel, to: string): string {
  return channel === MESSAGE_CHANNELS.EMAIL ? maskEmail(to) : maskPhone(to);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('abort') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504')
  );
}

// =========================================================================
// MESSAGE SERVICE FACTORY (NO class — follows repo coding rules)
// =========================================================================

export type MessageService = ReturnType<typeof MessageService>;

export function MessageService(config: MessageServiceConfig) {
  const defaultTimezone = config.defaultTimezone ?? 'Asia/Kolkata';
  const quietStart = config.quietHours?.startHour ?? 22;
  const quietEnd = config.quietHours?.endHour ?? 8;
  const maxAttempts = Math.max(1, config.retry?.maxAttempts ?? 2);
  const baseDelayMs = Math.max(0, config.retry?.baseDelayMs ?? 150);
  const log = config.logger;

  async function dispatchWithRetry(
    input: SendMessageInput,
    idempotencyKey: string,
    sanitizedText?: string
  ): Promise<{ delivery: DeliveryResult; attempts: number }> {
    const providerMap = {
      [MESSAGE_CHANNELS.SMS]: config.providers.sms,
      [MESSAGE_CHANNELS.EMAIL]: config.providers.email,
      [MESSAGE_CHANNELS.WHATSAPP]: config.providers.whatsapp,
    } as const;
    const provider = providerMap[input.channel];

    const sendOnce = (): Promise<DeliveryResult> => {
      if (input.templateKey) {
        return provider.sendTemplate({
          to: input.to,
          templateKey: input.templateKey,
          externalTemplateId: input.externalTemplateId,
          variables: input.variables ?? {},
          idempotencyKey,
          locale: input.locale,
        });
      }

      const rawText = sanitizedText ?? input.text ?? '';
      const vars = input.variables;
      return provider.sendTransactional({
        to: input.to,
        subject: input.subject && vars ? applyTemplateVariables(input.subject, vars) : input.subject,
        text: vars ? applyTemplateVariables(rawText, vars) : rawText,
        html: input.html && vars ? applyTemplateVariables(input.html, vars) : input.html,
        idempotencyKey,
      });
    };

    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return { delivery: await sendOnce(), attempts: attempt };
      } catch (err) {
        lastError = err;
        const canRetry = attempt < maxAttempts && isRetryableError(err);
        if (!canRetry) break;
        const jitter = Math.floor(Math.random() * 50);
        await sleep(baseDelayMs * 2 ** (attempt - 1) + jitter);
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  async function send(input: SendMessageInput): Promise<MessageDispatchResult> {
    const idempotencyKey =
      input.idempotencyKey ?? `${input.channel.toLowerCase()}_${crypto.randomUUID()}`;
    const toMasked = maskRecipient(input.channel, input.to);

    if (!input.to?.trim()) {
      return {
        status: 'FAILED',
        channel: input.channel,
        toMasked,
        idempotencyKey,
        error: 'Recipient is required',
        attempts: 0,
      };
    }

    if (!input.templateKey && !input.text && !input.html) {
      return {
        status: 'FAILED',
        channel: input.channel,
        toMasked,
        idempotencyKey,
        error: 'Either templateKey or text/html content is required',
        attempts: 0,
      };
    }

    // 1. Unsubscribe / opt-out guard
    if (input.userId && config.isUnsubscribed) {
      const blocked = await config.isUnsubscribed(
        input.userId,
        input.channel,
        input.templateKey
      );
      if (blocked) {
        log?.warn('Skipping message: user unsubscribed', {
          channel: input.channel,
          toMasked,
          templateKey: input.templateKey,
        });
        return {
          status: 'SKIPPED_UNSUBSCRIBED',
          channel: input.channel,
          toMasked,
          idempotencyKey,
          attempts: 0,
        };
      }
    }

    // 2. Quiet-hours guard (non-urgent SMS / WhatsApp only)
    const isQuietChannel =
      input.channel === MESSAGE_CHANNELS.SMS ||
      input.channel === MESSAGE_CHANNELS.WHATSAPP;
    if (
      isQuietChannel &&
      input.respectQuietHours &&
      input.priority !== 'URGENT'
    ) {
      const tz = input.timezone ?? defaultTimezone;
      const deferred = getQuietHoursDeferral(new Date(), tz, quietStart, quietEnd);
      if (deferred) {
        log?.info('Deferring message due to quiet hours', {
          channel: input.channel,
          toMasked,
          deferredUntil: deferred.toISOString(),
        });
        return {
          status: 'DEFERRED_QUIET_HOURS',
          channel: input.channel,
          toMasked,
          idempotencyKey,
          deferredUntil: deferred.toISOString(),
          attempts: 0,
        };
      }
    }

    // 3. SMS GSM-7 sanitization & segment estimate
    let sanitizedText: string | undefined;
    let smsSegments: number | undefined;
    let smsIsUnicode: boolean | undefined;
    if (input.channel === MESSAGE_CHANNELS.SMS && input.text) {
      sanitizedText = sanitizeSmsText(
        input.variables
          ? applyTemplateVariables(input.text, input.variables)
          : input.text
      );
      const seg = estimateSmsSegments(sanitizedText);
      smsSegments = seg.segments;
      smsIsUnicode = seg.isUnicode;
      if (seg.segments > 1) {
        log?.warn('SMS exceeds 1 segment', {
          toMasked,
          segments: seg.segments,
          isUnicode: seg.isUnicode,
          effectiveLength: seg.effectiveLength,
        });
      }
    }

    // 4. Dispatch with retry & PII-safe logging
    try {
      const { delivery, attempts } = await dispatchWithRetry(
        input,
        idempotencyKey,
        sanitizedText
      );
      log?.info('Message dispatched', {
        channel: input.channel,
        provider: delivery.provider,
        providerMessageId: delivery.providerMessageId,
        toMasked,
        attempts,
        simulated: delivery.simulated,
      });
      return {
        status: 'SENT',
        channel: input.channel,
        toMasked,
        idempotencyKey,
        delivery,
        smsSegments,
        smsIsUnicode,
        attempts,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Message send failed';
      log?.error('Message dispatch failed', {
        channel: input.channel,
        toMasked,
        error: message,
      });
      return {
        status: 'FAILED',
        channel: input.channel,
        toMasked,
        idempotencyKey,
        smsSegments,
        smsIsUnicode,
        error: message,
        attempts: maxAttempts,
      };
    }
  }

  /**
   * Concurrency-bounded batch send using Promise.allSettled (unlike Promise.any,
   * reports exact per-recipient status without silently dropping failures).
   */
  async function sendBatch(
    messages: SendMessageInput[],
    options?: { concurrency?: number }
  ): Promise<BatchMessageResult> {
    const concurrency = Math.max(1, Math.min(options?.concurrency ?? 5, 25));
    const results: MessageDispatchResult[] = new Array(messages.length);
    let cursor = 0;

    async function worker(): Promise<void> {
      while (cursor < messages.length) {
        const index = cursor++;
        results[index] = await send(messages[index]!);
      }
    }

    const workers = Array.from(
      { length: Math.min(concurrency, messages.length) },
      () => worker()
    );
    await Promise.allSettled(workers);

    const counts: Record<MessageDispatchStatus, number> = {
      SENT: 0,
      SKIPPED_UNSUBSCRIBED: 0,
      DEFERRED_QUIET_HOURS: 0,
      FAILED: 0,
    };
    for (const r of results) {
      counts[r.status]++;
    }

    return {
      total: messages.length,
      sent: counts.SENT,
      skipped: counts.SKIPPED_UNSUBSCRIBED,
      deferred: counts.DEFERRED_QUIET_HOURS,
      failed: counts.FAILED,
      results,
    };
  }

  return {
    send,
    sendBatch,
    sanitizeSmsText,
    estimateSmsSegments,
    applyTemplateVariables,
    getQuietHoursDeferral,
  };
}
