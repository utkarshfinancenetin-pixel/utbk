import crypto from 'node:crypto';
import {
  OUTBOX_EVENT_TYPES,
  PERMISSIONS,
  PRODUCT_TITLE_TO_SLUG,
  CSV_IMPORT_LIMITS,
  maskEmail,
  maskPhone,
  normalizeIndianPhone,
  rupeesToPaise,
  type LeadSummaryDto,
} from '@utkarsh/contracts';
import { BadInputError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { assertPermission, hasPermission, type AuthActorContext } from '../../shared/rbac.js';
import { assertLeadTransition, buildOutboxEvent } from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { OutboxStorePort } from '../identity/identity.ports.js';
import type { LeadDetailDto, LeadListFilter, LeadRecord, LeadRepositoryPort } from './leads.ports.js';

export function resolveProductSlug(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();
  if (Object.values(PRODUCT_TITLE_TO_SLUG).includes(trimmed)) return trimmed;
  return PRODUCT_TITLE_TO_SLUG[trimmed] ?? null;
}

export function toLeadSummaryDto(lead: LeadRecord): LeadSummaryDto {
  return {
    id: lead.id,
    referenceCode: lead.referenceCode,
    fullName: lead.fullName,
    phoneMasked: lead.phoneE164,
    emailMasked: lead.email ? maskEmail(lead.email) : null,
    productSlug: lead.productSlug,
    productName: lead.productSlug ? lead.productSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : null,
    requestedAmountPaise: lead.requestedAmountPaise,
    stateName: lead.stateCode,
    cityName: lead.cityName,
    source: lead.source,
    status: lead.status,
    consentMarketing: lead.consentMarketing,
    consentOptOut: lead.consentOptOut,
    assignedStaffId: lead.assignedStaffId,
    assignedStaffName: lead.assignedStaffName,
    nextFollowUpAt: lead.nextFollowUpAt,
    lastContactedAt: lead.lastContactedAt,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    version: lead.version,
  };
}

export interface CsvImportRowInput {
  fullName: string;
  phone: string;
  email?: string;
  product?: string;
  requestedAmountRupees?: number;
  stateCode?: string;
  city?: string;
  externalId?: string;
  consentContact?: boolean;
}

export function parseLeadCsvText(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw BadInputError('CSV must include a header row and at least one data row');
  }
  if (lines.length > CSV_IMPORT_LIMITS.MAX_ROWS + 1) {
    throw BadInputError(`CSV import is capped at ${CSV_IMPORT_LIMITS.MAX_ROWS} rows per batch`);
  }
  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]!;
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]!).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, '_'));
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i += 1) {
    const values = splitLine(lines[i]!);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    rows.push(obj);
  }
  return rows;
}

export type LeadsService = ReturnType<typeof LeadsService>;

export function LeadsService(
  uow: UnitOfWork,
  repo: LeadRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort
) {
  return {
    async createLead(params: {
    fullName: string;
    phone: string;
    email?: string | null;
    product?: string | null;
    requestedAmountRupees?: number | null;
    stateCode?: string | null;
    city?: string | null;
    languagePreference?: string;
    source: 'WEBSITE' | 'META_ADS' | 'MANUAL' | 'CSV_IMPORT';
    sourceExternalId?: string | null;
    campaignId?: string | null;
    adsetId?: string | null;
    adId?: string | null;
    formId?: string | null;
    utmParams?: Record<string, string>;
    consentContact: boolean;
    consentMarketing?: boolean;
    ipAddress?: string | null;
    requestId: string;
    actorUserId?: string | null;
    suppressAllocationNotification?: boolean;
  }): Promise<{ lead: LeadRecord; deduplicated: boolean; duplicateFlagged: boolean }> {
    if (!params.consentContact) {
      throw BadInputError('Explicit contact consent is required before storing an enquiry');
    }

    const phoneE164 = normalizeIndianPhone(params.phone);
    if (!phoneE164) {
      throw BadInputError('Invalid 10-digit Indian mobile number', [
        { field: 'phone', message: 'Please provide a valid 10-digit Indian mobile number' },
      ]);
    }
    const emailNorm = params.email?.trim() ? params.email.trim().toLowerCase() : null;
    const productSlug = resolveProductSlug(params.product);
    const amountPaise =
      params.requestedAmountRupees && params.requestedAmountRupees > 0
        ? rupeesToPaise(params.requestedAmountRupees)
        : null;

    return uow.runInTransaction(async (tx) => {
      if (params.sourceExternalId) {
        const existingByExternal = await repo.findBySourceExternalId(
          params.source,
          params.sourceExternalId,
          tx
        );
        if (existingByExternal) {
          return { lead: existingByExternal, deduplicated: true, duplicateFlagged: false };
        }
      }

      const duplicateCandidate = await repo.findRecentDuplicateCandidate(phoneE164, emailNorm, tx);
      const initialStatus = duplicateCandidate ? 'DUPLICATE_REVIEW' : 'QUEUED';

      const created = await repo.insertLead(
        {
          fullName: params.fullName.trim(),
          phoneE164,
          email: emailNorm,
          productSlug,
          requestedAmountPaise: amountPaise,
          stateCode: params.stateCode?.trim().toUpperCase() || null,
          cityName: params.city?.trim() || null,
          languagePreference: params.languagePreference || 'en',
          source: params.source,
          sourceExternalId: params.sourceExternalId ?? null,
          campaignId: params.campaignId ?? null,
          adsetId: params.adsetId ?? null,
          adId: params.adId ?? null,
          formId: params.formId ?? null,
          utmParams: params.utmParams ?? {},
          consentMarketing: Boolean(params.consentMarketing),
          consentEvidence: {
            source: params.source,
            consentVersion: 'v1.0',
            capturedAt: new Date().toISOString(),
            ipAddress: params.ipAddress ?? null,
          },
          status: initialStatus,
          duplicateOfLeadId: duplicateCandidate?.id ?? null,
          actorUserId: params.actorUserId ?? null,
        },
        tx
      );

      if (params.sourceExternalId) {
        await repo.recordSourceEvent(
          {
            leadId: created.id,
            source: params.source,
            externalEventId: params.sourceExternalId,
            sanitizedPayload: {
              campaignId: params.campaignId ?? null,
              formId: params.formId ?? null,
            },
          },
          tx
        );
      }

      await repo.recordConsent(
        {
          leadId: created.id,
          purpose: 'LEAD_CONTACT',
          granted: true,
          source: params.source,
          ipAddress: params.ipAddress ?? null,
          evidenceMetadata: { referenceCode: created.referenceCode },
        },
        tx
      );

      if (duplicateCandidate) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.LEAD_DUPLICATE_FLAGGED,
            aggregateType: 'Lead',
            aggregateId: created.id,
            aggregateVersion: created.version,
            correlationId: params.requestId,
            actorId: params.actorUserId ?? null,
            actorType: params.actorUserId ? 'USER' : 'SYSTEM',
            payload: {
              referenceCode: created.referenceCode,
              duplicateOfLeadId: duplicateCandidate.id,
            },
          }),
          tx
        );
      } else if (!params.suppressAllocationNotification) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.LEAD_CREATED,
            aggregateType: 'Lead',
            aggregateId: created.id,
            aggregateVersion: created.version,
            correlationId: params.requestId,
            actorId: params.actorUserId ?? null,
            actorType: params.actorUserId ? 'USER' : 'SYSTEM',
            payload: {
              referenceCode: created.referenceCode,
              source: created.source,
              productSlug: created.productSlug,
              stateCode: created.stateCode,
              eligibleForAutoAllocation: true,
            },
          }),
          tx
        );
      }

      return {
        lead: created,
        deduplicated: false,
        duplicateFlagged: Boolean(duplicateCandidate),
      };
    });
  },

    async listLeads(actor: AuthActorContext, filter: Omit<LeadListFilter, 'scopedStaffId' | 'scopedRegions'>): Promise<{ items: LeadSummaryDto[]; total: number }> {
    const canAll = hasPermission(actor, PERMISSIONS.LEAD_READ_ALL);
    const canTeam = hasPermission(actor, PERMISSIONS.LEAD_READ_TEAM);
    const canOwn = hasPermission(actor, PERMISSIONS.LEAD_READ_OWN);

    if (!canAll && !canTeam && !canOwn) {
      throw ForbiddenError('Not permitted to read leads');
    }

    const effectiveFilter: LeadListFilter = {
      ...filter,
      ...(canAll
        ? {}
        : canTeam && actor.regionScopes.length > 0 && !actor.regionScopes.includes('ALL')
          ? { scopedRegions: actor.regionScopes }
          : !canAll && !canTeam
            ? { scopedStaffId: actor.staffProfileId ?? '00000000-0000-0000-0000-000000000000' }
            : {}),
    };

    const { items, total } = await repo.listLeads(effectiveFilter);
    return {
      items: items.map(toLeadSummaryDto),
      total,
    };
  },

    async getLeadDetail(actor: AuthActorContext, leadId: string): Promise<LeadDetailDto> {
    const detail = await repo.getLeadDetail(leadId);
    if (!detail) throw NotFoundError('Lead not found');

    const canAll = hasPermission(actor, PERMISSIONS.LEAD_READ_ALL);
    const canTeam = hasPermission(actor, PERMISSIONS.LEAD_READ_TEAM);
    const canOwn = hasPermission(actor, PERMISSIONS.LEAD_READ_OWN);

    if (!canAll && !canTeam) {
      if (!canOwn || detail.assignedStaffId !== actor.staffProfileId) {
        throw ForbiddenError('You can only view leads assigned to you');
      }
    }

    return detail;
  },

    async closeLead(params: {
    actor: AuthActorContext;
    leadId: string;
    targetStatus: 'CLOSED_NOT_INTERESTED' | 'UNREACHABLE' | 'WITHDRAWN';
    reason: string;
    expectedVersion?: number;
    requestId: string;
  }): Promise<LeadSummaryDto> {
    assertPermission(params.actor, PERMISSIONS.LEAD_CLOSE);

    return uow.runInTransaction(async (tx) => {
      const existing = await repo.findById(params.leadId, tx);
      if (!existing) throw NotFoundError('Lead not found');

      assertLeadTransition(existing.status, params.targetStatus);
      const updated = await repo.transitionStatus(
        {
          leadId: existing.id,
          expectedVersion: params.expectedVersion ?? existing.version,
          fromStatus: existing.status,
          toStatus: params.targetStatus,
          reason: params.reason,
          actorUserId: params.actor.userId,
          closedReason: params.reason,
        },
        tx
      );
      if (!updated) throw ConflictError('Lead was modified concurrently; please refresh');

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.LEAD_CLOSED,
          aggregateType: 'Lead',
          aggregateId: updated.id,
          aggregateVersion: updated.version,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: updated.referenceCode,
            status: updated.status,
          },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'lead.closed',
          entityType: 'Lead',
          entityId: updated.id,
          requestId: params.requestId,
          reason: params.reason,
          outcome: 'SUCCESS',
        },
        tx
      );

      return toLeadSummaryDto(updated);
    });
  },

    async importLeadsFromCsv(params: {
    actor: AuthActorContext;
    filename: string;
    csvText: string;
    dryRun: boolean;
    requestId: string;
  }): Promise<{
    dryRun: boolean;
    jobId: string | null;
    totalRows: number;
    validCount: number;
    importedCount: number;
    duplicateCount: number;
    errorCount: number;
    errors: Array<{ row: number; message: string }>;
  }> {
    assertPermission(params.actor, PERMISSIONS.LEAD_IMPORT);
    const parsedRows = parseLeadCsvText(params.csvText);
    const errors: Array<{ row: number; message: string }> = [];
    const validRows: Array<{ rowNum: number; payload: CsvImportRowInput }> = [];

    parsedRows.forEach((raw, idx) => {
      const rowNum = idx + 2;
      const fullName = raw.full_name || raw.name || '';
      const phoneRaw = raw.phone || raw.mobile || '';
      const phoneE164 = normalizeIndianPhone(phoneRaw);

      if (fullName.trim().length < 2) {
        errors.push({ row: rowNum, message: 'Missing valid full_name' });
        return;
      }
      if (!phoneE164) {
        errors.push({ row: rowNum, message: 'Invalid 10-digit Indian phone number' });
        return;
      }

      const amountNum = raw.loan_amount || raw.requested_amount ? Number(raw.loan_amount || raw.requested_amount) : undefined;
      if (amountNum !== undefined && (!Number.isFinite(amountNum) || amountNum < 0)) {
        errors.push({ row: rowNum, message: 'Invalid numeric loan_amount' });
        return;
      }

      const externalId =
        raw.external_id ||
        `csv_${crypto.createHash('sha256').update(`${phoneE164}:${raw.product || ''}:${raw.full_name || ''}`).digest('hex').slice(0, 20)}`;

      validRows.push({
        rowNum,
        payload: {
          fullName: fullName.trim(),
          phone: phoneE164,
          email: raw.email || undefined,
          product: raw.product || raw.loan_type || undefined,
          requestedAmountRupees: amountNum,
          stateCode: raw.state || raw.state_code || undefined,
          city: raw.city || undefined,
          externalId,
          consentContact: raw.consent === undefined || raw.consent === '' ? true : raw.consent.toLowerCase() === 'true',
        },
      });
    });

    if (params.dryRun) {
      return {
        dryRun: true,
        jobId: null,
        totalRows: parsedRows.length,
        validCount: validRows.length,
        importedCount: 0,
        duplicateCount: 0,
        errorCount: errors.length,
        errors,
      };
    }

    let importedCount = 0;
    let duplicateCount = 0;

    for (const item of validRows) {
      try {
        const res = await this.createLead({
          fullName: item.payload.fullName,
          phone: item.payload.phone,
          email: item.payload.email,
          product: item.payload.product,
          requestedAmountRupees: item.payload.requestedAmountRupees ?? null,
          stateCode: item.payload.stateCode,
          city: item.payload.city,
          source: 'CSV_IMPORT',
          sourceExternalId: item.payload.externalId,
          consentContact: Boolean(item.payload.consentContact),
          consentMarketing: false,
          requestId: params.requestId,
          actorUserId: params.actor.userId,
          suppressAllocationNotification: true,
        });
        if (res.deduplicated || res.duplicateFlagged) {
          duplicateCount += 1;
        } else {
          importedCount += 1;
        }
      } catch (err) {
        errors.push({
          row: item.rowNum,
          message: err instanceof Error ? err.message : 'Row import failed',
        });
      }
    }

    const job = await uow.runInTransaction(async (tx) => {
      const createdJob = await repo.createImportJob(
        {
          uploadedByUserId: params.actor.userId,
          filename: params.filename,
          totalRows: parsedRows.length,
          importedCount,
          duplicateCount,
          errorCount: errors.length,
          errorsSummary: errors.slice(0, 50),
        },
        tx
      );
      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'lead.csv_import',
          entityType: 'LeadImportJob',
          entityId: createdJob.id,
          requestId: params.requestId,
          diffSummary: {
            totalRows: parsedRows.length,
            importedCount,
            duplicateCount,
            errorCount: errors.length,
          },
          outcome: 'SUCCESS',
        },
        tx
      );
      return createdJob;
    });

    return {
      dryRun: false,
      jobId: job.id,
      totalRows: parsedRows.length,
      validCount: validRows.length,
      importedCount,
      duplicateCount,
      errorCount: errors.length,
      errors,
    };
  },
  };
}
