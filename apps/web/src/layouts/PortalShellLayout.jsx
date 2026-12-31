import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { MotionConfig, motion } from 'framer-motion';
import {
  Briefcase,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { NotificationDropdown } from '@utkarsh/ui';
import logoWhiteSvg from '../assets/logo-white.svg';
import logoMarkSvg from '../assets/logo-mark.svg';
import { COMPANY_CONFIG } from '../data/companyConfig';
import { API_CONFIG } from '../constants';
import {
  baseApi,
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../api/baseApi';

function buildBreadcrumbs(pathname, navItems, portalTitle) {
  const segments = pathname.split('/').filter(Boolean);
  const rootPath = `/${segments[0] || ''}`;
  const crumbs = [{ label: portalTitle, to: `${rootPath}/dashboard` }];

  const matchedNav = navItems.find(
    (item) => pathname === item.to || (pathname.startsWith(`${item.to}/`) && item.to !== `${rootPath}/dashboard`)
  );
  if (matchedNav && matchedNav.to !== `${rootPath}/dashboard`) {
    crumbs.push({ label: matchedNav.label, to: matchedNav.to });
  } else if (segments.length > 1 && segments[1] !== 'dashboard') {
    const label = segments[1]
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    crumbs.push({ label, to: `${rootPath}/${segments[1]}` });
  }

  if (segments.length > 2) {
    const tail = segments[segments.length - 1];
    const isId = /^[0-9a-f-]{8,}$/i.test(tail);
    const isNumericStep = /^[1-6]$/.test(tail) && pathname.includes('/edit/');
    const label = isNumericStep
      ? `Step ${tail}`
      : tail === 'track'
        ? 'Tracking'
        : isId
          ? 'Record Detail'
          : tail.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    crumbs.push({ label, to: null });
  }

  return crumbs;
}

export default function PortalShellLayout({
  portalTitle,
  portalBadge,
  navItems,
  userSummary,
  userName,
  userRoles = [],
  onLogout,
  onLogoutAll,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const isCustomer = location.pathname.startsWith('/customer');
  const portalPrefix = isCustomer
    ? '/customer'
    : location.pathname.startsWith('/staff')
      ? '/staff'
      : '/admin';

  const notifQuery = useGetNotificationsQuery({ limit: 8 }, { pollingInterval: 45000 });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead] = useMarkAllNotificationsReadMutation();

  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return undefined;
    const es = new EventSource(API_CONFIG.SSE_EVENTS_URL, { withCredentials: true });
    es.addEventListener('hint', () => {
      dispatch(baseApi.util.invalidateTags(['Notifications']));
    });
    return () => es.close();
  }, [dispatch]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const onClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [profileOpen]);

  const notifications = notifQuery.data?.data?.items ?? [];
  const unreadCount = notifQuery.data?.data?.unreadCount ?? 0;
  const breadcrumbs = buildBreadcrumbs(location.pathname, navItems, portalTitle);

  return (
    <MotionConfig reducedMotion="user">
    <div className={`uf-portal ${isCustomer ? 'uf-portal-has-bottom-nav' : ''}`}>
      <div className={`uf-portal-shell ${collapsed ? 'uf-sidebar-collapsed' : ''}`}>
        <div
          className={`uf-sidebar-backdrop ${mobileOpen ? 'uf-sidebar-open' : ''}`}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        <aside
          className={`uf-sidebar uf-no-print ${mobileOpen ? 'uf-sidebar-open' : ''}`}
          aria-label={`${portalTitle} navigation`}
        >
          <div className="uf-sidebar-brand-row">
            <Link
              to="/"
              className={`uf-sidebar-brand ${collapsed ? 'is-collapsed' : ''}`}
              aria-label="Utkarsh Finance Home"
              title="Utkarsh Finance"
            >
              <img
                src={collapsed ? logoMarkSvg : logoWhiteSvg}
                alt="Utkarsh Finance"
                className={collapsed ? 'uf-sidebar-logo-mark' : 'uf-sidebar-logo-full'}
              />
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="uf-desktop-only-btn uf-sidebar-collapse-btn"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
          </div>

          <div className="uf-sidebar-meta uf-sidebar-hide-collapsed">
            <div className="uf-sidebar-badge">{portalBadge}</div>
            <div className="uf-sidebar-title">{portalTitle}</div>
          </div>

          <nav className="uf-sidebar-nav">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => `uf-sidebar-link ${isActive ? 'active' : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="uf-sidebar-active-pill"
                          className="uf-sidebar-active-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        />
                      )}
                      {Icon && (
                        <span className="uf-sidebar-link-icon" aria-hidden="true">
                          <Icon size={17} strokeWidth={1.9} />
                        </span>
                      )}
                      <span className="uf-sidebar-link-label uf-sidebar-hide-collapsed">{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="uf-sidebar-footer uf-sidebar-hide-collapsed">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#e2e8f0', fontWeight: 600 }}>
              <ShieldCheck size={14} style={{ color: 'var(--uf-orange)', flexShrink: 0 }} />
              <span>{COMPANY_CONFIG.udyamNumber}</span>
            </div>
            <Link to="/" className="uf-sidebar-footer-link">
              &larr; Return to Public Website
            </Link>
          </div>
        </aside>

        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <header className="uf-topbar uf-no-print">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 auto' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm uf-mobile-only-btn"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label="Toggle portal menu"
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? <X size={16} /> : <Menu size={16} />}
              </button>

              <nav className="uf-breadcrumb" aria-label="Breadcrumb">
                <Link to={breadcrumbs[0].to} aria-label="Portal home" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <Home size={14} />
                </Link>
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.label + idx}>
                    <ChevronRight size={13} style={{ color: 'var(--uf-subtle)' }} />
                    {crumb.to && idx < breadcrumbs.length - 1 ? (
                      <Link to={crumb.to}>{crumb.label}</Link>
                    ) : (
                      <span className="uf-breadcrumb-current">{crumb.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <NotificationDropdown
                unreadCount={unreadCount}
                items={notifications}
                inboxTo={`${portalPrefix}/notifications`}
                onMarkAllRead={() => void markAllRead()}
                onOpenItem={(item) => {
                  if (!item.readAt) void markRead(item.id);
                  if (item.actionUrl) navigate(item.actionUrl);
                  else navigate(`${portalPrefix}/notifications`);
                }}
                renderLink={(to, label, onClick) => (
                  <Link
                    to={to}
                    onClick={onClick}
                    style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--uf-blue)' }}
                  >
                    {label}
                  </Link>
                )}
              />

              <div className="uf-dropdown-wrap" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="btn btn-outline btn-sm"
                  aria-expanded={profileOpen}
                  aria-label="User profile menu"
                  style={{ gap: 6 }}
                >
                  <User size={15} />
                  <span className="uf-hide-xs" style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {userName || userSummary || 'Account'}
                  </span>
                  <ChevronDown size={14} />
                </button>

                {profileOpen && (
                  <div className="uf-dropdown-menu" style={{ width: 250 }} role="menu">
                    <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--uf-border)' }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--uf-navy)' }}>
                        {userName || 'Signed In User'}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--uf-muted)', marginTop: 2 }}>
                        {userRoles.length > 0 ? userRoles.join(', ') : portalBadge}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gap: 2, padding: '6px 0' }}>
                      {(isCustomer || portalPrefix === '/staff') && (
                        <Link
                          to={`${portalPrefix}/profile`}
                          onClick={() => setProfileOpen(false)}
                          style={{ padding: '7px 10px', borderRadius: 6, fontSize: 13, color: 'var(--uf-ink)', display: 'flex', alignItems: 'center', gap: 8 }}
                        >
                          <User size={14} /> Profile &amp; Sessions
                        </Link>
                      )}
                      {isCustomer && (
                        <Link
                          to="/customer/privacy"
                          onClick={() => setProfileOpen(false)}
                          style={{ padding: '7px 10px', borderRadius: 6, fontSize: 13, color: 'var(--uf-ink)', display: 'flex', alignItems: 'center', gap: 8 }}
                        >
                          <Shield size={14} /> Privacy &amp; Consents
                        </Link>
                      )}
                      <Link
                        to="/help"
                        onClick={() => setProfileOpen(false)}
                        style={{ padding: '7px 10px', borderRadius: 6, fontSize: 13, color: 'var(--uf-ink)', display: 'flex', alignItems: 'center', gap: 8 }}
                      >
                        <LifeBuoy size={14} /> Help &amp; Grievance
                      </Link>
                    </div>

                    <div style={{ borderTop: '1px solid var(--uf-border)', paddingTop: 6, display: 'grid', gap: 4 }}>
                      {onLogoutAll && (
                        <button
                          type="button"
                          onClick={() => { setProfileOpen(false); onLogoutAll(); }}
                          style={{ textAlign: 'left', border: 'none', background: 'transparent', padding: '7px 10px', borderRadius: 6, fontSize: 12.5, color: 'var(--uf-muted)', cursor: 'pointer' }}
                        >
                          Sign Out All Devices
                        </button>
                      )}
                      {onLogout && (
                        <button
                          type="button"
                          onClick={() => { setProfileOpen(false); onLogout(); }}
                          className="btn btn-secondary btn-sm w-full"
                        >
                          <LogOut size={14} /> Sign Out
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="uf-portal-main">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </main>
        </div>
      </div>

      {isCustomer && (
        <nav className="uf-mobile-bottom-nav uf-no-print" aria-label="Customer mobile navigation">
          <NavLink to="/customer/dashboard" end className={({ isActive }) => `uf-mobile-bottom-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={18} />
            <span>Home</span>
          </NavLink>
          <NavLink to="/customer/applications/new" className={({ isActive }) => `uf-mobile-bottom-link ${isActive ? 'active' : ''}`}>
            <FilePlus2 size={18} />
            <span>Apply</span>
          </NavLink>
          <NavLink to="/customer/applications" end className={({ isActive }) => `uf-mobile-bottom-link ${isActive ? 'active' : ''}`}>
            <Briefcase size={18} />
            <span>Apps</span>
          </NavLink>
          <NavLink to="/customer/support" className={({ isActive }) => `uf-mobile-bottom-link ${isActive ? 'active' : ''}`}>
            <LifeBuoy size={18} />
            <span>Support</span>
          </NavLink>
          <NavLink to="/customer/profile" className={({ isActive }) => `uf-mobile-bottom-link ${isActive ? 'active' : ''}`}>
            <User size={18} />
            <span>Account</span>
          </NavLink>
        </nav>
      )}
    </div>
    </MotionConfig>
  );
}
