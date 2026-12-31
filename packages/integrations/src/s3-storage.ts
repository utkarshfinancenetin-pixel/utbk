import crypto from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type {
  DocumentStorageProvider,
  DocumentUploadIntentResult,
} from './storage-and-sheets.js';

export interface S3StorageConfig {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint?: string;
}

export function S3DocumentStorageProvider(cfg: S3StorageConfig): DocumentStorageProvider {
  const region = cfg.region || 'ap-south-1';

  const s3 = new S3Client({
    region,
    ...(cfg.endpoint ? { endpoint: cfg.endpoint, forcePathStyle: true } : {}),
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });

  return {
    name: `s3-${region}`,

    async createUploadIntent(params: {
      applicationId: string;
      documentId: string;
      mimeType: string;
      maxBytes: number;
    }): Promise<DocumentUploadIntentResult> {
      if (!cfg.bucket || !cfg.accessKeyId || !cfg.secretAccessKey) {
        throw new Error('S3 document storage credentials are not configured');
      }
      const ext =
        params.mimeType === 'application/pdf'
          ? 'pdf'
          : params.mimeType === 'image/png'
            ? 'png'
            : 'jpg';
      const objectKey = `${region}/private/${params.applicationId}/${params.documentId}-${crypto.randomUUID()}.${ext}`;
      const command = new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: objectKey,
        ContentType: params.mimeType,
      });
      const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
      return {
        objectKey,
        uploadUrl,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      };
    },

    async createDownloadUrl(objectKey: string, ttlSeconds = 120): Promise<string> {
      if (!cfg.bucket || !cfg.accessKeyId || !cfg.secretAccessKey) {
        throw new Error('S3 document storage credentials are not configured');
      }
      const command = new GetObjectCommand({
        Bucket: cfg.bucket,
        Key: objectKey,
      });
      return getSignedUrl(s3, command, {
        expiresIn: Math.min(Math.max(ttlSeconds, 60), 3600),
      });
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

    async deleteObject(objectKey: string): Promise<void> {
      if (!cfg.bucket || !cfg.accessKeyId || !cfg.secretAccessKey) {
        throw new Error('S3 document storage credentials are not configured');
      }
      await s3.send(
        new DeleteObjectCommand({
          Bucket: cfg.bucket,
          Key: objectKey,
        })
      );
    },
  };
}
