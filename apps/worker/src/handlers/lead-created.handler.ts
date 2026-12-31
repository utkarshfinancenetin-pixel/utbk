import type { ServerConfig } from '@utkarsh/config';
import type {
  LeasedOutboxRow,
  PrismaOutboxRepository,
  PrismaUnitOfWork,
  PrismaWorkerRepository,
} from '@utkarsh/db';
import type { AllocationService } from '@utkarsh/domain';
import type { GoogleSheetsMirrorAdapter } from '@utkarsh/integrations';
import { WORKER_CONSUMERS } from '../constants.js';

export interface LeadCreatedHandlerDeps {
  config: ServerConfig;
  uow: PrismaUnitOfWork;
  outboxRepo: PrismaOutboxRepository;
  workerRepo: PrismaWorkerRepository;
  allocationService: AllocationService;
  sheets: ReturnType<typeof GoogleSheetsMirrorAdapter>;
  onLeadCreated?: (leadId: string, correlationId: string) => Promise<void>;
}

export function createLeadCreatedHandler(deps: LeadCreatedHandlerDeps) {
  async function syncLeadToSheetIfWebsite(leadId: string): Promise<void> {
    if (!deps.config.googleSheet.syncEnabled) return;

    const lead = await deps.workerRepo.findLeadForSheetSync(leadId);
    if (!lead || lead.source !== 'WEBSITE') return;

    await deps.sheets.syncEnquiryOneWay({
      formType: 'loan_application',
      applicationId: lead.referenceCode,
      fullName: lead.fullName,
      phone: lead.phoneE164,
      email: lead.email ?? '',
      city: lead.cityName ?? '',
      loanType: lead.productSlug ?? '',
      loanAmount: lead.requestedAmountPaise
        ? Math.round(lead.requestedAmountPaise / 100)
        : undefined,
    });
  }

  return async function handleLeadCreated(event: LeasedOutboxRow): Promise<void> {
    const claimed = await deps.uow.runInTransaction((tx) =>
      deps.outboxRepo.tryClaimConsumerEvent(
        WORKER_CONSUMERS.LEAD_CREATED_ORCHESTRATOR,
        event.eventId,
        tx
      )
    );
    if (!claimed) return;

    if (deps.onLeadCreated) {
      await deps.onLeadCreated(event.aggregateId, event.correlationId);
    } else if (event.payload.eligibleForAutoAllocation) {
      await deps.allocationService.allocateSingleLeadSystem({
        leadId: event.aggregateId,
        correlationId: event.correlationId,
      });
    }

    await syncLeadToSheetIfWebsite(event.aggregateId);
  };
}
