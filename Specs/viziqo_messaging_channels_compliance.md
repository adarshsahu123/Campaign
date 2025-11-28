# VIZIQO – Messaging Channels & Compliance Specification

_Last updated: 28 Nov 2025_

## 1) Overview
Defines standards, flows, and guardrails for **Email**, **SMS (DLT)**, and **WhatsApp (BSP)** so messages are deliverable, compliant, and cost-efficient.

---

## 2) Email Deliverability
### 2.1 Authentication & DNS
- **SPF**: include SES/relay.
- **DKIM**: CNAMEs per domain (2048-bit).
- **DMARC**: `p=none` → `quarantine` → `reject` ramp.
- BIMI (optional): SVG + VMC.

### 2.2 Domain & IP Strategy
- Use SES shared pools initially; warmup per tenant.
- Reputation tiers: sandbox → warm → trusted (daily caps rise).
- Block disposable domains; suppress high-risk addresses.

### 2.3 List Hygiene & Consent
- Import validator: syntax, MX check (fast), optional SMTP ping (Pro).
- Automatic suppression: hard bounce, complaint, repeated soft bounces.
- GDPR-lite/DPDP lawful basis capture (checkbox + timestamp).

### 2.4 Content & Rendering
- Drag-drop templates generate table-based HTML; inline CSS.
- ALT text mandatory; mobile-first layouts; no base64 images.
- Link tracking with UTM; custom domains supported.
- Spam linter: caps overuse, spam words, too many links.

### 2.5 Metrics & Webhooks
- SES SNS webhooks → normalized events: delivered/open/click/bounce/complaint.
- Per-campaign & per-domain dashboards.

---

## 3) SMS – India DLT Compliance
### 3.1 DLT Entities & Terms
- **Entity/PEID**: registered business on operator portal.
- **Header/Sender ID**: 6-char alpha for promotional, others as per route.
- **Template**: pre-approved content with variables.

### 3.2 Onboarding Flow (Tenant)
1) Capture PEID, headers, and approved templates (IDs + text + vars).
2) Verify ownership (test ping / sample DLT submission screenshot).
3) Map our SMS templates → DLT Template IDs.

### 3.3 Sending Rules
- Every promotional/transactional message must reference **DLT Template ID**.
- Variables must match placeholders and length/charset rules.
- Auto-append opt-out footer for promotional where required.
- Night-time restriction toggle (22:00–08:00 local) for promo routes.

### 3.4 STOP/Opt-out Handling
- Keywords: `STOP`, `UNSUB`, `UNSUBSCRIBE`.
- On receipt: add to suppression list; log consent change with timestamp.
- Confirmation SMS (optional) acknowledging opt-out.

### 3.5 Delivery & Records
- Store: provider msg id, DLT template id, header, full text hash.
- DLR webhooks normalize to delivered/failed; reasons if available.
- Retain DLT records 18 months.

---

## 4) WhatsApp (BSP) – Compliance & Operations
### 4.1 BSP Options
- **Gupshup** or **360dialog** (Meta Cloud via partner path allowed).
- Single abstraction `IWAProvider` with template sync.

### 4.2 Template Lifecycle
- Categories: **Marketing**, **Utility**, **Authentication**.
- Statuses: draft → submitted → approved/rejected.
- Sync job polls BSP; cache template metadata.

### 4.3 Message Composition & Limits
- Use approved template with variables; media (image/pdf) via signed URLs.
- Enforce character limits, placeholders, buttons/quick replies rules.
- Track quality rating; slow down if quality drops.

### 4.4 Opt-in & Consent
- Capture explicit WA opt-in via forms, QR, website checkboxes.
- Store consent: channel=wa, method, timestamp, source.
- Provide clear opt-out instructions ("reply STOP").

### 4.5 Pricing & Conversation Handling
- Store BSP country pricing by category; display pre-send estimates.
- Group messages into Meta conversation windows where applicable.

### 4.6 Inbound & Inbox (Two-way)
- Webhook receiver for messages; normalize to `Event` rows.
- Inbox UI: thread list, assignment, tags, quick replies.
- Bot handoff: rules or timeouts return to agent.

---

## 5) Message Routing Engine
- Policy-driven selection of provider per channel (weights, health).
- Circuit breaker on error spikes; failover to secondary.
- Throttle by provider QPS and tenant caps; retry with jitter.

---

## 6) Consent & Suppression – Global Rules
- Channel-specific consent flags; deny send if false/missing.
- Unified suppression service: email (bounces/complaints), sms (STOP), wa (STOP/revoked).
- Export/import suppression lists; audit trail for changes.

---

## 7) Templates & Variables Framework
- Strongly-typed variable schema per template.
- Preview with sample data; over-length/high-unicode checks.
- DLT conflict detector (template text vs stored hash); WA variable count validator.

---

## 8) Audits & Records
- Immutable audit entries for: campaign approval, template changes, DLT mappings.
- Evidence pack generator (CSV + JSON) for compliance reviews.

---

## 9) Regionalization
- Unicode support for Hindi and regional languages.
- Transliteration helper (Hinglish → Hindi optional).
- Local holiday/festival calendar for scheduling.

---

## 10) SLAs & Error Budgets (Per Channel)
- **Email**: 99.9% API uptime; enqueue-to-provider <60s (p95).
- **SMS**: DLT compliance error rate <0.5%; delivery confirmations within 5m (p95).
- **WA**: webhook processing <30s (p99); quality rating never below critical for 7 consecutive days.

---

## 11) Monitoring & Alerts
- Per-channel dashboards: send rate, failures, bounce/complaint, DLT rejects, WA quality.
- Alerts: spike in DLT rejections, STOP surge, WA quality downgrade, SES complaint rate >0.1%.

---

## 12) Runbooks
- SES high-complaint: pause tenant, force list hygiene.
- DLT rejections spike: freeze promo sends, verify templates, notify tenant.
- WA quality drop: slow down, rotate templates, review content.

---

**End of Messaging & Compliance Spec**

