# VIZIQO Product Requirements Document (PRD)

## 1. Vision & Mission
VIZIQO aims to become India’s most affordable, easy-to-use, multi-channel marketing platform combining Email, SMS (DLT), and WhatsApp with a Constant Contact–style UI, automation, AI, and Indian business workflows.

**Mission:** Empower every Indian business—SME, startup, agency, offline shop, and enterprise—with powerful marketing tools at Indian-friendly pricing.

---

## 2. Target Users & Personas
### 2.1 Small Business Owner
Needs simple UI → "Upload → Send → See results".

### 2.2 Marketing Executive / Manager
Needs segmentation, automation, reports.

### 2.3 Agencies & Freelancers
Needs multi-client management, white-label, analytics.

### 2.4 Technical Integrators
Needs APIs, webhooks, DLT compliance tools.

---

## 3. High-Level Goals
- Allow businesses to send Email, SMS, WA campaigns.
- Provide clean, fast, modern UI inspired by Constant Contact.
- Offer automation (drips, journeys).
- Ensure Indian compliance (DLT, WA templates, consent).
- Enable segmentation and analytics.
- Deliver best pricing in the Indian market.
- Provide growth tools (forms, landing pages, inbox, lead scoring).

---

## 4. Core Product Features
### 4.1 Multi-Channel Campaigns
- Email campaigns (templates, builder, tracking).
- SMS campaigns with DLT template mapping.
- WhatsApp template & media campaigns.
- Multi-channel sends in sequence.

### 4.2 Contacts & Segments
- Contact import, dedupe, validation.
- Custom fields, tags, geography, source.
- Dynamic and static segments.

### 4.3 Automation
- Triggers: new contact, date, tag added.
- Actions: send email/SMS/WA, delay, branch.
- Pre-built journeys (welcome, reminders).

### 4.4 Templates
- Email: 150+ templates.
- SMS/WA: DLT-aligned.
- Industry packs (real estate, health, retail, coaching).

### 4.5 Forms & Landing Pages
- Drag-drop form builder.
- Landing pages for lead capture.
- Auto-tagging + automation triggers.

### 4.6 WhatsApp Inbox (Two-Way)
- Chat view.
- Assign chats to staff.
- Quick replies.
- Chatbot flow builder.

### 4.7 AI Tools
- Email/SMS/WA copy generator.
- Journey generator.
- Subject line optimizer.
- Hindi/Hinglish support.

### 4.8 Analytics
- Overview dashboards.
- Channel-wise reporting.
- Exportable reports.

### 4.9 Billing
- **14-day free trial** (no credit card required).
- Subscription billing.
- Credits wallet.
- Razorpay/Stripe payments.
- GST invoices.

---

## 5. Non-Functional Requirements
### 5.1 Performance
- 95% requests <200ms.
- Send 1M+ messages/day.

### 5.2 Scalability
- Horizontal scaling of workers.
- Multi-provider routing.

### 5.3 Security
- JWT auth.
- 2FA.
- IP allowlists.
- SSO for agencies.

### 5.4 Compliance
- DLT mappings.
- WA template approval.
- DPDP India compliance.

---

## 6. Success Metrics (KPIs)
- DAU (Daily Active Users).
- Number of campaigns sent.
- Delivery success rate.
- Inbox engagement.
- Form conversions.
- Customer retention.

---

## 7. Constraints
- DLT restrictions may affect SMS flow.
- WA template approval delay.
- Need compliance for high-volume senders.

---

## 8. Assumptions
- Businesses prefer low-cost credits.
- WA costs remain stable.
- SES pricing stays affordable.

---

## 9. Dependencies
- DLT operator portals.
- WhatsApp BSP.
- AWS SES.
- Razorpay/Stripe.

---

## 10. Acceptance Criteria
- Email/SMS/WA send success.
- Correct template mapping.
- Automation triggers fire correctly.
- Forms submit to contacts.
- Inbox receives WA messages.
- Billing works end-to-end.

---

**PRD Complete. Next document will be generated automatically in the next turn.**

