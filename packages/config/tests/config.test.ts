import { describe, it, expect } from 'vitest';
import { getLocalBusinessDate, validateServerConfig } from '../src/index.js';

describe('@utkarsh/config validation', () => {
  it('defaults compliance feature flags to false', () => {
    const cfg = validateServerConfig({ NODE_ENV: 'development' });
    expect(cfg.features.sensitiveDocuments).toBe(false);
    expect(cfg.features.lenderHandoff).toBe(false);
    expect(cfg.features.customerPaymentCollection).toBe(false);
    expect(cfg.features.realSms).toBe(false);
    expect(cfg.features.realEmail).toBe(false);
  });

  it('rejects real SMS flag without credentials', () => {
    expect(() =>
      validateServerConfig({
        NODE_ENV: 'development',
        FEATURE_REAL_SMS: 'true',
        SMS_PROVIDER: 'mock',
      })
    ).toThrow(/FEATURE_REAL_SMS/);
  });

  it('computes IST local business date cleanly', () => {
    const utcEvening = new Date('2026-01-15T20:00:00.000Z'); // 2026-01-16 01:30 IST
    expect(getLocalBusinessDate(utcEvening, 'Asia/Kolkata')).toBe('2026-01-16');
  });
});
