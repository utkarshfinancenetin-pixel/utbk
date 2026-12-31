import { MESSAGE_CHANNELS } from '@utkarsh/integrations';
import type { NotificationChannel } from '../constants.js';

export interface NotificationTemplateLike {
  subject?: string | null;
  bodyTemplate?: string | null;
  externalTemplateId?: string | null;
}

/**
 * Renders both `{{var}}` and `{var}` placeholders in a single pass.
 */
export function renderTemplateString(
  raw: string,
  variables: Record<string, string>
): string {
  return raw.replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, (_match, doubleKey, singleKey) => {
    const key = (doubleKey ?? singleKey) as string;
    return variables[key] ?? '';
  });
}

export function resolveChannelVariables(params: {
  channel: NotificationChannel;
  templateKey: string;
  variables: Record<string, string>;
  ephemeralOtp?: string;
  template: NotificationTemplateLike | null;
}): Record<string, string> {
  const merged = params.ephemeralOtp
    ? { ...params.variables, otp: params.ephemeralOtp }
    : params.variables;

  if (params.channel !== MESSAGE_CHANNELS.EMAIL) {
    return merged;
  }

  const subject =
    merged.subject ||
    (params.template?.subject
      ? renderTemplateString(params.template.subject, merged)
      : `Utkarsh Finance — ${params.templateKey}`);

  const defaultBody = params.ephemeralOtp
    ? `Your verification code is ${params.ephemeralOtp}. Valid for ${merged.minutes || 5} minutes.`
    : `Update regarding ${params.templateKey}`;

  const body =
    merged.body ||
    (params.template?.bodyTemplate
      ? renderTemplateString(params.template.bodyTemplate, merged)
      : defaultBody);

  return { ...merged, subject, body };
}
