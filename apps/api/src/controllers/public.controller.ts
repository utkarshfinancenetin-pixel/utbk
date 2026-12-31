import type { LeadsService, SupportService } from '@utkarsh/domain';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { sendSuccess } from '../middleware/index.js';
import { toSafeTicketDto } from './support-privacy.controller.js';

export type PublicController = ReturnType<typeof PublicController>;

export function PublicController(
  leadsService: LeadsService,
  supportService: SupportService
) {
  return {
    createEnquiry: asyncHandler(async (req, res) => {
    const result = await leadsService.createLead({
      fullName: req.body.fullName,
      phone: req.body.phone,
      email: req.body.email || null,
      product: req.body.loanType || null,
      requestedAmountRupees: req.body.loanAmount ?? null,
      stateCode: req.body.stateCode || null,
      city: req.body.city || null,
      languagePreference: req.body.languagePreference,
      source: 'WEBSITE',
      utmParams: req.body.utmParams ?? {},
      consentContact: true,
      consentMarketing: Boolean(req.body.consentMarketing),
      ipAddress: req.ip ?? null,
      requestId: req.requestId,
    });

    sendSuccess(
      req,
      res,
      {
        leadId: result.lead.id,
        referenceCode: result.lead.referenceCode,
        status: result.lead.status,
        createdAt: result.lead.createdAt,
        acknowledgementNote:
          'Your enquiry has been logged. Submission of an enquiry is not a loan approval or credit decision.',
      },
      HTTP_STATUS.CREATED
    );
  }),

    createGrievance: asyncHandler(async (req, res) => {
    const result = await supportService.createPublicGrievance({
      fullName: req.body.fullName,
      email: req.body.email || null,
      phone: req.body.phone,
      category: req.body.category,
      subject: req.body.subject,
      message: req.body.message,
      applicationReference: req.body.applicationReference || null,
      ipAddress: req.ip ?? null,
      requestId: req.requestId,
    });

    sendSuccess(
      req,
      res,
      {
        ticket: toSafeTicketDto(result.ticket),
        ackMessage: result.ackMessage,
      },
      HTTP_STATUS.CREATED
    );
  }),
  };
}
