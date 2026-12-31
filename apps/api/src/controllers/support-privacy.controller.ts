import type { TicketStatus } from '@utkarsh/contracts';
import type {
  PrivacyAndCommsService,
  PrivacyRequestStatus,
  SupportService,
  SupportTicketDetail,
  SupportTicketRecord,
  TicketPriority,
} from '@utkarsh/domain';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { buildPaginationMeta, sendSuccess } from '../middleware/index.js';

export function toSafeTicketDto(ticket: SupportTicketRecord) {
  const { customerEmail: _ignoredEmail, ...safe } = ticket;
  return safe;
}

export function toSafeTicketDetailDto(detail: SupportTicketDetail) {
  const { customerEmail: _ignoredEmail, ...safe } = detail;
  return safe;
}

export type SupportPrivacyController = ReturnType<typeof SupportPrivacyController>;

export function SupportPrivacyController(
  supportService: SupportService,
  privacyCommsService: PrivacyAndCommsService
) {
  return {
    listCustomerTickets: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      status?: TicketStatus;
      limit: number;
      offset: number;
    };
    const data = await supportService.listTickets(req.actor!, q);
    sendSuccess(
      req,
      res,
      { items: data.items.map(toSafeTicketDto) },
      HTTP_STATUS.OK,
      buildPaginationMeta(data.total, q.limit, q.offset, data.items.length)
    );
  }),

    createCustomerTicket: asyncHandler(async (req, res) => {
    const ticket = await supportService.createCustomerTicket(req.actor!, {
      category: req.body.category,
      subject: req.body.subject,
      message: req.body.message,
      applicationId: req.body.applicationId ?? null,
      priority: req.body.priority as TicketPriority | undefined,
      requestId: req.requestId,
    });
    sendSuccess(req, res, { ticket: toSafeTicketDetailDto(ticket) }, HTTP_STATUS.CREATED);
  }),

    getTicketDetail: asyncHandler(async (req, res) => {
    const ticket = await supportService.getTicketDetail(
      req.actor!,
      String(req.params.id)
    );
    sendSuccess(req, res, { ticket: toSafeTicketDetailDto(ticket) }, HTTP_STATUS.OK);
  }),

    addCustomerMessage: asyncHandler(async (req, res) => {
    const message = await supportService.addCustomerMessage(
      req.actor!,
      String(req.params.id),
      req.body.body,
      req.requestId
    );
    sendSuccess(req, res, { message }, HTTP_STATUS.CREATED);
  }),

    reopenCustomerTicket: asyncHandler(async (req, res) => {
    const ticket = await supportService.reopenCustomerTicket(
      req.actor!,
      String(req.params.id),
      req.body.reason,
      req.requestId
    );
    sendSuccess(req, res, { ticket: toSafeTicketDto(ticket) }, HTTP_STATUS.OK);
  }),

    getCustomerConsents: asyncHandler(async (req, res) => {
    const data = await privacyCommsService.getCustomerConsentsAndPreferences(
      req.actor!
    );
    sendSuccess(req, res, data, HTTP_STATUS.OK);
  }),

    updateCustomerPreferences: asyncHandler(async (req, res) => {
    const result = await privacyCommsService.updatePreferences(
      req.actor!,
      req.body,
      req.ip ?? null,
      req.requestId
    );
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    revokeConsent: asyncHandler(async (req, res) => {
    const result = await privacyCommsService.revokeConsent(
      req.actor!,
      String(req.params.purpose),
      req.body.reason || undefined,
      req.ip ?? null,
      req.requestId
    );
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    listCustomerPrivacyRequests: asyncHandler(async (req, res) => {
    const q = req.query as unknown as { limit: number; offset: number };
    const data = await privacyCommsService.listCustomerPrivacyRequests(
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

    createCustomerPrivacyRequest: asyncHandler(async (req, res) => {
    const privacyRequest =
      await privacyCommsService.createCustomerPrivacyRequest(
        req.actor!,
        req.body,
        req.requestId
      );
    sendSuccess(req, res, { privacyRequest }, HTTP_STATUS.CREATED);
  }),

    listOperationalTickets: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      status?: TicketStatus;
      priority?: TicketPriority;
      slaBreachedOnly?: boolean;
      search?: string;
      limit: number;
      offset: number;
    };
    const data = await supportService.listTickets(req.actor!, q);
    sendSuccess(
      req,
      res,
      { items: data.items.map(toSafeTicketDto) },
      HTTP_STATUS.OK,
      buildPaginationMeta(data.total, q.limit, q.offset, data.items.length)
    );
  }),

    addStaffReply: asyncHandler(async (req, res) => {
    const message = await supportService.addStaffReply(
      req.actor!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    sendSuccess(req, res, { message }, HTTP_STATUS.CREATED);
  }),

    addInternalNote: asyncHandler(async (req, res) => {
    const note = await supportService.addInternalNote(
      req.actor!,
      String(req.params.id),
      req.body.body,
      req.requestId
    );
    sendSuccess(req, res, { note }, HTTP_STATUS.CREATED);
  }),

    escalateTicket: asyncHandler(async (req, res) => {
    const ticket = await supportService.escalateTicket(
      req.actor!,
      String(req.params.id),
      req.body.reason,
      req.requestId
    );
    sendSuccess(req, res, { ticket: toSafeTicketDto(ticket) }, HTTP_STATUS.OK);
  }),

    assignTicket: asyncHandler(async (req, res) => {
    const ticket = await supportService.assignTicket(
      req.actor!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    sendSuccess(req, res, { ticket: toSafeTicketDto(ticket) }, HTTP_STATUS.OK);
  }),

    transitionTicket: asyncHandler(async (req, res) => {
    const ticket = await supportService.transitionTicket(
      req.actor!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    sendSuccess(req, res, { ticket: toSafeTicketDto(ticket) }, HTTP_STATUS.OK);
  }),

    runSlaSweep: asyncHandler(async (req, res) => {
    const result = await supportService.runSlaSweep();
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    listAdminPrivacyRequests: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      status?: PrivacyRequestStatus;
      limit: number;
      offset: number;
    };
    const data = await privacyCommsService.listAdminPrivacyRequests(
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

    processPrivacyRequest: asyncHandler(async (req, res) => {
    const privacyRequest = await privacyCommsService.processPrivacyRequest(
      req.actor!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    sendSuccess(req, res, { privacyRequest }, HTTP_STATUS.OK);
  }),

    listCommunicationSettings: asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      channel?: string;
      status?: string;
      limit: number;
      offset: number;
    };
    const data = await privacyCommsService.listCommunicationSettings(
      req.actor!,
      q
    );
    sendSuccess(
      req,
      res,
      {
        templates: data.templates,
        deliveries: data.deliveries.items,
      },
      HTTP_STATUS.OK,
      buildPaginationMeta(
        data.deliveries.total,
        q.limit,
        q.offset,
        data.deliveries.items.length
      )
    );
  }),

    updateCommunicationTemplate: asyncHandler(async (req, res) => {
    const template = await privacyCommsService.updateCommunicationTemplate(
      req.actor!,
      String(req.params.id),
      req.body,
      req.requestId
    );
    sendSuccess(req, res, { template }, HTTP_STATUS.OK);
  }),
  };
}
