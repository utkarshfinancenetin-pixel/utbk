import { describe, it, expect } from 'vitest';
import { validateServerConfig } from '@utkarsh/config';

describe('@utkarsh/worker configuration', () => {
  it('validates worker environment defaults cleanly', () => {
    const cfg = validateServerConfig({ NODE_ENV: 'test' });
    expect(cfg.appTimezone).toBe('Asia/Kolkata');
  });
});
