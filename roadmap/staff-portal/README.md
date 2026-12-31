# Staff Operations Portal (`apps/staff` — Port `5174`)

**Domain:** `https://staff.utkarshfinance.net`  
**Local:** `http://localhost:5174`  
**Auth:** Isolated cookie session (`Work Email + Password + TOTP MFA` only — no Customer OTP or public signup)  
**Login UI:** Full-screen slate-teal grid hero (`variant="staff"`) + `noindex, nofollow`

---

## ✅ Already Covered (Done)

- **Standalone App & Domain Separation:** Own `package.json`, `vite.config.js`, `dist/` bundle, port `5174`, and post-login redirect to `/staff/dashboard`.
- **Secure Employee Auth:** `/auth/login`, `/auth/recover`, `/auth/accept-invite` with mandatory TOTP MFA flow.
- **Portal Shell:** Collapsible navy sidebar, topbar breadcrumbs, profile menu, notification dropdown, smooth `framer-motion` route transitions.
- **Staff Dashboard:** `/staff/dashboard` (daily KPIs, assigned leads, due follow-ups, active tasks).
- **Lead Operations:** `/staff/leads`, `/staff/leads/:id`, `/staff/follow-ups` (masked contact details, call attempts, dispositions, internal notes).
- **Task Management:** `/staff/tasks` (create, update status, track due dates).
- **Support Queue:** `/staff/support`, `/staff/support/:ticketId` (customer-visible replies + strictly isolated internal notes).
- **Notifications & Profile:** `/staff/notifications`, `/staff/profile`.

---

## ⏳ Pending (To Build / Connect)

- [ ] **Assigned Application Workspace (`/staff/applications/:id`):** Let assigned staff view permitted application metadata, request missing info, and escalate cases directly from the Staff Portal.
- [ ] **Live Availability Toggle & Quota Meter:** One-click `AVAILABLE / BUSY / OFFLINE / ON_LEAVE` switch + daily lead quota progress bar (`e.g. 6 / 10 assigned today`) on `/staff/dashboard`.
- [ ] **Dedicated Follow-Ups Calendar / Agenda View:** Separate `/staff/follow-ups` schedule view (currently shares `StaffLeadsPage`).
- [ ] **Real-Time SSE Toast Alerts:** Instant notification when the atomic allocator assigns a new lead to the staff member.
- [ ] **Staff Analytics Charts (`recharts`):** Daily calls logged, conversion trend, and SLA completion rate chart on `/staff/dashboard`.

---

## 💡 Ideas & Future Enhancements

- **Power-User Keyboard Shortcuts:** `J/K` to jump between leads, `C` to log call disposition, `T` to create quick follow-up task, `Esc` to close drawer.
- **Call Script & Quick Disposition Templates:** Pre-approved, compliant call prompts & 1-click disposition buttons (`Connected`, `Callback Requested`, `No Answer`, `Opt-Out`).
- **Smart Snooze / Callback Scheduler:** Pick `+2h`, `Tomorrow 10 AM IST`, or custom slot with duplicate-reminder protection.
- **Shift Handover Summary:** End-of-day digest listing pending callbacks, escalations, and overdue tasks.
- **Duplicate Lead Flagging UI:** Allow staff to flag suspected duplicate leads for Admin review without merging silently.
- **Role-Aware Quick Filters:** Saved tabs like *"Due Today"*, *"Fresh Assigned"*, *"Waiting for Customer"*, *"SLA Risk"*.
