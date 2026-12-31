/// <reference types="node" />
import { MessageChannel, PrismaClient } from '@prisma/client';

interface SeedTemplateInput {
  templateKey: string;
  channel: MessageChannel;
  subject?: string;
  bodyTemplate: string;
  placeholders: string[];
  externalTemplateId?: string | null;
  status: 'DRAFT' | 'APPROVED';
}

const DEFAULT_TEMPLATES: SeedTemplateInput[] = [
  // ---------- OTP ----------
  {
    templateKey: 'OTP_VERIFICATION',
    channel: MessageChannel.SMS,
    bodyTemplate: 'Your Utkarsh Finance verification code is {otp}. Valid for {minutes} minutes. Do not share it.',
    placeholders: ['otp', 'minutes'],
    externalTemplateId: null, // Paste MSG91 DLT template ID here
    status: 'DRAFT',
  },
  {
    templateKey: 'OTP_VERIFICATION',
    channel: MessageChannel.EMAIL,
    subject: 'Your Utkarsh Finance Verification Code',
    bodyTemplate: 'Your verification code is {otp}. Valid for {minutes} minutes. Do not share this code with anyone.',
    placeholders: ['otp', 'minutes'],
    externalTemplateId: 'utkarsh_otp_verification_2',
    status: 'APPROVED',
  },
  {
    templateKey: 'OTP_VERIFICATION',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Your Utkarsh Finance verification code is {otp}. Valid for {minutes} minutes.',
    placeholders: ['otp', 'minutes'],
    externalTemplateId: null, // Paste MSG91 WhatsApp template name here
    status: 'DRAFT',
  },

  // ---------- APPLICATIONS ----------
  {
    templateKey: 'APPLICATION_SUBMITTED',
    channel: MessageChannel.SMS,
    bodyTemplate: 'Hi {name}, your loan application {referenceCode} has been submitted to Utkarsh Finance.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: null,
    status: 'DRAFT',
  },
  {
    templateKey: 'APPLICATION_SUBMITTED',
    channel: MessageChannel.EMAIL,
    subject: 'Application Received — {referenceCode}',
    bodyTemplate: 'Hi {name}, we have received your loan application ({referenceCode}). Our team will review it shortly.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_application_submitted',
    status: 'APPROVED',
  },
  {
    templateKey: 'APPLICATION_SUBMITTED',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Dear {name}, we have received your loan application. Reference number: {referenceCode}. Our team will review it and contact you if anything more is needed. Approval is subject to eligibility checks.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_application_submitted',
    status: 'APPROVED',
  },

  {
    templateKey: 'APPLICATION_LENDER_OUTCOME',
    channel: MessageChannel.EMAIL,
    subject: 'Application Status Update — {referenceCode}',
    bodyTemplate: 'Hi {name}, there is a new decision update on your application ({referenceCode}). Please log in to view details.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_application_lender_outcome',
    status: 'APPROVED',
  },
  {
    templateKey: 'APPLICATION_LENDER_OUTCOME',
    channel: MessageChannel.SMS,
    bodyTemplate: 'Hi {name}, there is an update on application {referenceCode}. Please check your Utkarsh Finance portal.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: null,
    status: 'DRAFT',
  },
  {
    templateKey: 'APPLICATION_LENDER_OUTCOME',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Dear {name}, there is a new decision update on your loan application {referenceCode}. Please log in to your portal to view the details.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_application_lender_outcome',
    status: 'APPROVED',
  },

  // ---------- RECEIPTS ----------
  {
    templateKey: 'RECEIPT_GENERATED',
    channel: MessageChannel.EMAIL,
    subject: 'Payment Receipt — {referenceCode}',
    bodyTemplate: 'Hi {name}, your payment receipt ({referenceCode}) is ready in your Utkarsh Finance portal.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_receipt_generated',
    status: 'APPROVED',
  },
  {
    templateKey: 'RECEIPT_GENERATED',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Dear {name}, a receipt has been generated for your payment. Receipt reference: {referenceCode}. You can view it in your Utkarsh Finance portal.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_receipt_generated',
    status: 'APPROVED',
  },

  // ---------- SUPPORT TICKETS ----------
  {
    templateKey: 'TICKET_CREATED',
    channel: MessageChannel.EMAIL,
    subject: 'Support Ticket Created — {referenceCode}',
    bodyTemplate: 'Hi {name}, your support ticket ({referenceCode}) has been logged. Our team will respond shortly.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_ticket_created',
    status: 'APPROVED',
  },
  {
    templateKey: 'TICKET_CREATED',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Dear {name}, your support ticket {referenceCode} has been created. Our team will review it and respond through the portal.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_ticket_created',
    status: 'APPROVED',
  },
  {
    templateKey: 'TICKET_REPLIED',
    channel: MessageChannel.EMAIL,
    subject: 'New Reply on Ticket — {referenceCode}',
    bodyTemplate: 'Hi {name}, our support team replied to ticket {referenceCode}. Please check your portal.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_ticket_replied',
    status: 'APPROVED',
  },
  {
    templateKey: 'TICKET_REPLIED',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Dear {name}, our team has replied to your support ticket {referenceCode}. Please log in to your portal to read the reply.',
    placeholders: ['name', 'referenceCode'],
    externalTemplateId: 'utkarsh_ticket_replied',
    status: 'APPROVED',
  },

  // ---------- STAFF / LEADS ----------
  {
    templateKey: 'STAFF_INVITE',
    channel: MessageChannel.EMAIL,
    subject: 'You are invited to Utkarsh Finance Portal',
    bodyTemplate: 'Hi {name}, your staff account has been created. Please use the invite link to set your password.',
    placeholders: ['name'],
    externalTemplateId: 'utkarsh_staff_invite',
    status: 'APPROVED',
  },
  {
    templateKey: 'STAFF_INVITE',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Dear {name}, you have been invited to join the Utkarsh Finance staff portal. Please use your invite link to set your password.',
    placeholders: ['name'],
    externalTemplateId: 'utkarsh_staff_invite',
    status: 'APPROVED',
  },
  {
    templateKey: 'LEAD_ASSIGNED',
    channel: MessageChannel.EMAIL,
    subject: 'New Lead Assigned — {referenceCode}',
    bodyTemplate: 'A new lead ({referenceCode}) has been assigned to you. Please follow up promptly.',
    placeholders: ['referenceCode'],
    externalTemplateId: 'utkarsh_lead_assigned',
    status: 'APPROVED',
  },
  {
    templateKey: 'LEAD_ASSIGNED',
    channel: MessageChannel.WHATSAPP,
    bodyTemplate: 'Hello, a new lead with reference {referenceCode} has been assigned to you. Please review it in the staff portal and follow up.',
    placeholders: ['referenceCode'],
    externalTemplateId: 'utkarsh_lead_assigned',
    status: 'APPROVED',
  },
];

async function seedMessageTemplates() {
  const prisma = new PrismaClient();
  try {
    for (const tpl of DEFAULT_TEMPLATES) {
      await prisma.messageTemplate.upsert({
        where: {
          channel_templateKey_locale_version: {
            channel: tpl.channel,
            templateKey: tpl.templateKey,
            locale: 'en',
            version: 1,
          },
        },
        update: {
          externalTemplateId: tpl.externalTemplateId ?? null,
          status: tpl.status,
          subject: tpl.subject ?? null,
          bodyTemplate: tpl.bodyTemplate,
          placeholders: tpl.placeholders,
        },
        create: {
          templateKey: tpl.templateKey,
          channel: tpl.channel,
          locale: 'en',
          provider: 'msg91',
          externalTemplateId: tpl.externalTemplateId ?? null,
          subject: tpl.subject ?? null,
          bodyTemplate: tpl.bodyTemplate,
          placeholders: tpl.placeholders,
          status: tpl.status,
          version: 1,
        },
      });
    }
    console.log(`Seeded ${DEFAULT_TEMPLATES.length} message templates (idempotent).`);
  } finally {
    await prisma.$disconnect();
  }
}

seedMessageTemplates().catch((err) => {
  console.error('Failed to seed message templates:', err);
  process.exit(1);
});
