import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardList,
  Headphones,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import logoSvg from '../assets/logo.svg';
import { COMPANY_CONFIG } from '../data/companyConfig';

const VARIANT_CONFIG = {
  customer: {
    screenClass: 'uf-auth-customer',
    badgeIcon: Sparkles,
    badge: null,
    title: 'Your loan journey, simplified & transparent.',
    subtitle:
      'Apply once, save and resume your multi-step application anytime, track real-time status, and raise support requests with zero intermediary fees.',
    features: [
      {
        icon: CheckCircle2,
        title: 'Zero intermediary fee',
        text: 'No charges to submit an enquiry, track progress, withdraw, or contact support.',
      },
      {
        icon: Headphones,
        title: 'Guided assistance & grievance desk',
        text: 'Dedicated customer helpdesk with clear ticket tracking and timelines.',
      },
      {
        icon: ShieldCheck,
        title: 'DPDP privacy-first design',
        text: 'Never share your OTP, UPI PIN, netbanking password, or card details with anyone.',
      },
    ],
    footerLeft: `MSME Udyam Reg: ${COMPANY_CONFIG.udyamNumber}`,
    footerRight: 'www.utkarshfinance.net',
    topTag: null,
  },
  staff: {
    screenClass: 'uf-auth-staff',
    badgeIcon: Users,
    badge: 'Internal Operations • Staff Workspace',
    title: 'Operations & Lead Management Desk.',
    subtitle:
      'Dedicated workspace for authorized sales, telecalling, and support teams to manage assigned leads, follow-up SLAs, tasks, and customer tickets.',
    features: [
      {
        icon: ClipboardList,
        title: 'Assigned lead & task queues',
        text: 'Real-time daily quota tracking, call dispositions, and scheduled callbacks.',
      },
      {
        icon: Lock,
        title: 'Isolated internal collaboration',
        text: 'Staff internal notes remain strictly separated from customer-facing views.',
      },
      {
        icon: KeyRound,
        title: 'Protected sessions',
        text: 'Every employee session uses isolated HttpOnly cookies and CSRF protection.',
      },
    ],
    footerLeft: 'Authorized Employees Only',
    footerRight: 'staff.utkarshfinance.net',
    topTag: 'Staff Desk',
  },
  admin: {
    screenClass: 'uf-auth-admin',
    badgeIcon: ShieldAlert,
    badge: 'Central Control • Zero-Trust Access',
    title: 'Admin & Compliance Command Center.',
    subtitle:
      'Executive oversight for RBAC governance, automated lead allocation policies, lender outcome verification, analytics exports, and immutable audit trails.',
    features: [
      {
        icon: KeyRound,
        title: 'Role-based access control',
        text: 'Privileged sessions are scoped by strict RBAC permissions and isolated cookies.',
      },
      {
        icon: ShieldCheck,
        title: 'Immutable audit ledger',
        text: 'Every role change, allocation override, and export is permanently logged.',
      },
      {
        icon: Lock,
        title: 'RBI & DPDP release gates',
        text: 'Restricted document, lender, and payment flags stay safely gated by default.',
      },
    ],
    footerLeft: 'Zero-Trust Privileged Portal',
    footerRight: 'admin.utkarshfinance.net',
    topTag: 'Command Center',
  },
};

export default function AuthLayout({ variant = 'customer' }) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.customer;
  const BadgeIcon = cfg.badgeIcon;
  const isPublicCustomer = variant === 'customer';

  return (
    <MotionConfig reducedMotion="user">
    <div className={`uf-auth-screen ${cfg.screenClass}`}>
      {/* Full-Height Branded Left Hero */}
      <motion.aside
        className="uf-auth-hero"
        initial={{ opacity: 0, x: -18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      >
        {cfg.badge && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span className="uf-auth-hero-badge">
              <BadgeIcon size={12} /> {cfg.badge}
            </span>
          </div>
        )}

        <div style={{ margin: 'auto 0', padding: '24px 0' }}>
          <h1 className="uf-auth-hero-title">{cfg.title}</h1>
          <p className="uf-auth-hero-sub">{cfg.subtitle}</p>

          <div className="uf-auth-feature-list">
            {cfg.features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="uf-auth-feature-item">
                  <Icon
                    size={18}
                    style={{
                      color:
                        variant === 'admin'
                          ? '#34d399'
                          : variant === 'staff'
                            ? '#22d3ee'
                            : '#fb923c',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  />
                  <div>
                    <strong>{f.title}</strong>
                    <span>{f.text}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="uf-auth-hero-footer">
          <span>
            <strong style={{ color: '#e2e8f0' }}>{cfg.footerLeft}</strong>
          </span>
          <code style={{ color: '#cbd5e1', fontSize: 12 }}>{cfg.footerRight}</code>
        </div>
      </motion.aside>

      {/* Full-Height Right Form Panel */}
      <motion.section
        className="uf-auth-panel"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
      >
        <header className="uf-auth-panel-top">
          <Link to="/" aria-label="Utkarsh Finance Home" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
            <img src={logoSvg} alt="Utkarsh Finance" style={{ height: 34, width: 'auto' }} />
          </Link>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {isPublicCustomer ? (
              <>
                <Link to="/" className="btn btn-outline btn-sm">Public Site</Link>
                <Link to="/help" className="btn btn-outline btn-sm">Help &amp; Grievance</Link>
              </>
            ) : (
              <span className={`uf-auth-chip uf-auth-chip-${variant}`} style={{ marginBottom: 0 }}>
                <Lock size={11} /> {cfg.topTag}
              </span>
            )}
          </div>
        </header>

        <main className="uf-auth-panel-body">
          <div className="uf-auth-form-shell">
            <Outlet />
          </div>
        </main>

        <footer className="uf-auth-panel-footer">
          <span>{COMPANY_CONFIG.legalEntityName} &bull; Udyam: {COMPANY_CONFIG.udyamNumber}</span>
          {isPublicCustomer ? (
            <span style={{ display: 'inline-flex', gap: 12 }}>
              <Link to="/privacy-policy">Privacy Policy</Link>
              <Link to="/term-of-use">Terms</Link>
            </span>
          ) : (
            <span>All sign-in attempts are audited.</span>
          )}
        </footer>
      </motion.section>
    </div>
    </MotionConfig>
  );
}
