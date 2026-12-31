import crypto from 'node:crypto';

export function verifyMetaWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!appSecret || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const expectedHex = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody)
    .digest('hex');
  const providedHex = signatureHeader.slice('sha256='.length);
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(providedHex, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export interface MetaLeadPayload {
  externalLeadId: string;
  formId?: string;
  adId?: string;
  adsetId?: string;
  campaignId?: string;
  fullName?: string;
  phone?: string;
  email?: string;
  city?: string;
  productSlug?: string;
  requestedAmountRupees?: number;
  createdTime?: string;
}

export interface MetaLeadAdsClient {
  fetchLeadById(leadgenId: string): Promise<MetaLeadPayload | null>;
}

export function SandboxMetaLeadAdsClient(): MetaLeadAdsClient {
  return {
    async fetchLeadById(leadgenId: string): Promise<MetaLeadPayload | null> {
      return {
        externalLeadId: leadgenId,
        fullName: 'Meta Sandbox Lead',
        productSlug: 'msme-loan',
        createdTime: new Date().toISOString(),
      };
    },
  };
}

export function GraphMetaLeadAdsClient(accessToken: string): MetaLeadAdsClient {
  return {
    async fetchLeadById(leadgenId: string): Promise<MetaLeadPayload | null> {
      if (!accessToken) return null;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(leadgenId)}?fields=id,created_time,field_data,ad_id,adset_id,campaign_id,form_id`;
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Meta Graph API error (${res.status})`);
        }
        const data = (await res.json()) as {
          id: string;
          form_id?: string;
          ad_id?: string;
          adset_id?: string;
          campaign_id?: string;
          created_time?: string;
          field_data?: Array<{ name: string; values?: string[] }>;
        };
        const fields = Object.fromEntries(
          (data.field_data ?? []).map((f) => [f.name.toLowerCase(), f.values?.[0] ?? ''])
        );
        return {
          externalLeadId: data.id,
          formId: data.form_id,
          adId: data.ad_id,
          adsetId: data.adset_id,
          campaignId: data.campaign_id,
          createdTime: data.created_time,
          fullName: fields.full_name || fields.name || undefined,
          phone: fields.phone_number || fields.phone || undefined,
          email: fields.email || undefined,
          city: fields.city || undefined,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
