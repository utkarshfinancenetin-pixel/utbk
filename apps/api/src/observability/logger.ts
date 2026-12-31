import { pino } from 'pino';

export function createLogger(nodeEnv: string) {
  return pino({
    level: nodeEnv === 'test' ? 'silent' : nodeEnv === 'production' ? 'info' : 'debug',
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        '*.password',
        '*.otp',
        '*.token',
        '*.refreshToken',
        '*.secret',
        '*.pan',
        '*.aadhaar',
      ],
      censor: '[REDACTED]',
    },
  });
}
