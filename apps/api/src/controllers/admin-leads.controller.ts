import type { LeadStatus } from '@utkarsh/contracts';
import type { PrismaAuditRepository } from '@utkarsh/db';
import { toLeadSummaryDto, type LeadsService } from '@utkarsh/domain';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { buildPaginationMeta, sendSuccess } from '../middleware/index.js';

export type AdminLeadsController = ReturnType<typeof AdminLeadsController>;

export function AdminLeadsController(
  leadsService: LeadsService,
  auditRepo: PrismaAuditRepository
) {
  return {
    listLeads: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      search?: string;
      status?: LeadStatus;
      source?: string;
      stateCode?: string;
      productSlug?: string;
      unassignedOnly?: boolean;
      limit: number;
      offset: number;
    };
    const result = await leadsService.listLeads(req.actor!, q);
    sendSuccess(
      req,
      res,
      { items: result.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(result.total, q.limit, q.offset, result.items.length)
    );
  }),

    createLead: asyncHandler(async (req, res) => {
    const created = await leadsService.createLead({
      ...req.body,
      source: 'MANUAL',
      ipAddress: req.ip ?? null,
      requestId: req.requestId,
      actorUserId: req.actor!.userId,
    });
    sendSuccess(
      req,
      res,
      {
        lead: toLeadSummaryDto(created.lead),
        deduplicated: created.deduplicated,
        duplicateFlagged: created.duplicateFlagged,
      },
      HTTP_STATUS.CREATED
    );
  }),

    getLeadDetail: asyncHandler(async (req, res) => {
    const detail = await leadsService.getLeadDetail(
      req.actor!,
      String(req.params.id)
    );
    sendSuccess(req, res, { lead: detail }, HTTP_STATUS.OK);
  }),

    importLeadsCsv: asyncHandler(async (req, res) => {
    const result = await leadsService.importLeadsFromCsv({
      actor: req.actor!,
      filename: req.body.filename,
      csvText: req.body.csvText,
      dryRun: req.body.dryRun,
      requestId: req.requestId,
    });
    sendSuccess(
      req,
      res,
      result,
      req.body.dryRun ? HTTP_STATUS.OK : HTTP_STATUS.CREATED
    );
  }),

    closeLead: asyncHandler(async (req, res) => {
    const updated = await leadsService.closeLead({
      actor: req.actor!,
      leadId: String(req.params.id),
      targetStatus: req.body.targetStatus,
      reason: req.body.reason,
      expectedVersion: req.body.expectedVersion,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { lead: updated }, HTTP_STATUS.OK);
  }),

    listAuditLogs: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      entityType?: string;
      action?: string;
      outcome?: string;
      limit: number;
      offset: number;
    };
    const result = await auditRepo.listLogs(q);
    sendSuccess(
      req,
      res,
      { items: result.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(result.total, q.limit, q.offset, result.items.length)
    );
  }),
  };
}
