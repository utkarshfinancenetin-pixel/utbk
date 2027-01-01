import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_CONFIG, API_TAG_TYPES } from '../constants';

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : '';
}

export const baseApi = createApi({
  reducerPath: 'utkarshApi',
  baseQuery: fetchBaseQuery({
    baseUrl: API_CONFIG.BASE_URL,
    credentials: 'include',
    prepareHeaders: (headers, { type }) => {
      if (type === 'mutation') {
        const csrf = readCookie(API_CONFIG.CSRF_COOKIE_NAME);
        if (csrf) {
          headers.set(API_CONFIG.CSRF_HEADER_NAME, csrf);
        }
      }
      return headers;
    },
  }),
  tagTypes: API_TAG_TYPES,
  endpoints: (builder) => ({
    getHealthReady: builder.query({
      query: () => '/health/ready',
    }),
    getCatalogProducts: builder.query({
      query: () => '/catalog/products',
      providesTags: ['Catalog'],
    }),
    getMe: builder.query({
      query: () => '/me',
      providesTags: ['Session'],
    }),
    updateMe: builder.mutation({
      query: (body) => ({ url: '/me', method: 'PATCH', body }),
      invalidatesTags: ['Session'],
    }),
    requestOtp: builder.mutation({
      query: (body) => ({ url: '/auth/otp/request', method: 'POST', body }),
    }),
    verifyOtp: builder.mutation({
      query: (body) => ({ url: '/auth/otp/verify', method: 'POST', body }),
      invalidatesTags: ['Session'],
    }),
    registerCustomer: builder.mutation({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
      invalidatesTags: ['Session'],
    }),
    loginWithPassword: builder.mutation({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      invalidatesTags: ['Session'],
    }),
    setupMfa: builder.mutation({
      query: () => ({ url: '/auth/mfa/setup', method: 'POST' }),
    }),
    verifyMfa: builder.mutation({
      query: (body) => ({ url: '/auth/mfa/verify', method: 'POST', body }),
      invalidatesTags: ['Session'],
    }),
    logout: builder.mutation({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      invalidatesTags: ['Session'],
    }),
    logoutAll: builder.mutation({
      query: () => ({ url: '/auth/logout-all', method: 'POST' }),
      invalidatesTags: ['Session'],
    }),
    requestRecovery: builder.mutation({
      query: (body) => ({ url: '/auth/recovery/request', method: 'POST', body }),
    }),
    confirmRecovery: builder.mutation({
      query: (body) => ({ url: '/auth/recovery/confirm', method: 'POST', body }),
    }),
    acceptInvitation: builder.mutation({
      query: (body) => ({ url: '/auth/invitations/accept', method: 'POST', body }),
      invalidatesTags: ['Session'],
    }),
    submitPublicEnquiry: builder.mutation({
      query: (body) => ({ url: '/public/enquiries', method: 'POST', body }),
      invalidatesTags: ['Leads'],
    }),
    getAdminLeads: builder.query({
      query: (params = {}) => ({ url: '/admin/leads', params }),
      providesTags: ['Leads'],
    }),
    getAdminLeadDetail: builder.query({
      query: (id) => `/admin/leads/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Leads', id }],
    }),
    createAdminLead: builder.mutation({
      query: (body) => ({ url: '/admin/leads', method: 'POST', body }),
      invalidatesTags: ['Leads'],
    }),
    importAdminLeadsCsv: builder.mutation({
      query: (body) => ({ url: '/admin/leads/imports', method: 'POST', body }),
      invalidatesTags: ['Leads'],
    }),
    closeAdminLead: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/leads/${id}/close`, method: 'POST', body }),
      invalidatesTags: ['Leads'],
    }),
    getAdminAudit: builder.query({
      query: (params = {}) => ({ url: '/admin/audit', params }),
      providesTags: ['Admin'],
    }),

    // M3: Staff, Roles & Allocation
    getAdminStaff: builder.query({
      query: (params = {}) => ({ url: '/admin/staff', params }),
      providesTags: ['Staff'],
    }),
    inviteStaff: builder.mutation({
      query: (body) => ({ url: '/admin/staff/invitations', method: 'POST', body }),
      invalidatesTags: ['Staff'],
    }),
    updateStaff: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/staff/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Staff', 'Admin'],
    }),
    deactivateStaff: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/staff/${id}/deactivate`, method: 'POST', body }),
      invalidatesTags: ['Staff'],
    }),
    getAdminRoles: builder.query({
      query: () => '/admin/roles',
      providesTags: ['Admin'],
    }),
    createAdminRole: builder.mutation({
      query: (body) => ({ url: '/admin/roles', method: 'POST', body }),
      invalidatesTags: ['Admin', 'Staff'],
    }),
    updateAdminRole: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/roles/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Admin', 'Staff'],
    }),
    getAllocationPolicy: builder.query({
      query: () => '/admin/allocation/policies',
      providesTags: ['Admin'],
    }),
    updateAllocationPolicy: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/allocation/policies/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Admin'],
    }),
    getAllocationQueue: builder.query({
      query: () => '/admin/allocation/queue',
      providesTags: ['Leads', 'Admin'],
    }),
    previewAllocation: builder.mutation({
      query: (body) => ({ url: '/admin/allocation/preview', method: 'POST', body }),
    }),
    runAllocationBatch: builder.mutation({
      query: (body = {}) => ({ url: '/admin/allocation/run', method: 'POST', body }),
      invalidatesTags: ['Leads', 'Staff', 'Admin', 'Notifications'],
    }),
    assignLeadManual: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/leads/${id}/assign`, method: 'POST', body }),
      invalidatesTags: ['Leads', 'Staff', 'Admin', 'Notifications'],
    }),
    getAdminTasks: builder.query({
      query: (params = {}) => ({ url: '/admin/tasks', params }),
      providesTags: ['Tasks'],
    }),

    // M3: Staff Ops & Notifications
    getStaffDashboard: builder.query({
      query: () => '/staff/dashboard',
      providesTags: ['Leads', 'Tasks', 'Notifications'],
    }),
    getStaffLeads: builder.query({
      query: (params = {}) => ({ url: '/staff/leads', params }),
      providesTags: ['Leads'],
    }),
    getStaffLeadDetail: builder.query({
      query: (id) => `/staff/leads/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Leads', id }],
    }),
    logStaffContactAttempt: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/staff/leads/${id}/contact-attempts`, method: 'POST', body }),
      invalidatesTags: ['Leads', 'Tasks'],
    }),
    getStaffTasks: builder.query({
      query: (params = {}) => ({ url: '/staff/tasks', params }),
      providesTags: ['Tasks'],
    }),
    createStaffTask: builder.mutation({
      query: (body) => ({ url: '/staff/tasks', method: 'POST', body }),
      invalidatesTags: ['Tasks'],
    }),
    updateStaffTask: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/staff/tasks/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Tasks'],
    }),
    getNotifications: builder.query({
      query: (params = {}) => ({ url: '/notifications', params }),
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: builder.mutation({
      query: () => ({ url: '/notifications/read-all', method: 'POST' }),
      invalidatesTags: ['Notifications'],
    }),

    // M4: Catalog Forms, Cascading Locations, Customer Applications & Admin Review
    getProductForm: builder.query({
      query: (slugOrId) => `/catalog/products/${slugOrId}/form`,
    }),
    getLocationStates: builder.query({
      query: () => '/locations/states',
    }),
    getLocationDistricts: builder.query({
      query: (stateCode) => `/locations/states/${stateCode}/districts`,
    }),
    getLocationCities: builder.query({
      query: (districtId) => `/locations/districts/${districtId}/cities`,
    }),
    searchPincodes: builder.query({
      query: (search) => ({ url: '/locations/pincodes', params: { search } }),
    }),
    getCustomerDashboard: builder.query({
      query: () => '/customer/dashboard',
      providesTags: ['Applications', 'Notifications'],
    }),
    getCustomerApplications: builder.query({
      query: (params = {}) => ({ url: '/customer/applications', params }),
      providesTags: ['Applications'],
    }),
    createCustomerApplication: builder.mutation({
      query: (body) => ({ url: '/customer/applications', method: 'POST', body }),
      invalidatesTags: ['Applications'],
    }),
    getCustomerApplicationDetail: builder.query({
      query: (id) => `/customer/applications/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Applications', id }],
    }),
    saveApplicationStep: builder.mutation({
      query: ({ id, stepKey, ...body }) => ({
        url: `/customer/applications/${id}/steps/${stepKey}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }, 'Applications'],
    }),
    submitApplication: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/customer/applications/${id}/submit`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }, 'Applications', 'Notifications'],
    }),
    withdrawApplication: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/customer/applications/${id}/withdraw`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }, 'Applications'],
    }),
    respondToInfoRequest: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/customer/applications/${id}/responses`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }, 'Applications'],
    }),
    getAdminApplications: builder.query({
      query: (params = {}) => ({ url: '/admin/applications', params }),
      providesTags: ['Applications'],
    }),
    getAdminApplicationDetail: builder.query({
      query: (id) => `/admin/applications/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Applications', id }],
    }),
    addAdminApplicationNote: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/applications/${id}/reviews`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }],
    }),
    transitionAdminApplication: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/applications/${id}/transitions`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }, 'Applications'],
    }),
    requestAdminApplicationInfo: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/applications/${id}/information-requests`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }, 'Applications'],
    }),

    // Milestone 5: Support, Grievances, Consents, DPDP Privacy & Communications
    submitPublicGrievance: builder.mutation({
      query: (body) => ({ url: '/public/grievances', method: 'POST', body }),
      invalidatesTags: ['Tickets'],
    }),
    getCustomerSupportTickets: builder.query({
      query: (params = {}) => ({ url: '/customer/support/tickets', params }),
      providesTags: ['Tickets'],
    }),
    createCustomerSupportTicket: builder.mutation({
      query: (body) => ({ url: '/customer/support/tickets', method: 'POST', body }),
      invalidatesTags: ['Tickets', 'Notifications'],
    }),
    getCustomerSupportTicketDetail: builder.query({
      query: (id) => `/customer/support/tickets/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Tickets', id }],
    }),
    postCustomerSupportMessage: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/customer/support/tickets/${id}/messages`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }, 'Tickets'],
    }),
    reopenCustomerSupportTicket: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/customer/support/tickets/${id}/reopen`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }, 'Tickets'],
    }),
    getCustomerConsents: builder.query({
      query: () => '/customer/consents',
      providesTags: ['Consents'],
    }),
    updateCustomerPreferences: builder.mutation({
      query: (body) => ({ url: '/customer/preferences', method: 'PATCH', body }),
      invalidatesTags: ['Consents', 'Session'],
    }),
    revokeCustomerConsent: builder.mutation({
      query: ({ purpose, ...body }) => ({ url: `/customer/consents/${purpose}/revoke`, method: 'POST', body }),
      invalidatesTags: ['Consents'],
    }),
    getCustomerPrivacyRequests: builder.query({
      query: (params = {}) => ({ url: '/customer/privacy-requests', params }),
      providesTags: ['Privacy'],
    }),
    createCustomerPrivacyRequest: builder.mutation({
      query: (body) => ({ url: '/customer/privacy-requests', method: 'POST', body }),
      invalidatesTags: ['Privacy'],
    }),
    getStaffSupportTickets: builder.query({
      query: (params = {}) => ({ url: '/staff/support/tickets', params }),
      providesTags: ['Tickets'],
    }),
    getStaffSupportTicketDetail: builder.query({
      query: (id) => `/staff/support/tickets/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Tickets', id }],
    }),
    postStaffSupportMessage: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/staff/support/tickets/${id}/messages`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }, 'Tickets'],
    }),
    postStaffSupportInternalNote: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/staff/support/tickets/${id}/internal-notes`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }],
    }),
    escalateStaffSupportTicket: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/staff/support/tickets/${id}/escalate`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }, 'Tickets'],
    }),
    getAdminSupportTickets: builder.query({
      query: (params = {}) => ({ url: '/admin/support/tickets', params }),
      providesTags: ['Tickets'],
    }),
    getAdminSupportTicketDetail: builder.query({
      query: (id) => `/admin/support/tickets/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Tickets', id }],
    }),
    assignAdminSupportTicket: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/support/tickets/${id}/assign`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }, 'Tickets'],
    }),
    transitionAdminSupportTicket: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/support/tickets/${id}/transitions`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }, 'Tickets'],
    }),
    postAdminSupportMessage: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/support/tickets/${id}/messages`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }, 'Tickets'],
    }),
    postAdminSupportInternalNote: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/support/tickets/${id}/internal-notes`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Tickets', id }],
    }),
    runSupportSlaSweep: builder.mutation({
      query: () => ({ url: '/admin/support/sla-sweep', method: 'POST' }),
      invalidatesTags: ['Tickets'],
    }),
    getAdminPrivacyRequests: builder.query({
      query: (params = {}) => ({ url: '/admin/privacy-requests', params }),
      providesTags: ['Privacy'],
    }),
    processAdminPrivacyRequest: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/privacy-requests/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Privacy'],
    }),
    getAdminCommunications: builder.query({
      query: (params = {}) => ({ url: '/admin/settings/communications', params }),
      providesTags: ['Comms'],
    }),
    updateAdminCommunicationTemplate: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/settings/communications/templates/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Comms'],
    }),

    // Milestone 6: Documents, Conditional Payments, Receipts, Lender Outcomes, Customers, Analytics & Settings
    getAdminDocuments: builder.query({
      query: (params = {}) => ({ url: '/admin/documents', params }),
      providesTags: ['Documents'],
    }),
    getCustomerDocumentRequirements: builder.query({
      query: (applicationId) => `/customer/applications/${applicationId}/document-requirements`,
      providesTags: (_r, _e, id) => [{ type: 'Documents', id }, 'Documents'],
    }),
    uploadCustomerDocument: builder.mutation({
      query: ({ applicationId, ...body }) => ({
        url: `/customer/applications/${applicationId}/documents/upload`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { applicationId }) => [{ type: 'Documents', id: applicationId }, 'Documents', 'Applications'],
    }),
    saveCustomerBankDetails: builder.mutation({
      query: ({ applicationId, ...body }) => ({
        url: `/customer/applications/${applicationId}/bank-details`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { applicationId }) => [{ type: 'Applications', id: applicationId }, 'Applications'],
    }),
    reviewAdminDocument: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/documents/${id}/review`, method: 'POST', body }),
      invalidatesTags: ['Documents', 'Applications'],
    }),
    recordAdminLenderOutcome: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/applications/${id}/lender-outcomes`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Applications', id }, 'Applications', 'Admin'],
    }),
    getCustomerPayments: builder.query({
      query: () => '/customer/payments',
      providesTags: ['Payments'],
    }),
    getCustomerReceiptDetail: builder.query({
      query: (id) => `/customer/receipts/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Payments', id }],
    }),
    getAdminPayments: builder.query({
      query: (params = {}) => ({ url: '/admin/payments', params }),
      providesTags: ['Payments'],
    }),
    reconcileAdminPayment: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/payments/${id}/reconcile`, method: 'POST', body }),
      invalidatesTags: ['Payments', 'Admin'],
    }),
    getAdminCustomers: builder.query({
      query: (params = {}) => ({ url: '/admin/customers', params }),
      providesTags: ['Admin'],
    }),
    getAdminCustomerDetail: builder.query({
      query: (id) => `/admin/customers/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Admin', id }],
    }),
    getAdminDashboard: builder.query({
      query: (params = {}) => ({ url: '/admin/dashboard', params }),
      providesTags: ['Admin', 'Leads', 'Applications', 'Tickets', 'Tasks'],
    }),
    getAdminReports: builder.query({
      query: () => '/admin/reports',
      providesTags: ['Admin'],
    }),
    createAdminReportExport: builder.mutation({
      query: (body) => ({ url: '/admin/reports/exports', method: 'POST', body }),
      invalidatesTags: ['Admin'],
    }),
    getAdminSettingsOverview: builder.query({
      query: () => '/admin/settings/overview',
      providesTags: ['Admin', 'Catalog'],
    }),
    createAdminProduct: builder.mutation({
      query: (body) => ({ url: '/admin/settings/products', method: 'POST', body }),
      invalidatesTags: ['Admin', 'Catalog'],
    }),
    publishAdminFormVersion: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/settings/forms/${id}/publish`, method: 'POST', body }),
      invalidatesTags: ['Admin', 'Catalog'],
    }),
    updateAdminIntegration: builder.mutation({
      query: ({ provider, ...body }) => ({ url: `/admin/settings/integrations/${provider}`, method: 'PATCH', body }),
      invalidatesTags: ['Admin'],
    }),
    runAdminRetentionCleanup: builder.mutation({
      query: () => ({ url: '/admin/settings/retention/run', method: 'POST' }),
      invalidatesTags: ['Admin'],
    }),
  }),
});

export const {
  useGetHealthReadyQuery,
  useGetCatalogProductsQuery,
  useGetMeQuery,
  useUpdateMeMutation,
  useRequestOtpMutation,
  useVerifyOtpMutation,
  useRegisterCustomerMutation,
  useLoginWithPasswordMutation,
  useSetupMfaMutation,
  useVerifyMfaMutation,
  useLogoutMutation,
  useLogoutAllMutation,
  useRequestRecoveryMutation,
  useConfirmRecoveryMutation,
  useAcceptInvitationMutation,
  useSubmitPublicEnquiryMutation,
  useGetAdminLeadsQuery,
  useGetAdminLeadDetailQuery,
  useCreateAdminLeadMutation,
  useImportAdminLeadsCsvMutation,
  useCloseAdminLeadMutation,
  useGetAdminAuditQuery,
  useGetAdminStaffQuery,
  useInviteStaffMutation,
  useUpdateStaffMutation,
  useDeactivateStaffMutation,
  useGetAdminRolesQuery,
  useCreateAdminRoleMutation,
  useUpdateAdminRoleMutation,
  useGetAllocationPolicyQuery,
  useUpdateAllocationPolicyMutation,
  useGetAllocationQueueQuery,
  usePreviewAllocationMutation,
  useRunAllocationBatchMutation,
  useAssignLeadManualMutation,
  useGetAdminTasksQuery,
  useGetStaffDashboardQuery,
  useGetStaffLeadsQuery,
  useGetStaffLeadDetailQuery,
  useLogStaffContactAttemptMutation,
  useGetStaffTasksQuery,
  useCreateStaffTaskMutation,
  useUpdateStaffTaskMutation,
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useGetProductFormQuery,
  useGetLocationStatesQuery,
  useGetLocationDistrictsQuery,
  useGetLocationCitiesQuery,
  useSearchPincodesQuery,
  useGetCustomerDashboardQuery,
  useGetCustomerApplicationsQuery,
  useCreateCustomerApplicationMutation,
  useGetCustomerApplicationDetailQuery,
  useSaveApplicationStepMutation,
  useSubmitApplicationMutation,
  useWithdrawApplicationMutation,
  useRespondToInfoRequestMutation,
  useGetAdminApplicationsQuery,
  useGetAdminApplicationDetailQuery,
  useAddAdminApplicationNoteMutation,
  useTransitionAdminApplicationMutation,
  useRequestAdminApplicationInfoMutation,
  useSubmitPublicGrievanceMutation,
  useGetCustomerSupportTicketsQuery,
  useCreateCustomerSupportTicketMutation,
  useGetCustomerSupportTicketDetailQuery,
  usePostCustomerSupportMessageMutation,
  useReopenCustomerSupportTicketMutation,
  useGetCustomerConsentsQuery,
  useUpdateCustomerPreferencesMutation,
  useRevokeCustomerConsentMutation,
  useGetCustomerPrivacyRequestsQuery,
  useCreateCustomerPrivacyRequestMutation,
  useGetStaffSupportTicketsQuery,
  useGetStaffSupportTicketDetailQuery,
  usePostStaffSupportMessageMutation,
  usePostStaffSupportInternalNoteMutation,
  useEscalateStaffSupportTicketMutation,
  useGetAdminSupportTicketsQuery,
  useGetAdminSupportTicketDetailQuery,
  useAssignAdminSupportTicketMutation,
  useTransitionAdminSupportTicketMutation,
  usePostAdminSupportMessageMutation,
  usePostAdminSupportInternalNoteMutation,
  useRunSupportSlaSweepMutation,
  useGetAdminPrivacyRequestsQuery,
  useProcessAdminPrivacyRequestMutation,
  useGetAdminCommunicationsQuery,
  useUpdateAdminCommunicationTemplateMutation,
  useGetAdminDocumentsQuery,
  useGetCustomerDocumentRequirementsQuery,
  useUploadCustomerDocumentMutation,
  useSaveCustomerBankDetailsMutation,
  useReviewAdminDocumentMutation,
  useRecordAdminLenderOutcomeMutation,
  useGetCustomerPaymentsQuery,
  useGetCustomerReceiptDetailQuery,
  useGetAdminPaymentsQuery,
  useReconcileAdminPaymentMutation,
  useGetAdminCustomersQuery,
  useGetAdminCustomerDetailQuery,
  useGetAdminDashboardQuery,
  useGetAdminReportsQuery,
  useCreateAdminReportExportMutation,
  useGetAdminSettingsOverviewQuery,
  useCreateAdminProductMutation,
  usePublishAdminFormVersionMutation,
  useUpdateAdminIntegrationMutation,
  useRunAdminRetentionCleanupMutation,
} = baseApi;
