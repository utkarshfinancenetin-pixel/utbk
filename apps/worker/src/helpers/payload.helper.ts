import {
  NOTIFICATION_CHANNELS,
  type NotificationChannel,
} from '../constants.js';

export interface ParsedNotificationPayload {
  channel: NotificationChannel;
  templateKey: string;
  recipientContact: string;
  recipientUserId: string | null;
  customerId: string | null;
  variables: Record<string, string>;
  ephemeralOtp?: string;
  title: string;
  message: string;
  actionUrl: string | null;
}

const VALID_CHANNELS = new Set<string>(Object.values(NOTIFICATION_CHANNELS));

export function readOptionalString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value;
  }
  return null;
}

export function readStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined && v !== null) {
      out[k] = String(v);
    }
  }
  return out;
}

export function normalizeNotificationChannel(raw: unknown): NotificationChannel {
  const upper = typeof raw === 'string' ? raw.toUpperCase() : '';
  return VALID_CHANNELS.has(upper)
    ? (upper as NotificationChannel)
    : NOTIFICATION_CHANNELS.EMAIL;
}

export function parseNotificationPayload(
  payload: Record<string, unknown>
): ParsedNotificationPayload {
  const otp = readOptionalString(payload.ephemeralOtpRef) ?? undefined;
  return {
    channel: normalizeNotificationChannel(payload.channel),
    templateKey: readOptionalString(payload.templateKey) ?? 'GENERIC',
    recipientContact: readOptionalString(payload.recipientContact) ?? '',
    recipientUserId: readOptionalString(payload.recipientUserId),
    customerId: readOptionalString(payload.customerId),
    variables: readStringRecord(payload.variables),
    ephemeralOtp: otp,
    title: readOptionalString(payload.title) ?? 'Update',
    message: readOptionalString(payload.message) ?? '',
    actionUrl: readOptionalString(payload.actionUrl),
  };
}

export function buildNotificationIdempotencyKey(
  eventId: string,
  channel: NotificationChannel,
  templateKey: string
): string {
  return `${eventId}:${channel}:${templateKey}`;
}
