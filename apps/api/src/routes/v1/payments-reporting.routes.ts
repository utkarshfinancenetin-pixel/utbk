import express, { type Router } from 'express';
import { PERMISSIONS } from '@utkarsh/contracts';
import type { PaymentsReportingController } from '../../controllers/index.js';
import { requirePermission, validateRequest } from '../../middleware/index.js';
import {
  adminCustomerIdParamSchema,
  adminDashboardQuerySchema,
  createPaymentOrderSchema,
  createProductSchema,
  createReportExportSchema,
  customerReceiptIdParamSchema,
  downloadReportExportSchema,
  listAdminCustomersSchema,
  listAdminPaymentsSchema,
  publishFormVersionSchema,
  reconcilePaymentSchema,
  recordLenderOutcomeSchema,
  updateIntegrationConfigSchema,
} from '../../schemas/index.js';

export function createPaymentsReportingRouter(
  controller: PaymentsReportingController
): Router {
  const router = express.Router();

  // ================= CUSTOMER PAYMENTS & VERIFIED RECEIPTS =================
  router.get(
    '/customer/payments',
    requirePermission(PERMISSIONS.PAYMENT_READ_OWN),
    controller.getCustomerPayments
  );

  router.get(
    '/customer/receipts/:id',
    requirePermission(PERMISSIONS.PAYMENT_READ_OWN),
    validateRequest(customerReceiptIdParamSchema),
    controller.getCustomerReceipt
  );

  // ================= RESTRICTED LENDER OUTCOME RECORDING =================
  router.post(
    '/admin/applications/:id/lender-outcomes',
    requirePermission(PERMISSIONS.APPLICATION_LENDER_OUTCOME),
    validateRequest(recordLenderOutcomeSchema),
    controller.recordLenderOutcome
  );

  // ================= ADMIN PAYMENTS & RECONCILIATION =================
  router.get(
    '/admin/payments',
    requirePermission(PERMISSIONS.PAYMENT_READ_ALL),
    validateRequest(listAdminPaymentsSchema),
    controller.listAdminPayments
  );

  router.post(
    '/admin/payments/orders',
    requirePermission(PERMISSIONS.PAYMENT_RECONCILE),
    validateRequest(createPaymentOrderSchema),
    controller.createPaymentOrder
  );

  router.post(
    '/admin/payments/:id/reconcile',
    requirePermission(PERMISSIONS.PAYMENT_RECONCILE),
    validateRequest(reconcilePaymentSchema),
    controller.reconcilePayment
  );

  // ================= ADMIN CUSTOMERS DIRECTORY =================
  router.get(
    '/admin/customers',
    requirePermission(PERMISSIONS.CUSTOMER_READ_ALL),
    validateRequest(listAdminCustomersSchema),
    controller.listAdminCustomers
  );

  router.get(
    '/admin/customers/:id',
    requirePermission(PERMISSIONS.CUSTOMER_READ_ALL),
    validateRequest(adminCustomerIdParamSchema),
    controller.getAdminCustomerDetail
  );

  // ================= ADMIN DASHBOARD, ANALYTICS & EXPORTS =================
  router.get(
    '/admin/dashboard',
    requirePermission(PERMISSIONS.REPORT_READ),
    validateRequest(adminDashboardQuerySchema),
    controller.getDashboardAnalytics
  );

  router.get(
    '/admin/reports',
    requirePermission(PERMISSIONS.REPORT_READ),
    controller.getReports
  );

  router.post(
    '/admin/reports/exports',
    requirePermission(PERMISSIONS.REPORT_EXPORT),
    validateRequest(createReportExportSchema),
    controller.createReportExport
  );

  router.get(
    '/admin/reports/exports/:id',
    requirePermission(PERMISSIONS.REPORT_EXPORT),
    validateRequest(downloadReportExportSchema),
    controller.downloadReportExport
  );

  // ================= ADMIN SETTINGS, PRODUCTS, FORMS & RETENTION =================
  router.get(
    '/admin/settings/overview',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    controller.getSettingsOverview
  );

  router.get(
    '/admin/settings/products',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    controller.getSettingsProducts
  );

  router.post(
    '/admin/settings/products',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateRequest(createProductSchema),
    controller.createProduct
  );

  router.post(
    '/admin/settings/forms/:id/publish',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateRequest(publishFormVersionSchema),
    controller.publishFormVersion
  );

  router.get(
    '/admin/settings/integrations',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    controller.getSettingsIntegrations
  );

  router.patch(
    '/admin/settings/integrations/:provider',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateRequest(updateIntegrationConfigSchema),
    controller.updateIntegrationConfig
  );

  router.post(
    '/admin/settings/retention/run',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    controller.runRetentionMaintenance
  );

  return router;
}
