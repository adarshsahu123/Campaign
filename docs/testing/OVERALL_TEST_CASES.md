# Overall Test Cases (Beta) — VIZIQO

_Last updated: December 18, 2025_

This document is the **master QA checklist** for VIZIQO beta. It’s written to be used for:
- Manual QA (release checklist)
- E2E automation planning (Playwright)

## Priority legend
- **P0 (Blocker)**: Must pass before beta launch
- **P1 (High)**: Should pass before beta launch (or within first week)
- **P2 (Nice-to-have)**: Can ship after beta if needed

## Status legend
- **NOT_STARTED**: Not tested yet
- **MANUAL**: Manually tested at least once
- **E2E**: Covered by Playwright E2E test(s)
- **IN_PROGRESS**: Work ongoing (test being written or flaky)

---

## 1) Authentication & Access Control
- **P0**: Register → redirected to dashboard (**Status:** NOT_STARTED)
- **P0**: Login → dashboard loads (**Status:** E2E) (`e2e/auth/login.spec.ts`)
- **P0**: Invalid login → friendly error, no crash (**Status:** E2E) (`e2e/auth/login.spec.ts`)
- **P0**: Logout → protected routes blocked (**Status:** NOT_STARTED)
- **P1**: Forgot password → reset flow works end-to-end (**Status:** NOT_STARTED)
- **P1**: Session expiry → user is re-authenticated or re-directed (**Status:** NOT_STARTED)
- **P1**: RBAC enforcement (Owner/Admin/Member) on UI + API (**Status:** NOT_STARTED)

**Automation candidates:** `e2e/auth/login.spec.ts` (extend), add `e2e/auth/register.spec.ts`, `e2e/auth/forgot-password.spec.ts`

---

## 2) Workspace & Team
- **P0**: Create workspace → appears in switcher (**Status:** NOT_STARTED)
- **P0**: Switch workspace → data is isolated correctly (**Status:** NOT_STARTED)
- **P1**: Invite member → accept invite works (**Status:** NOT_STARTED)
- **P1**: Resend invite works (**Status:** NOT_STARTED)
- **P1**: Remove member revokes access (**Status:** NOT_STARTED)
- **P1**: Role change updates permissions (**Status:** NOT_STARTED)

---

## 3) Contacts & Audience
- **P0**: Create contact (validation) (**Status:** E2E) (`e2e/contacts/contact-management.spec.ts`)
- **P0**: Edit contact persists (**Status:** E2E) (`e2e/contacts/contact-management.spec.ts`)
- **P0**: Delete contact removed everywhere (**Status:** E2E) (`e2e/contacts/contact-management.spec.ts`)
- **P0**: Import CSV (valid) creates contacts (**Status:** E2E) (`e2e/contacts/contact-management.spec.ts`)
- **P0**: Import CSV (invalid) shows clear errors (**Status:** NOT_STARTED)
- **P1**: Tags CRUD + bulk tag apply (**Status:** NOT_STARTED)
- **P1**: Custom fields set/update (**Status:** NOT_STARTED)
- **P1**: Segments create → preview → save → usable for campaigns (**Status:** NOT_STARTED)
- **P0**: Unsubscribe works; future sends exclude unsubscribed contacts (**Status:** NOT_STARTED)

**Automation candidates:** `e2e/contacts/*`

---

## 4) Email Campaigns (Core)
- **P0**: Create campaign (wizard) → draft saved (**Status:** E2E) (`e2e/campaigns/campaign-creation.spec.ts`)
- **P0**: Email builder blocks add/remove/reorder (**Status:** NOT_STARTED)
- **P0**: Template library select + preview works (**Status:** NOT_STARTED)
- **P0**: Send test email (1–10 recipients) works (**Status:** NOT_STARTED)
- **P0**: Send now works (queue → status transitions) (**Status:** IN_PROGRESS) (needs stable test env + providers)
- **P1**: Schedule send works (**Status:** NOT_STARTED)
- **P1**: Duplicate campaign creates new draft (**Status:** NOT_STARTED)
- **P1**: Resend to non-openers / non-clickers (rate limits enforced) (**Status:** NOT_STARTED)
- **P1**: Analytics updates (sent/delivered/opened/clicked) (**Status:** NOT_STARTED)

**Automation candidates:** `e2e/campaigns/*`

---

## 5) Campaign Images (S3) — Critical
- **P0**: Upload image returns a usable URL (**Status:** NOT_STARTED)
- **P0**: Image URL loads publicly (no auth) (**Status:** NOT_STARTED)
- **P0**: Email images render in Gmail (**Status:** MANUAL) (confirmed)
- **P0**: Email images render in Outlook (**Status:** NOT_STARTED)
- **P1**: Email images render in Apple Mail (**Status:** NOT_STARTED)
- **P1**: URLs do not expire (after hours/days) (**Status:** NOT_STARTED)

---

## 6) WhatsApp (if included in beta)
- **P0**: Meta templates sync (**Status:** NOT_STARTED)
- **P0**: Send WhatsApp campaign works (**Status:** NOT_STARTED)
- **P0**: Delivery status updates via webhook (**Status:** NOT_STARTED)
- **P1**: Template create flow status updates (pending/approved/rejected) (**Status:** NOT_STARTED)
- **P1**: Failure handling (invalid number/template) is user-friendly (**Status:** NOT_STARTED)

---

## 7) SMS (only if enabled in beta)
- **P1**: Send SMS campaign works (**Status:** NOT_STARTED)
- **P1**: Delivery tracking works (**Status:** NOT_STARTED)
- **P2**: DLT mapping/validation (if implemented) (**Status:** NOT_STARTED)

---

## 8) Automation / Journeys
- **P0**: Create journey → save → activate (**Status:** E2E) (`e2e/automation/automation-flow.spec.ts`)
- **P0**: Trigger executes (tag added / form submitted / contact created) (**Status:** E2E) (`e2e/automation/automation-flow.spec.ts`)
- **P1**: Delay executes correctly (**Status:** NOT_STARTED)
- **P1**: Condition branches correctly (**Status:** NOT_STARTED)
- **P0**: Send email action sends (**Status:** IN_PROGRESS) (depends on email provider env)
- **P1**: Journey analytics updates (**Status:** NOT_STARTED)

**Automation candidates:** `e2e/automation/automation-flow.spec.ts`

---

## 9) Forms
- **P0**: Create form → publish (**Status:** NOT_STARTED)
- **P0**: Public form `/f/[slug]` loads (**Status:** NOT_STARTED)
- **P0**: Submit form works (validations) (**Status:** NOT_STARTED)
- **P0**: Contact auto-create/update from submission works (**Status:** NOT_STARTED)
- **P1**: Auto-tagging on submission works (**Status:** NOT_STARTED)
- **P1**: Export submissions works (**Status:** NOT_STARTED)

---

## 10) Analytics & Reporting
- **P0**: Dashboard loads without errors (**Status:** NOT_STARTED)
- **P1**: Date range filters work (**Status:** NOT_STARTED)
- **P1**: Export (CSV/JSON) works (**Status:** NOT_STARTED)
- **P2**: Scheduled reports run on schedule (if enabled) (**Status:** NOT_STARTED)

---

## 11) Billing & Limits
- **P0**: Trial countdown visible (**Status:** NOT_STARTED)
- **P0**: Usage limits enforced (send blocked when exceeded) (**Status:** NOT_STARTED)
- **P0**: Stripe upgrade flow works end-to-end (**Status:** NOT_STARTED)
- **P1**: Invoices download works (if enabled) (**Status:** NOT_STARTED)
- **P1**: Wallet/credits top-up works (if enabled) (**Status:** NOT_STARTED)

---

## 12) Reliability & Security
- **P0**: Rate limits on send/resend endpoints (**Status:** NOT_STARTED)
- **P0**: Error pages are user friendly (**Status:** NOT_STARTED)
- **P1**: Audit logs (Enterprise) if enabled (**Status:** NOT_STARTED)
- **P0**: Multi-tenant isolation: cannot access other workspace data by ID (**Status:** NOT_STARTED)

---

## Suggested execution order for QA
1. P0 Auth → P0 Contacts → P0 Email send/test → P0 S3 images → P0 Billing (Stripe)
2. WhatsApp (if included)
3. Journeys + Forms
4. Analytics + exports


