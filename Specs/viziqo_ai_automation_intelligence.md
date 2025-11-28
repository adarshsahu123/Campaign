# VIZIQO – AI, Automation & Intelligence Specification

_Last updated: 28 Nov 2025_

## 1) Overview
This document defines the **Automation Engine**, **AI Assistants**, and **ML Intelligence Systems** powering VIZIQO. These features give the platform advanced capabilities similar to high-end enterprise tools at a fraction of the cost.

---

## 2) Automation Engine (Core)
A visual, event-driven state machine that triggers multi-channel journeys.

### 2.1 Automation Model
- **Flow**: a graph (nodes + edges) editable in a drag-and-drop canvas.
- **Node Types:**
  - Trigger
  - Delay
  - Branch (IF/ELSE)
  - Send Email
  - Send SMS
  - Send WhatsApp
  - Add/Remove Tag
  - Update Field
  - Call Webhook (POST)
  - Assign to Agent (for Inbox)

### 2.2 Triggers
- `contact.created`
- `contact.tag_added`
- `date.match` (birthday, renewal, EMI date)
- `campaign.opened`
- `campaign.clicked`
- `inbound.wa_reply`
- Webhook-based (order_placed, payment_failed)

### 2.3 Execution Engine
- Durable timers stored in Redis/SQS.
- Idempotency at node-level.
- Retries with exponential backoff.
- Event-driven wake-ups; flows can pause/resume.
- Versioning: older runs kept on older flow versions.

### 2.4 Flow Safety Rules
- Max steps per contact per day.
- Channel throttling limits.
- Duplicate-trigger prevention.
- Compliance checks before send.

### 2.5 Pre-Built Automations
- Welcome journey.
- Lead nurture (Day 0/2/5).
- Abandoned cart.
- Appointment reminders.
- EMI/payment reminders.
- Birthday/anniversary.
- Win-back inactive users.

---

## 3) AI Tools (Generators)
AI enhances content creation, optimization, and journey building.

### 3.1 AI Copy Generation
- Email subject lines.
- Email body (blocks assembled automatically).
- SMS and WhatsApp promotional messages.
- Festival-based messages.

Options:
- Tone: Formal, Friendly, Salesy, Luxury, Hinglish, Hindi.
- Length: Short, Medium, Long.

### 3.2 AI Journey Builder
Given minimal inputs (industry, goal, product), AI generates:
- A complete multi-step automation.
- Channel mix suggestions (WA/SMS/email).
- Recommended delays.
- Ready-to-use content for each step.

### 3.3 AI Template Suggestions
- For email builder: suggest hero layout, CTA placement.
- For WA: suggest approved template alternatives.
- For SMS: reduce text length, fix DLT variable format.

### 3.4 AI Subject Line Optimizer
- Predicts open rate probability.
- Suggests A/B variations.

### 3.5 Inbox AI
- Suggest replies.
- Auto-categorize conversations (lead, support, follow-up).
- Smart routing to agents.

### 3.6 Safety & Constraints
- AI outputs run through compliance filters: no prohibited content, no DLT violations, no WA unapproved templates, no spam keywords.

---

## 4) ML Predictive Intelligence
Long-term intelligence using customer interaction data.

### 4.1 Prediction Models
- **Churn Prediction**: probability of customer becoming inactive.
- **Intent Prediction**: high-intent lead identification.
- **Send-Time Optimization (STO)**: best hour/day per contact.
- **Channel Recommendation**: email vs WA vs SMS preference.

### 4.2 Data Features Used
- Opens/clicks history.
- WA reads/replies.
- SMS delivery success.
- Contact metadata (city, source, device type).
- Segment membership.
- Form activity.

### 4.3 Model Outputs
- Score (0–1) stored per contact.
- Dynamic segments based on model ranges (e.g., "High Intent > 0.8").
- Flow triggers (e.g., if intent high → send WA instead of email).

### 4.4 Model Refresh
- Daily or weekly batch jobs.
- Feature store caching for fast inference.

### 4.5 Privacy & Compliance
- Models do not access message content beyond metadata.
- Pseudonymization of PII before model training.

---

## 5) Smart Send Engine
Optimizes delivery time and channel.

### 5.1 Inputs
- Historical engagement.
- Region/timezone.
- Segment type.
- WA vs email vs SMS performance.

### 5.2 Outputs
- Best hour window.
- Best day.
- Alternate channel if primary underperforms.

### 5.3 Integration
- Campaign scheduler optionally uses smart send.
- Automation delays dynamically updated.

---

## 6) Journey Analytics & Attribution
- Node-level drop-off and conversion.
- Per-branch performance metrics.
- Attribution of success to channel.
- Export as image or CSV.

---

## 7) Recommendations Engine
Suggests:
- Best segment for a campaign.
- Best-performing subject lines.
- Best-performing WhatsApp templates.
- Industry-specific playbooks.

---

## 8) Experimentation Framework
### 8.1 A/B Testing
- Email subjects, content blocks.
- WhatsApp templates.
- SMS copy (DLT-compliant variations).

### 8.2 Multivariate (Future)
- Hero image + CTA + line combinations.

---

## 9) Performance & Scaling
- All ML workloads containerized and run on GPU-enabled nodes if required.
- Async inference for bulk scoring.
- Caching outputs to reduce compute.

---

## 10) Future AI Additions
- Generative email builder (full page).
- AI-powered segmentation.
- Predictive unsubscribe avoidance.
- Auto-healing inbox bots.

---

**End of AI, Automation & Intelligence Spec**

