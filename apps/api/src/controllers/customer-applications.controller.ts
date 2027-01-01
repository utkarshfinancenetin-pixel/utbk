import type { ApplicationsService } from '@utkarsh/domain';
import type { DocumentStorageProvider } from '@utkarsh/integrations';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { buildPaginationMeta, sendSuccess } from '../middleware/index.js';

export type CustomerApplicationsController = ReturnType<typeof CustomerApplicationsController>;

export function CustomerApplicationsController(
  applicationsService: ApplicationsService,
  storageProvider: DocumentStorageProvider
) {
  return {
    getDashboard: asyncHandler(async (req, res) => {
    const data = await applicationsService.getCustomerDashboard(req.actor!);
    sendSuccess(req, res, data, HTTP_STATUS.OK);
  }),

    listApplications: asyncHandler(async (req, res) => {
    const q = req.query as unknown as { limit: number; offset: number };
    const data = await applicationsService.listCustomerApplications(
      req.actor!,
      q.limit,
      q.offset
    );
    sendSuccess(
      req,
      res,
      { items: data.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(data.total, q.limit, q.offset, data.items.length)
    );
  }),

    createDraft: asyncHandler(async (req, res) => {
    const application = await applicationsService.createDraftApplication({
      actor: req.actor!,
      productSlug: req.body.productSlug,
      requestedAmountRupees: req.body.requestedAmountRupees,
      requestedTenureMonths: req.body.requestedTenureMonths ?? null,
      leadId: req.body.leadId ?? null,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { application }, HTTP_STATUS.CREATED);
  }),

    getDetail: asyncHandler(async (req, res) => {
    const application =
      await applicationsService.getCustomerApplicationDetail(
        req.actor!,
        String(req.params.id)
      );
    sendSuccess(req, res, { application }, HTTP_STATUS.OK);
  }),

    saveStep: asyncHandler(async (req, res) => {
    const updated = await applicationsService.saveDraftStep({
      actor: req.actor!,
      applicationId: String(req.params.id),
      stepKey: String(req.params.stepKey),
      payload: req.body.payload,
      isComplete: req.body.isComplete,
      expectedVersion: req.body.expectedVersion,
      requestId: req.requestId,
    });
    sendSuccess(req, res, updated, HTTP_STATUS.OK);
  }),

    submit: asyncHandler(async (req, res) => {
    const application = await applicationsService.submitApplication({
      actor: req.actor!,
      applicationId: String(req.params.id),
      expectedVersion: req.body.expectedVersion,
      consentAccepted: req.body.consentAccepted,
      marketingOptIn: req.body.marketingOptIn,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { application }, HTTP_STATUS.OK);
  }),

    withdraw: asyncHandler(async (req, res) => {
    const application = await applicationsService.withdrawApplication({
      actor: req.actor!,
      applicationId: String(req.params.id),
      reason: req.body.reason,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { application }, HTTP_STATUS.OK);
  }),

    respondToInfoRequest: asyncHandler(async (req, res) => {
    const result = await applicationsService.respondToInformationRequest({
      actor: req.actor!,
      applicationId: String(req.params.id),
      infoRequestId: req.body.infoRequestId,
      responseText: req.body.responseText,
      requestId: req.requestId,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    getTimeline: asyncHandler(async (req, res) => {
    const detail = await applicationsService.getCustomerApplicationDetail(
      req.actor!,
      String(req.params.id)
    );
    sendSuccess(
      req,
      res,
      {
        status: detail.status,
        displayInfo: detail.displayInfo,
        timeline: detail.statusHistory,
      },
      HTTP_STATUS.OK
    );
  }),

    getDocumentRequirements: asyncHandler(async (req, res) => {
    const detail = await applicationsService.getCustomerApplicationDetail(
      req.actor!,
      String(req.params.id)
    );
    sendSuccess(req, res, { documents: detail.documents }, HTTP_STATUS.OK);
  }),

    createDocumentUploadIntent: asyncHandler(async (req, res) => {
    const intent = await applicationsService.createDocumentUploadIntent({
      actor: req.actor!,
      applicationId: String(req.params.id),
      ...req.body,
      storageProvider: storageProvider,
    });
    sendSuccess(req, res, intent, HTTP_STATUS.CREATED);
  }),

    confirmDocumentUpload: asyncHandler(async (req, res) => {
    const result = await applicationsService.confirmDocumentUpload({
      actor: req.actor!,
      applicationId: String(req.params.id),
      docId: String(req.params.docId),
      byteSize: req.body.byteSize,
      sha256Checksum: req.body.sha256Checksum,
      requestId: req.requestId,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    uploadDocumentDirect: asyncHandler(async (req, res) => {
    const rawBase64 = String(req.body.contentBase64 || '').replace(/^data:[^;]+;base64,/, '');
    const fileBytes = Buffer.from(rawBase64, 'base64');
    const result = await applicationsService.uploadCustomerDocument({
      actor: req.actor!,
      applicationId: String(req.params.id),
      requirementCode: req.body.requirementCode,
      documentCategory: req.body.documentCategory,
      originalFileName: req.body.originalFileName,
      mimeType: req.body.mimeType,
      fileBytes,
      requestId: req.requestId,
      storageProvider,
    });
    sendSuccess(req, res, result, HTTP_STATUS.CREATED);
  }),

    downloadDocument: asyncHandler(async (req, res) => {
    const doc = await applicationsService.getCustomerDocumentForDownload({
      actor: req.actor!,
      applicationId: String(req.params.id),
      docId: String(req.params.docId),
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

    saveBankDetails: asyncHandler(async (req, res) => {
    const result = await applicationsService.saveBankDetails({
      actor: req.actor!,
      applicationId: String(req.params.id),
      bankDetails: req.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),
  };
}
