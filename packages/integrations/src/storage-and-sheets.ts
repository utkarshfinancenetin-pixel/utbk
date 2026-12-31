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

export interface DocumentObjectData {
  body: Buffer;
  contentType: string;
}

export interface DocumentStorageProvider {
  readonly name: string;
  createUploadIntent(params: {
    applicationId: string;
    documentId: string;
    mimeType: string;
    maxBytes: number;
  }): Promise<DocumentUploadIntentResult>;
  putObject(params: {
    applicationId: string;
    documentId: string;
    mimeType: string;
    body: Buffer;
  }): Promise<{ objectKey: string; byteSize: number; sha256Checksum: string }>;
  getObject(objectKey: string): Promise<DocumentObjectData>;
  createDownloadUrl(objectKey: string, ttlSeconds?: number): Promise<string>;
  verifyMagicBytes(headerBytes: Buffer, declaredMime: string): boolean;
  deleteObject(objectKey: string): Promise<void>;
}

export function MockDocumentStorageProvider(): DocumentStorageProvider {
  const memoryObjects = new Map<string, DocumentObjectData>();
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
    async putObject(params: {
      applicationId: string;
      documentId: string;
      mimeType: string;
      body: Buffer;
    }) {
      const ext =
        params.mimeType === 'application/pdf'
          ? 'pdf'
          : params.mimeType === 'image/png'
            ? 'png'
            : 'jpg';
      const objectKey = `ap-south-1/private/${params.applicationId}/${params.documentId}-${crypto.randomUUID()}.${ext}`;
      memoryObjects.set(objectKey, { body: params.body, contentType: params.mimeType });
      return {
        objectKey,
        byteSize: params.body.length,
        sha256Checksum: crypto.createHash('sha256').update(params.body).digest('hex'),
      };
    },
    async getObject(objectKey: string): Promise<DocumentObjectData> {
      const found = memoryObjects.get(objectKey);
      if (!found) throw new Error('Document object not found in storage');
      return found;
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
