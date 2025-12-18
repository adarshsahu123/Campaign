# VIZIQO – AI, Automation & Intelligence Specification

_Last updated: December 17, 2025_

## 1) Overview
This document defines the **Automation Engine**, **AI Assistants**, and **ML Intelligence Systems** powering VIZIQO. These features give the platform advanced capabilities similar to high-end enterprise tools at a fraction of the cost.

**Total AI Features: 65** | **Implementation Timeline: 16 weeks (4 months)**

### 📋 Document Structure

**Sections 2-9: Architecture & Design** (What exists / How it works)
- Core automation engine (already implemented)
- AI tools architecture
- ML predictive intelligence design
- Smart send engine concepts
- Analytics & recommendations framework

**Section 10+: Implementation Roadmap** (What to build / When)
- 35+ detailed AI features
- Phased implementation plan (9 phases, 16 weeks)
- Feature checklist with priorities
- Technical architecture details

**Both sections are essential:**
- **Sections 2-9** = Foundation & existing capabilities
- **Section 10+** = Future roadmap & detailed implementation plan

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

## 10) Complete AI Features Roadmap

### Phase 1: Foundation (Week 1-2) 🔴 Priority 1

**Infrastructure:**
- [ ] AI Module Base (NestJS service + providers)
- [ ] Provider System (OpenAI/Anthropic/Gemini with fallback)
- [ ] Business Profile DB Schema
- [ ] Business Profile API (CRUD)
- [ ] Business Profile Onboarding UI (wizard)
- [ ] Website Crawler (auto-extract business info)
- [ ] Document Upload Parser (PDF/Excel extraction)

**Timeline:** 2 weeks | **Effort:** ~13 days

---

### Phase 2: Core Chatbot & Auto-Reply (Week 3-4) 🔴 Priority 1

**📋 Note: Chatbot is now a standalone Python service - See `viziqochatbot/` folder**

**Chatbot Features (Python FastAPI Service):**
- [ ] Auto-Reply WhatsApp (AI responds using business context)
- [ ] Auto-Reply SMS (AI responds using business context)
- [ ] Auto-Reply Email (AI responds using business context)
- [ ] Hindi/Hinglish AI Replies (language detection + translation)
- [ ] Smart Handoff Logic (when to transfer to human)
- [ ] Sentiment Analysis (detect angry/happy customers)
- [ ] Business Hours Mode (auto-reply only outside hours)
- [ ] Learn from Conversations (AI improves from human replies)
- [ ] Priority Inbox (urgent messages first)
- [ ] Auto-Categorize Conversations (lead, support, follow-up)
- [ ] Smart Routing to Agents (route by category/expertise)
- [ ] **API Integration** - VIZIQO calls chatbot via API
- [ ] **Multi-tenant** - Supports multiple businesses/use cases

**Timeline:** 2 weeks | **Effort:** ~22 days

**Use Cases:**
- VIZIQO uses it for their own customer support
- VIZIQO's customers use it for their customer support
- Standalone SaaS product

---

### Phase 3: Content Generation (Week 5-6) 🔴 Priority 1

**Content AI:**
- [ ] Email Subject Generator (5 variations with predictions)
- [ ] Email Body Generator (full email from prompt)
- [ ] SMS Generator (DLT-compliant SMS copy)
- [ ] WhatsApp Template Generator (Meta-compliant templates)
- [ ] One-Click Campaign (describe → full campaign ready)
- [ ] Tone Adjuster (Formal ↔ Friendly ↔ Salesy ↔ Casual)
- [ ] Hindi/Hinglish Translator (English → Hindi/Hinglish)
- [ ] A/B Variations (generate test variants)
- [ ] Festival Templates (Diwali, Holi, Eid content)
- [ ] Regional Languages (Tamil, Marathi, Telugu, etc.)
- [ ] Email Builder AI (suggest hero layout, CTA placement)
- [ ] Preview Text Generator (optimize email preview)
- [ ] Alt-Text Generator (AI-generated alt text for images)
- [ ] Subject Line Emoji Suggestions (when to use emojis)
- [ ] Content Length Optimizer (optimize for mobile)
- [ ] Smart Merge Tags (suggest relevant merge tags)

**Timeline:** 2 weeks | **Effort:** ~28 days

---

### Phase 4: Quality & Compliance (Week 7) 🔴 Priority 1

**Quality Tools:**
- [ ] Spam Score Checker (check before sending)
- [ ] Subject Line Optimizer (predict open rates)
- [ ] WhatsApp Compliance Check (will Meta approve?)
- [ ] DLT SMS Helper (map to registered templates)
- [ ] Email Deliverability Tips (improve inbox placement)
- [ ] Email Accessibility Checker (WCAG compliance)
- [ ] Link Safety Checker (check if links are safe)
- [ ] Email Domain Reputation Checker (sender reputation)
- [ ] Content Moderation (filter inappropriate content)
- [ ] SMS Length Optimizer (reduce text, fix DLT format)

**Timeline:** 1 week | **Effort:** ~15 days

---

### Phase 5: E-commerce Features (Week 8-9) 🔴 Priority 1

**E-commerce AI:**
- [ ] Abandoned Cart AI (smart recovery messages)
- [ ] Order Status Bot (auto-reply order queries)
- [ ] COD Confirmation Bot (reduce fake COD orders)
- [ ] Payment Links in Chat (Razorpay integration)
- [ ] Delivery Updates Bot (webhook-based updates)
- [ ] Product Recommendations (AI suggests products)
- [ ] Catalog Integration (connect product catalog)

**Timeline:** 2 weeks | **Effort:** ~17 days

---

### Phase 6: Intelligence & Predictions (Week 10-11) 🟡 Priority 2

**Predictive AI:**
- [ ] Smart Send Time (best time per contact)
- [ ] Churn Prediction (likely to leave)
- [ ] Campaign Performance Predictor (predict open/click rates)
- [ ] Auto-Segmentation (AI groups by behavior)
- [ ] Engagement Scoring (Hot/Warm/Cold leads)
- [ ] Proactive Alerts ("Re-engage these 500 contacts")
- [ ] Revenue Attribution (campaign → revenue)
- [ ] Customer Lifetime Value (predict customer worth)
- [ ] Intent Prediction (high-intent lead identification)
- [ ] Channel Recommendation (email vs WA vs SMS preference)
- [ ] Unsubscribe Prediction (likely to unsubscribe)
- [ ] Duplicate Contact Detection (AI-powered deduplication)

**Timeline:** 2 weeks | **Effort:** ~28 days

---

### Phase 7: Advanced Automation (Week 12-13) 🟡 Priority 2

**Advanced Features:**
- [ ] Journey Builder AI ("Create welcome series" → auto-builds)
- [ ] Auto-Optimize Campaigns (switch to winning variant live)
- [ ] Conversational Campaign Builder (chat to create campaigns)
- [ ] Learning System (AI learns what works for YOU)
- [ ] Win-Back Sequences (automated re-engagement)
- [ ] A/B Test Winner Auto-Selection (statistical significance)
- [ ] Template Suggestions (suggest existing templates)
- [ ] Best Segment Recommender (suggest segment for campaign)

**Timeline:** 2 weeks | **Effort:** ~22 days

---

### Phase 8: Additional Features (Week 14-15) 🟢 Priority 3

**Extended Features:**
- [ ] Voice Message AI (transcribe & respond to voice notes)
- [ ] Image Understanding (customer sends product photo → AI understands)
- [ ] Review Request AI (smart timing for review asks)
- [ ] Dynamic Content Blocks (different content per segment)
- [ ] Instagram/FB Messenger (auto-reply on social)
- [ ] Google Business Messages (reply on Google)

**Timeline:** 2 weeks | **Effort:** ~15 days

---

### Phase 9: Integrations (Week 16) 🟡 Priority 2

**AI-Enhanced Integrations:**
- [ ] Shopify Connect (products, orders for context)
- [ ] Google My Business (hours, location, reviews)
- [ ] Product Catalog Sync (for recommendations)

**Timeline:** 1 week | **Effort:** ~7 days

---

## 11) Feature Summary by Category

### 🤖 Chatbot & Auto-Reply (12 features)
Business Profile Setup, Website Crawler, Document Upload, Auto-Reply (WhatsApp/SMS/Email), Hindi/Hinglish Replies, Smart Handoff, Sentiment Analysis, Business Hours Mode, Learn from Conversations, Priority Inbox, Auto-Categorize Conversations, Smart Routing to Agents

### ✍️ Content Generation (16 features)
Email Subject/Body Generator, SMS/WhatsApp Generator, One-Click Campaign, Tone Adjuster, Hindi/Hinglish Translator, A/B Variations, Festival Templates, Regional Languages, Email Builder AI, Preview Text Generator, Alt-Text Generator, Subject Line Emoji Suggestions, Content Length Optimizer, Smart Merge Tags

### 🛡️ Quality & Compliance (10 features)
Spam Score Checker, Subject Line Optimizer, WhatsApp Compliance Check, DLT SMS Helper, Email Deliverability Tips, Email Accessibility Checker, Link Safety Checker, Email Domain Reputation Checker, Content Moderation, SMS Length Optimizer

### 🛒 E-commerce (7 features)
Abandoned Cart AI, Order Status Bot, COD Confirmation, Payment Links, Delivery Updates, Product Recommendations, Catalog Integration

### 📊 Intelligence & Predictions (12 features)
Smart Send Time, Churn Prediction, Campaign Predictor, Auto-Segmentation, Engagement Scoring, Proactive Alerts, Revenue Attribution, Customer Lifetime Value, Intent Prediction, Channel Recommendation, Unsubscribe Prediction, Duplicate Contact Detection

### 🚀 Advanced Automation (8 features)
Journey Builder AI, Auto-Optimize Campaigns, Conversational Builder, Learning System, Win-Back Sequences, A/B Test Winner Auto-Selection, Template Suggestions, Best Segment Recommender

### 🔌 Integrations (3 features)
Shopify Connect, Google My Business, Product Catalog Sync

**Total: 65 AI Features** (Updated: Added 17 missing features from architecture sections)

---

## 12) User Settings & Configuration

All AI features will be **opt-in** with granular controls:

```
AI Features Dashboard
├── 🤖 Chatbot
│   ├── [x] Enable Auto-Reply
│   ├── [x] WhatsApp
│   ├── [x] SMS
│   ├── [ ] Email
│   └── [x] Hindi/Hinglish Support
│
├── ✍️ Content Generation
│   ├── [x] Email Generator
│   ├── [x] SMS Generator
│   ├── [x] WhatsApp Generator
│   └── [x] One-Click Campaigns
│
├── 🛒 E-commerce
│   ├── [x] Abandoned Cart Recovery
│   ├── [x] Order Status Bot
│   ├── [ ] COD Confirmation
│   └── [ ] Payment Links
│
└── ⚙️ Advanced
    ├── [ ] Churn Prediction
    ├── [ ] Auto-Segmentation
    └── [ ] Learning System
```

---

## 13) Competitive Advantage

**Unique Features (No Competitor Has):**
- ✅ AI Chatbot with Hindi/Hinglish
- ✅ One-Click Full Campaign Generator
- ✅ WhatsApp Compliance Checker
- ✅ DLT SMS Helper
- ✅ Festival-Ready AI Templates
- ✅ Business Context Auto-Reply
- ✅ Website Crawler Onboarding
- ✅ Journey Builder AI
- ✅ Auto-Optimize Live Campaigns
- ✅ Conversational Campaign Builder
- ✅ Learning System
- ✅ Campaign Performance Predictor

**India-First Focus:**
- Hindi/Hinglish support across all features
- DLT compliance built-in
- Festival templates (Diwali, Holi, Eid)
- Regional language support
- COD confirmation for Indian e-commerce

---

## 14) Technical Architecture

**AI Service Architecture:**
- **Chatbot Service:** Standalone Python FastAPI service (see `viziqochatbot/` folder)
  - **Framework:** FastAPI (Python)
  - **Database:** PostgreSQL + pgvector (separate schema/DB)
  - **Providers:** OpenAI, Anthropic, Gemini (config-based switching)
  - **RAG:** Embeddings + vector search for context-aware responses
  - **API-First:** REST API for any UI integration
- **Content Generation:** NestJS AI Module (for email/SMS content)
  - **Providers:** OpenAI, Anthropic, Gemini (config-based switching)
  - **Fallback:** Multi-provider fallback for reliability
  - **Caching:** Redis for prompt templates and responses
  - **Rate Limiting:** Per-tenant usage limits (aiGenerations)
  - **Monitoring:** Token usage, latency, error tracking

**Database Schema:**
- **Chatbot DB:** `BusinessProfile`, `Conversation`, `Message`, `Embedding`, `AIGeneration` (see `schema-chatbot.prisma`)
- **VIZIQO DB:** `AIGeneration` - Track content generation usage

**API Endpoints:**

**Chatbot Service (Python):**
```
POST /api/v1/chatbot/reply
POST /api/v1/business/profile
POST /webhooks/whatsapp
POST /webhooks/sms
POST /webhooks/email
```

**Content Generation (NestJS):**
```
POST /ai/generate/email-subject
POST /ai/generate/email-body
POST /ai/generate/sms
POST /ai/generate/whatsapp
POST /ai/generate/reply-suggestion
POST /ai/rewrite
POST /ai/translate
POST /ai/spam-check
POST /ai/variations
```

---

## 15) Future AI Additions (Post-Phase 9)
- Generative email builder (full page)
- AI-powered segmentation
- Predictive unsubscribe avoidance
- Auto-healing inbox bots
- Competitor messaging analysis
- Real-time campaign optimization
- Multi-touch attribution
- Cohort analysis AI

---

**End of AI, Automation & Intelligence Spec**

