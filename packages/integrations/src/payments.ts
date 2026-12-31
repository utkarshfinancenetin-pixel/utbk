import crypto from 'node:crypto';
import type { PaymentStatus } from '@utkarsh/contracts';

export interface VerifiedPaymentWebhookEvent {
  providerEventId: string;
  providerOrderId: string;
  providerTransactionId: string;
  amountPaise: number;
  currency: string;
  targetStatus: Extract<PaymentStatus, 'SUCCESS_VERIFIED' | 'FAILED' | 'REFUNDED' | 'DISPUTED'>;
  accountRefMasked?: string;
}

export interface PaymentGatewayAdapter {
  readonly providerName: string;
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean;
  signSandboxPayload?(rawBody: string | Buffer): string;
}

export function DisabledPaymentGatewayAdapter(): PaymentGatewayAdapter {
  return {
    providerName: 'disabled',
    verifyWebhookSignature(): boolean {
      return false;
    },
  };
}

export function SandboxPaymentGatewayAdapter(
  webhookSecret: string,
  providerName = 'sandbox'
): PaymentGatewayAdapter {
  return {
    providerName,
    verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
      if (!webhookSecret || !signatureHeader) return false;
      const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
      const cleanSig = signatureHeader.replace(/^sha256=/, '').trim();
      const expectedBuf = Buffer.from(expected, 'utf8');
      const actualBuf = Buffer.from(cleanSig, 'utf8');
      if (expectedBuf.length !== actualBuf.length) return false;
      return crypto.timingSafeEqual(expectedBuf, actualBuf);
    },
    signSandboxPayload(rawBody: string | Buffer): string {
      return crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    },
  };
}
