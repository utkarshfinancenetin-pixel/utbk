import type { ApplicationStatus, DocumentStatus } from '@utkarsh/contracts';
import type { ApplicationsService } from '@utkarsh/domain';
import type { DocumentStorageProvider } from '@utkarsh/integrations';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { buildPaginationMeta, sendSuccess } from '../middleware/index.js';

export type AdminApplicationsController = ReturnType<typeof AdminApplicationsController>;

export function AdminApplicationsController(
  applicationsService: ApplicationsService,
  storageProvider: DocumentStorageProvider
) {
  return {
    getOperationalDetail: asyncHandler(async (req, res) => {
    const application =
      await applicationsService.getOperationalApplicationDetail(
        req.actor!,
        String(req.params.id)
      );
    sendSuccess(req, res, { application }, HTTP_STATUS.OK);
  }),

    requestInformation: asyncHandler(async (req, res) => {
    const created = await applicationsService.requestInformation({
      actor: req.actor!,
      applicationId: String(req.params.id),
      requestType: req.body.requestType,
      messageToCustomer: req.body.messageToCustomer,
      requestId: req.requestId,
    });
    sendSuccess(req, res, created, HTTP_STATUS.CREATED);
  }),

    listApplications: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      status?: ApplicationStatus;
      productSlug?: string;
      search?: string;
      limit: number;
      offset: number;
    };
    const result = await applicationsService.listAdminApplications(
      req.actor!,
      q
    );
    sendSuccess(
      req,
      res,
      { items: result.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(result.total, q.limit, q.offset, result.items.length)
    );
  }),

    addReviewNote: asyncHandler(async (req, res) => {
    const note = await applicationsService.addReviewNote({
      actor: req.actor!,
      applicationId: String(req.params.id),
      visibility: req.body.visibility,
      body: req.body.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, note, HTTP_STATUS.CREATED);
  }),

    transitionStatus: asyncHandler(async (req, res) => {
    const application = await applicationsService.transitionApplicationStatus({
      actor: req.actor!,
      applicationId: String(req.params.id),
      toStatus: req.body.toStatus,
      customerSafeNote: req.body.customerSafeNote || undefined,
      reason: req.body.reason,
      expectedVersion: req.body.expectedVersion,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { application }, HTTP_STATUS.OK);
  }),

    initiateLenderHandoff: asyncHandler(async (req, res) => {
    const handoff = await applicationsService.initiateLenderHandoff({
      actor: req.actor!,
      applicationId: String(req.params.id),
      lenderCode: req.body.lenderCode,
      lenderName: req.body.lenderName,
      requestId: req.requestId,
    });
    sendSuccess(req, res, handoff, HTTP_STATUS.CREATED);
  }),

    listDocuments: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      status?: DocumentStatus;
      limit: number;
      offset: number;
    };
    const result = await applicationsService.listAdminDocuments(
      req.actor!,
      q
    );
    sendSuccess(
      req,
      res,
      { items: result.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(result.total, q.limit, q.offset, result.items.length)
    );
  }),

    reviewDocument: asyncHandler(async (req, res) => {
    const result = await applicationsService.reviewDocument({
      actor: req.actor!,
      docId: String(req.params.id),
      decision: req.body.decision,
      reasonSafe: req.body.reasonSafe || undefined,
      requestId: req.requestId,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    downloadDocument: asyncHandler(async (req, res) => {
    const doc = await applicationsService.getAdminDocumentForDownload({
      actor: req.actor!,
      docId: String(req.params.id),
      requestId: req.requestId,
    });
    const obj = await storageProvider.getObject(doc.objectKey);
    const safeName = doc.objectKey.split('/').pop() || `${doc.requirementCode}`;
    res.setHeader('Content-Type', doc.mimeType || obj.contentType);
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(HTTP_STATUS.OK).send(obj.body);
  }),
  };
}
