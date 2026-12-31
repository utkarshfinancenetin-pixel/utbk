import {
  BarChart3,
  Bell,
  Briefcase,
  ClipboardList,
  CreditCard,
  FileText,
  FolderLock,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  Shield,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { APP_ROUTES } from './routes.constants.js';

export const PORTAL_ROLE_GROUPS = {
  CUSTOMER: ['CUSTOMER'],
  STAFF: ['STAFF', 'SUPPORT_AGENT', 'TEAM_LEAD'],
  ADMIN: ['SUPER_ADMIN', 'ADMIN', 'TEAM_LEAD', 'FINANCE_REVIEWER', 'AUDITOR'],
};

export const CUSTOMER_NAV = [
  { to: APP_ROUTES.CUSTOMER.DASHBOARD, label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: APP_ROUTES.CUSTOMER.NEW_APPLICATION, label: 'Apply New Loan', icon: FileText },
  { to: APP_ROUTES.CUSTOMER.APPLICATIONS, label: 'My Applications', icon: Briefcase, end: true },
  { to: APP_ROUTES.CUSTOMER.DOCUMENTS, label: 'Documents', icon: FolderLock },
  { to: APP_ROUTES.CUSTOMER.PAYMENTS, label: 'Payments & Receipts', icon: CreditCard },
  { to: APP_ROUTES.CUSTOMER.NOTIFICATIONS, label: 'Notifications', icon: Bell },
  { to: APP_ROUTES.CUSTOMER.SUPPORT, label: 'Support', icon: LifeBuoy },
  { to: APP_ROUTES.CUSTOMER.PROFILE, label: 'Profile', icon: User },
  { to: APP_ROUTES.CUSTOMER.PRIVACY, label: 'Privacy & Consents', icon: Shield },
];

export const STAFF_NAV = [
  { to: APP_ROUTES.STAFF.DASHBOARD, label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: APP_ROUTES.STAFF.LEADS, label: 'My Leads', icon: Users },
  { to: APP_ROUTES.STAFF.TASKS, label: 'Tasks', icon: ClipboardList },
  { to: APP_ROUTES.STAFF.FOLLOW_UPS, label: 'Follow-ups', icon: Bell },
  { to: APP_ROUTES.STAFF.SUPPORT, label: 'Support Queue', icon: LifeBuoy },
  { to: APP_ROUTES.STAFF.NOTIFICATIONS, label: 'Notifications', icon: Bell },
  { to: APP_ROUTES.STAFF.PROFILE, label: 'My Profile', icon: User },
];

export const ADMIN_NAV = [
  { to: APP_ROUTES.ADMIN.DASHBOARD, label: 'Overview', icon: LayoutDashboard, end: true },
  { to: APP_ROUTES.ADMIN.LEADS, label: 'Leads CRM', icon: Users },
  { to: APP_ROUTES.ADMIN.CUSTOMERS, label: 'Customers', icon: UserCheck },
  { to: APP_ROUTES.ADMIN.APPLICATIONS, label: 'Applications', icon: FileText },
  { to: APP_ROUTES.ADMIN.DOCUMENTS, label: 'Documents', icon: FolderLock },
  { to: APP_ROUTES.ADMIN.STAFF, label: 'Staff & Teams', icon: Briefcase },
  { to: APP_ROUTES.ADMIN.ROLES, label: 'Roles & RBAC', icon: Shield },
  { to: APP_ROUTES.ADMIN.ALLOCATIONS, label: 'Allocations', icon: ClipboardList },
  { to: APP_ROUTES.ADMIN.TASKS, label: 'Tasks & SLA', icon: ClipboardList },
  { to: APP_ROUTES.ADMIN.PAYMENTS, label: 'Payments', icon: CreditCard },
  { to: APP_ROUTES.ADMIN.SUPPORT, label: 'Support & Grievances', icon: LifeBuoy },
  { to: APP_ROUTES.ADMIN.REPORTS, label: 'Reports & Exports', icon: BarChart3 },
  { to: APP_ROUTES.ADMIN.NOTIFICATIONS, label: 'Notifications', icon: Bell },
  { to: APP_ROUTES.ADMIN.SETTINGS_PRODUCTS, label: 'Settings & Audit', icon: Settings },
];

export const ADMIN_SETTINGS_LINKS = [
  { to: APP_ROUTES.ADMIN.SETTINGS_PRODUCTS, label: 'Products & Catalog', section: 'products' },
  { to: APP_ROUTES.ADMIN.SETTINGS_FORMS, label: 'Dynamic Forms', section: 'forms' },
  { to: APP_ROUTES.ADMIN.SETTINGS_LOCATIONS, label: 'Serviceable Locations', section: 'locations' },
  { to: APP_ROUTES.ADMIN.SETTINGS_INTEGRATIONS, label: 'Integrations & Flags', section: 'integrations' },
  { to: APP_ROUTES.ADMIN.SETTINGS_SECURITY, label: 'Security & Retention', section: 'security' },
  { to: APP_ROUTES.ADMIN.SETTINGS_COMPLIANCE, label: 'Compliance Gates', section: 'compliance' },
  { to: APP_ROUTES.ADMIN.SETTINGS_COMMUNICATIONS, label: 'Templates & Comms', section: 'communications' },
  { to: APP_ROUTES.ADMIN.SETTINGS_CONSENTS, label: 'Consents & DPDP', section: 'consents' },
  { to: APP_ROUTES.ADMIN.SETTINGS_AUDIT, label: 'Audit Log', section: 'audit' },
];
