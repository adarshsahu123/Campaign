# VIZIQO – Pricing, Billing & Revenue System

_Last updated: 28 Nov 2025_

This document defines **plans, credits, billing logic, invoices, payments, renewals, partner program, usage limits, fraud prevention, and revenue strategy** for the VIZIQO platform.

---

# 1) Pricing Philosophy
VIZIQO uses an **India-first, low-cost, high-volume** pricing model:
- Low monthly subscription.
- Pay-as-you-go credits (SMS + WhatsApp).
- Transparent usage charts.
- No hidden fees.
- Designed for SMEs, agencies, and high-volume enterprises.

---

# 2) Subscription Plans

## 2.1 Starter – ₹199/month
- Email campaigns
- Basic templates
- 3 active automations
- 1 domain
- 1 user seat
- Basic analytics
- 5,000 email credits/month

## 2.2 Pro – ₹499/month
- Everything in Starter +
- SMS + WhatsApp channels
- Unlimited automations
- Advanced segmentation
- 3 domains
- 3 seats
- Inbox access
- Form builder
- Smart Send (AI)

## 2.3 Agency – ₹1,999/month
- Everything in Pro +
- Multi-client workspaces
- White-label (custom domain + logo)
- 10 seats
- API access
- Partner invoices
- Template sharing

## 2.4 Enterprise (Custom Pricing)
- BYOP (bring your own provider) support
- SLA guarantees
- Higher concurrency
- Dedicated infra options

## 2.5 Free Trial
- **Duration**: 14 days
- **Features**: Full access to Pro plan features
- **Limits**:
  - 500 email credits
  - 50 SMS credits
  - 25 WhatsApp credits
  - 1,000 contacts max
  - 1 workspace
  - 1 user seat
- **No credit card required** to start
- **Auto-prompts**: Trial expiry reminders at Day 7, Day 12, Day 14
- **Post-trial**: Account freezes sends; data retained for 30 days
- **Conversion incentive**: 20% discount on first month if upgraded before trial ends

---

# 3) Credits System
Credits are used to send **SMS** and **WhatsApp**.

## 3.1 SMS Credits
- 1 credit = 1 SMS segment (160 chars)
- Regional language = may consume 2–3 segments
- Credits vary by provider cost

## 3.2 WhatsApp Credits
- 1 credit = 1 WA message template send
- Calculated using BSP pricing per category
- Meta conversation windows optimized automatically

## 3.3 Email Credits
- 5,000/month included in Starter/Pro
- Additional at marginal cost

---

# 4) Wallet & Top-Ups
Users can add credits via wallet.

## 4.1 Features
- Add money using Razorpay/Stripe
- Auto-topup (optional)
- Low balance alerts
- Usage breakdown per channel

## 4.2 Ledger Entries
Each transaction stored as:
```json
{
  "id": "txn_123",
  "workspaceId": "w1",
  "type": "credit_addition | debit_usage",
  "amount": 500,
  "gateway": "razorpay",
  "createdAt": "..."
}
```

---

# 5) Payment Gateways
## 5.1 Razorpay (India Primary)
- UPI, Cards, Netbanking
- GST-compliant invoices
- Webhooks: payment.captured, refund.processed

## 5.2 Stripe (Backup/International)
- Card billing
- International users

---

# 6) Recurring Billing Engine
### 6.1 Renewal Cycle
- Monthly renewal
- Auto-renew enabled by default

### 6.2 Grace Period
- 7-day grace after failed charge

### 6.3 Suspension Rules
- Starter/Pro: freeze sends
- Agency: freeze sends across all workspaces

### 6.4 Overdue Logic
- Three retries over 7 days
- Email + WA reminder to admins

---

# 7) Invoices & GST
### 7.1 Invoice Format
- GST-compliant PDF invoice
- Includes HSN code for SaaS services

### 7.2 GST Collection
- GST collected for Indian customers
- GSTIN validation integrated

### 7.3 Downloads
- Invoice history
- Export to CSV

---

# 8) Usage-Based Billing
### 8.1 SMS/WA Charges
- Deduct credits per send
- Different cost per provider/category

### 8.2 Email Overage
- Charge marginal rate after 5,000 included

### 8.3 Automation Runtime
- No limits on triggers except plan-based

---

# 9) Quotas & Limits
| Area | Free Trial | Starter | Pro | Agency |
|------|------------|----------|------|--------|
| Contacts | 1,000 | 50k | 200k | Unlimited |
| Domains | 1 | 1 | 3 | 10 |
| Seats | 1 | 1 | 3 | 10 |
| Automations | 2 | 3 | Unlimited | Unlimited |
| Workspaces | 1 | 1 | 1 | Unlimited |
| Email Credits | 500 | 5,000/mo | 5,000/mo | 10,000/mo |
| SMS Credits | 50 | Buy | Buy | Buy |
| WA Credits | 25 | Buy | Buy | Buy |
| Duration | 14 days | Monthly | Monthly | Monthly |

---

# 10) Fraud, Abuse & Risk Control
### 10.1 High Bounce Handling
- Pause sends
- Force list cleanup
- Reduce sending caps

### 10.2 Suspicious Payment Behavior
- Lock wallet
- KYC verification

### 10.3 Excessive STOP Keywords
- Auto-notify
- Freeze SMS channel

### 10.4 WhatsApp Quality Issues
- Auto-throttle sends
- Template rotation

---

# 11) Partner & Referral Program
### 11.1 Referral Program
- 10% recurring commission
- Unique referral code
- Wallet payout or invoice credit

### 11.2 Agency Reseller Program
- White-label
- Partner admin dashboard
- Tiered commissions

---

# 12) Enterprise Add-Ons
- SSO (SAML)
- Custom SLAs
- High-volume messaging pipes
- Dedicated subdomain + dedicated IP pools
- Custom integrations

---

# 13) Billing Settings UI
- Plan details
- Upgrade/downgrade
- Auto-renew toggle
- Usage graphs
- Wallet management
- Payment method setup
- Invoice downloads
- **Trial Dashboard** (for trial users):
  - Days remaining countdown
  - Credits usage progress bars
  - Feature checklist ("Try these before trial ends")
  - One-click upgrade button
  - Comparison table (Trial vs Paid plans)

---

# 14) Notifications
- Low SMS/WA credits
- Low email credits
- Renewal reminders
- Card expiry warnings
- **Trial Notifications**:
  - Welcome email with trial benefits
  - Day 7: Mid-trial check-in + feature highlights
  - Day 12: Trial ending soon + upgrade CTA
  - Day 14: Trial expired + upgrade offer
  - Day 21: Final reminder before data deletion

---

# 15) KPIs
- MRR
- LTV
- Churn
- ARPU
- Wallet load frequency
- SMS/WA utilization
- **Trial KPIs**:
  - Trial signups (daily/weekly/monthly)
  - Trial-to-paid conversion rate
  - Average time to first campaign (during trial)
  - Trial feature adoption rate
  - Trial drop-off points

---

# 16) Future Revenue Streams
- Marketplace templates
- Premium automation packs
- Add-on AI modules
- Dedicated inbox agents

---

**End of Pricing & Billing Specification**

