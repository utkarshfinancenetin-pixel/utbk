import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
  MockDocumentStorageProvider,
  MockSmsProvider,
  verifyMetaWebhookSignature,
} from '../src/index.js';

describe('@utkarsh/integrations adapters', () => {
  it('verifies Meta webhook SHA-256 signature on raw body', () => {
    const secret = 'test-meta-app-secret';
    const rawBody = Buffer.from(JSON.stringify({ object: 'page', entry: [] }), 'utf8');
    const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    expect(verifyMetaWebhookSignature(rawBody, sig, secret)).toBe(true);
    expect(verifyMetaWebhookSignature(rawBody, 'sha256=deadbeef', secret)).toBe(false);
    expect(verifyMetaWebhookSignature(rawBody, undefined, secret)).toBe(false);
  });

  it('verifies PDF/JPEG/PNG magic bytes safely', () => {
    const storage = MockDocumentStorageProvider();
    expect(storage.verifyMagicBytes(Buffer.from('%PDF-1.7'), 'application/pdf')).toBe(true);
    expect(storage.verifyMagicBytes(Buffer.from('MZ90'), 'application/pdf')).toBe(false);
  });

  it('records masked test SMS without leaking raw numbers', async () => {
    const sms = MockSmsProvider();
    const res = await sms.sendTransactional({
      to: '+918273078351',
      text: 'Test message',
      idempotencyKey: 'idem-1',
    });
    expect(res.simulated).toBe(true);
    expect(sms.sentMessages[0]?.toMasked).toBe('+91 ******8351');
  });
});
