import {
  EXPORT_FORMATS,
  EXPORT_TYPES,
  LEAD_DISPOSITIONS,
  PRIVACY_REQUEST_TYPES,
  SUPPORTED_LANGUAGES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '@utkarsh/contracts';

export const API_TAG_TYPES = [
  'Session',
  'Catalog',
  'Leads',
  'Applications',
  'Documents',
  'Tasks',
  'Tickets',
  'Payments',
  'Notifications',
  'Staff',
  'Admin',
  'Consents',
  'Privacy',
  'Comms',
];

export const SUPPORT_UI_CONSTANTS = {
  CATEGORIES: TICKET_CATEGORIES,
  PRIORITIES: TICKET_PRIORITIES,
  STATUSES: TICKET_STATUSES,
  FREE_HELPDESK_NOTICE:
    'Customer support is 100% free. Never share OTPs, passwords, banking PINs, or pay advance fees.',
};

export const PRIVACY_UI_CONSTANTS = {
  REQUEST_TYPES: PRIVACY_REQUEST_TYPES,
  LANGUAGES: SUPPORTED_LANGUAGES,
};

export const LEAD_UI_CONSTANTS = {
  DISPOSITIONS: LEAD_DISPOSITIONS,
};

export const EXPORT_UI_CONSTANTS = {
  TYPES: EXPORT_TYPES,
  FORMATS: EXPORT_FORMATS,
};
