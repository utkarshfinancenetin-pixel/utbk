import type { PaymentStatus } from '@utkarsh/contracts';
import type { PaymentsAndReportingService } from '@utkarsh/domain';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { buildPaginationMeta, sendSuccess } from '../middleware/index.js';

export type PaymentsReportingController = ReturnType<typeof PaymentsReportingController>;

export function PaymentsReportingController(
  paymentsReportingService: PaymentsAndReportingService
) {
  return {
    getCustomerPayments: asyncHandler(async (req, res) => {
    const data =
      await paymentsReportingService.getCustomerPaymentsAndReceipts(
        req.actor!
      );
    sendSuccess(req, res, data, HTTP_STATUS.OK);
  }),

    getCustomerReceipt: asyncHandler(async (req, res) => {
    const receipt = await paymentsReportingService.getCustomerReceipt(
      req.actor!,
      String(req.params.id),
      req.requestId
    );
    sendSuccess(req, res, { receipt }, HTTP_STATUS.OK);
  }),

    recordLenderOutcome: asyncHandler(async (req, res) => {
    const lenderOutcome =
      await paymentsReportingService.recordVerifiedLenderOutcome(
        req.actor!,
        {
          applicationId: String(req.params.id),
          outcome: req.body.outcome,
          evidenceReference: req.body.evidenceReference,
          sanctionAmountPaise: req.body.sanctionAmountPaise ?? null,
          remarksSafe: req.body.remarksSafe || null,
          requestId: req.requestId,
        }
      );
    sendSuccess(req, res, { lenderOutcome }, HTTP_STATUS.CREATED);
  }),

    listAdminPayments: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      status?: PaymentStatus;
      search?: string;
      limit: number;
      offset: number;
    };
    const data = await paymentsReportingService.listAdminPayments(
      req.actor!,
      q
    );
    sendSuccess(
      req,
      res,
      { items: data.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(data.total, q.limit, q.offset, data.items.length)
    );
  }),

    createPaymentOrder: asyncHandler(async (req, res) => {
    const payment =
      await paymentsReportingService.initiateAuthorizedLenderFeeRecord(
        req.actor!,
        {
          ...req.body,
          requestId: req.requestId,
        }
      );
    sendSuccess(req, res, { payment }, HTTP_STATUS.CREATED);
  }),

    reconcilePayment: asyncHandler(async (req, res) => {
    const payment = await paymentsReportingService.reconcilePayment(
      req.actor!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    sendSuccess(req, res, { payment }, HTTP_STATUS.OK);
  }),

    listAdminCustomers: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      search?: string;
      limit: number;
      offset: number;
    };
    const data = await paymentsReportingService.listAdminCustomers(
      req.actor!,
      q
    );
    sendSuccess(
      req,
      res,
      { items: data.items },
      HTTP_STATUS.OK,
      buildPaginationMeta(data.total, q.limit, q.offset, data.items.length)
    );
  }),

    getAdminCustomerDetail: asyncHandler(async (req, res) => {
    const detail = await paymentsReportingService.getAdminCustomerDetail(
      req.actor!,
      String(req.params.id)
    );
    sendSuccess(req, res, detail, HTTP_STATUS.OK);
  }),

    getDashboardAnalytics: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      from?: string;
      to?: string;
      stateCode?: string;
      productSlug?: string;
    };
    const analytics =
      await paymentsReportingService.getDashboardAnalytics(req.actor!, q);
    sendSuccess(req, res, analytics, HTTP_STATUS.OK);
  }),

    getReports: asyncHandler(async (req, res) => {
    const [analytics, exportsList] = await Promise.all([
      paymentsReportingService.getDashboardAnalytics(req.actor!, {}),
      paymentsReportingService.listReportExports(req.actor!, 20, 0),
    ]);
    sendSuccess(
      req,
      res,
      { analytics, exports: exportsList.items },
      HTTP_STATUS.OK
    );
  }),

    createReportExport: asyncHandler(async (req, res) => {
    const resExport = await paymentsReportingService.createSafeExport(
      req.actor!,
      {
        exportType: req.body.exportType,
        format: req.body.format,
        filters: req.body.filters,
        requestId: req.requestId,
      }
    );
    sendSuccess(req, res, resExport, HTTP_STATUS.CREATED);
  }),

    downloadReportExport: asyncHandler(async (req, res) => {
    const dl = await paymentsReportingService.downloadExportById(
      req.actor!,
      String(req.params.id),
      req.requestId
    );
    const q = req.query as unknown as { raw?: boolean };
    if (q.raw === true) {
      res.setHeader('Content-Type', dl.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${dl.fileName}"`);
      res.status(HTTP_STATUS.OK).send(dl.body);
      return;
    }
    sendSuccess(req, res, dl, HTTP_STATUS.OK);
  }),

    getSettingsOverview: asyncHandler(async (req, res) => {
    const overview = await paymentsReportingService.getSettingsOverview(
      req.actor!
    );
    sendSuccess(req, res, overview, HTTP_STATUS.OK);
  }),

    getSettingsProducts: asyncHandler(async (req, res) => {
    const overview = await paymentsReportingService.getSettingsOverview(
      req.actor!
    );
    sendSuccess(req, res, { products: overview.products }, HTTP_STATUS.OK);
  }),

    createProduct: asyncHandler(async (req, res) => {
    const created = await paymentsReportingService.createProduct(
      req.actor!,
      req.body,
      req.requestId
    );
    sendSuccess(req, res, created, HTTP_STATUS.CREATED);
  }),

    publishFormVersion: asyncHandler(async (req, res) => {
    const resForm = await paymentsReportingService.publishFormVersion(
      req.actor!,
      String(req.params.id),
      req.body.stepsSchema,
      req.requestId
    );
    sendSuccess(req, res, resForm, HTTP_STATUS.CREATED);
  }),

    getSettingsIntegrations: asyncHandler(async (req, res) => {
    const overview = await paymentsReportingService.getSettingsOverview(
      req.actor!
    );
    sendSuccess(
      req,
      res,
      {
        integrations: overview.integrations,
        featureFlags: overview.featureFlags,
      },
      HTTP_STATUS.OK
    );
  }),

    updateIntegrationConfig: asyncHandler(async (req, res) => {
    const updated =
      await paymentsReportingService.updateIntegrationConfig(
        req.actor!,
        String(req.params.provider),
        req.body,
        req.requestId
      );
    sendSuccess(req, res, { integration: updated }, HTTP_STATUS.OK);
  }),

    runRetentionMaintenance: asyncHandler(async (req, res) => {
    const result =
      await paymentsReportingService.runRetentionMaintenance(
        req.actor!,
        req.requestId
      );
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),
  };
}
