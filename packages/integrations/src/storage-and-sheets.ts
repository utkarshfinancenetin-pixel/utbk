import crypto from 'node:crypto';

export interface GoogleSheetSyncPayload {
  formType: 'loan_application' | 'contact_enquiry';
  applicationId?: string;
  fullName?: string;
  name?: string;
  phone?: string;
  email?: string;
  city?: string;
  loanType?: string;
  loanAmount?: number;
  employmentType?: string;
  monthlyIncome?: number;
  subject?: string;
  message?: string;
}

export interface GoogleSheetsMirrorAdapter {
  syncEnquiryOneWay(payload: GoogleSheetSyncPayload): Promise<{ synced: boolean; reason?: string }>;
}

export function GoogleSheetsMirrorAdapter(
  enabled: boolean,
  webAppUrl: string
): GoogleSheetsMirrorAdapter {
  return {
    async syncEnquiryOneWay(payload: GoogleSheetSyncPayload): Promise<{ synced: boolean; reason?: string }> {
      if (!enabled || !webAppUrl) {
        return { synced: false, reason: 'GOOGLE_SHEET_SYNC_DISABLED' };
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(webAppUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        return { synced: res.ok, reason: res.ok ? undefined : `HTTP_${res.status}` };
      } catch (err) {
        return { synced: false, reason: err instanceof Error ? err.message : 'NETWORK_ERROR' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export interface DocumentUploadIntentResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}

export interface DocumentStorageProvider {
  readonly name: string;
  createUploadIntent(params: {
    applicationId: string;
    documentId: string;
    mimeType: string;
    maxBytes: number;
  }): Promise<DocumentUploadIntentResult>;
  createDownloadUrl(objectKey: string, ttlSeconds?: number): Promise<string>;
  verifyMagicBytes(headerBytes: Buffer, declaredMime: string): boolean;
  deleteObject(objectKey: string): Promise<void>;
}

export function MockDocumentStorageProvider(): DocumentStorageProvider {
  return {
    name: 'mock-india-vault',
    async createUploadIntent(params: {
      applicationId: string;
      documentId: string;
      mimeType: string;
      maxBytes: number;
    }): Promise<DocumentUploadIntentResult> {
      const objectKey = `ap-south-1/private/${params.applicationId}/${crypto.randomUUID()}`;
      return {
        objectKey,
        uploadUrl: `sandbox-storage://upload/${objectKey}`,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      };
    },
    async createDownloadUrl(objectKey: string, _ttlSeconds = 120): Promise<string> {
      return `sandbox-storage://download/${objectKey}?signed=${crypto.randomBytes(8).toString('hex')}`;
    },
    verifyMagicBytes(headerBytes: Buffer, declaredMime: string): boolean {
      if (headerBytes.length < 4) return false;
      if (declaredMime === 'application/pdf') {
        return headerBytes.subarray(0, 4).toString('ascii') === '%PDF';
      }
      if (declaredMime === 'image/png') {
        return (
          headerBytes[0] === 0x89 &&
          headerBytes[1] === 0x50 &&
          headerBytes[2] === 0x4e &&
          headerBytes[3] === 0x47
        );
      }
      if (declaredMime === 'image/jpeg') {
        return headerBytes[0] === 0xff && headerBytes[1] === 0xd8 && headerBytes[2] === 0xff;
      }
      return false;
    },
    async deleteObject(_objectKey: string): Promise<void> {
      return;
    },
  };
}

export function verifyHmacSha256Signature(
  rawBody: Buffer,
  signature: string | undefined,
  secret: string
): boolean {
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const cleanSig = signature.replace(/^sha256=/, '');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(cleanSig, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
