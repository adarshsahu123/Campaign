# VIZIQO – Analytics, Reporting & Dashboards Specification

_Last updated: 28 Nov 2025_

This document defines the full analytics architecture, reporting system, metrics pipeline, visual dashboards, attribution logic, and export capabilities for the VIZIQO platform.

---

# 1) Analytics Philosophy
VIZIQO analytics must be:
- **Real-time** for delivery, opens, clicks, and WA/SMS DLRs.
- **Actionable**: insights to improve next campaigns.
- **Simple**: non-technical users understand instantly.
- **Scalable**: able to handle millions of events per day.

---

# 2) Analytics Events (Core Schema)
Every interaction generates an Event record.

## 2.1 Event Types
### Email
- delivered
- opened
- clicked
- bounced (hard/soft)
- complained

### SMS
- delivered
- failed
- dlt_rejected
- stop_keyword_received

### WhatsApp
- delivered
- read
- replied
- failed

### System
- automation.node_completed
- contact.created
- form.submitted
- webhook.received

## 2.2 Event Payload
```json
{
  "id": "evt_123",
  "workspaceId": "ws_1",
  "type": "email.opened",
  "contactId": "ct_12",
  "campaignId": "cmp_99",
  "messageId": "msg_101",
  "provider": "ses",
  "timestamp": 1698978123,
  "meta": { "ip": "1.1.1.1", "userAgent": "Chrome" }
}
```

---

# 3) Event Ingestion Pipeline
### 3.1 Sources
- SES SNS webhooks
- SMS provider DLR webhooks
- WhatsApp BSP webhooks
- Web SDK (page events)
- Server Event API
- Internal automation engine

### 3.2 Processing Steps
1. Validate signature (HMAC)
2. Normalize payload
3. Enrich with metadata (contact, campaign)
4. Insert into events table
5. Trigger aggregations

### 3.3 Scalability
- Batched inserts
- Partitioned event tables (daily/monthly)
- Optional ClickHouse for high volume

---

# 4) Metrics Engine (Aggregations)
### 4.1 Time-Based Metrics
- Hourly delivered/opened/clicked
- Daily SMS/WA delivery rates
- Bounce/complaint trends
- Read rates for WA

### 4.2 Campaign Metrics
- Delivery rate
- Open rate
- Click rate
- Reply rate (WA)
- Unsubscribe rate
- DLT rejection rate

### 4.3 Automation Metrics
- Node-level success/failure
- Drop-off visual flow
- Conversion through journey steps

### 4.4 Form Metrics
- Views
- Submissions
- Conversion rate
- Source attribution

---

# 5) Dashboards

## 5.1 Main Dashboard
- Total Email/SMS/WA sent
- Credits remaining
- Week-over-week performance
- Top 5 performing campaigns
- Deliverability score (0–100)

## 5.2 Campaign Dashboard
- Overview: sent, delivered, opens, clicks, replies
- Timeline charts (hourly)
- Top links clicked
- Device breakdown
- Geographic insights

## 5.3 Contact Profile Analytics
- Engagement history
- Events timeline
- Tags added
- Preferred channel (derived)
- Predictive score (intent/churn)

## 5.4 Automation Dashboard
- Flow map with node stats
- Conversion rate per step
- Branch performance
- Bottleneck nodes

## 5.5 Form Analytics
- Traffic sources
- Conversion rate
- Drop-off points

---

# 6) Attribution Logic
### 6.1 Channel Attribution
- First-touch: first channel interaction
- Last-touch: channel before conversion
- Multi-touch (later): weighted distribution

### 6.2 Conversion Definition
Configurable per workspace:
- Form submitted
- Link clicked
- WhatsApp reply received
- Payment captured (via Razorpay)

---

# 7) Smart Insights & Recommendations
### 7.1 AI-Driven Insights
- Best time to send
- Best subject lines
- Top-performing templates
- Segment health score
- Drop-off points in automations

### 7.2 Warnings
- Bounce rate spike
- Complaint rate high
- WA quality deteriorating
- SMS DLT rejections rising

---

# 8) Reports & Exports
### 8.1 Formats
- CSV, XLSX
- PDF charts (auto-generated)
- JSON (developer mode)

### 8.2 Scheduled Reports
- Daily or weekly email reports
- Custom time ranges
- Team distribution list

### 8.3 Downloadable Campaign Reports
- Summary
- Audience breakdown
- Engagement breakdown

---

# 9) Data Retention
### 9.1 Policies
- Raw events: 18 months
- Aggregated metrics: 24 months
- Contact analytics snapshots: 12 months

---

# 10) Dashboard Performance
- Virtualized tables for large lists
- Cached queries for heavy reports
- Pre-computed time-series

---

# 11) Admin Analytics
### 11.1 Health Monitoring
- Provider success rates
- Queue delays
- Worker health

### 11.2 Abuse Monitoring
- High STOP rate
- High bounce accounts
- Pattern detection in mass behavior

---

# 12) Future Enhancements
- Funnel builder (drag-and-drop)
- WhatsApp conversation analytics
- Cross-channel attribution modeling
- Predictive forecasting (send volume, credits usage)

---

**End of Analytics & Reporting Specification**