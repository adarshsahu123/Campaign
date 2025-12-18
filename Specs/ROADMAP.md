# VIZIQO – Product Roadmap

_Last updated: December 17, 2025_

This document outlines the future development phases for VIZIQO after MVP launch.

---

## 🎯 Roadmap Philosophy

**Before building any feature, ask:**
1. ✅ Do 10+ customers request it?
2. ✅ Is it blocking sales or causing churn?
3. ✅ Will it increase MRR or reduce churn?
4. ✅ Are we losing deals without it?
5. ✅ Can we build it in <2 weeks?

**If NO to all → Wait for market demand**

---

## 📅 Development Phases

### Phase 1: MVP Foundation ✅ **COMPLETE**
- ✅ Email campaigns with visual builder
- ✅ Contact management & segmentation
- ✅ Automation journeys
- ✅ Forms & lead capture
- ✅ Analytics dashboard
- ✅ Billing system
- ✅ Error handling

**Timeline:** Weeks 1-3 | **Status:** ✅ Done

---

### Phase 2: Multi-Channel Expansion
**Goal:** Become a true multi-channel platform

**Timeline:** Months 2-3 (8 weeks)

#### SMS Campaigns (2 weeks)
- [ ] DLT template registration & validation
- [ ] SMS composer with character counter
- [ ] Variable placeholders
- [ ] DLT template mapping
- [ ] SMS provider integration (MSG91/Twilio)
- [ ] Night hours restriction (TRAI compliance)
- [ ] SMS delivery tracking
- [ ] SMS analytics

#### WhatsApp Business (2 weeks)
- [x] Meta Business API integration ✅ (Implemented)
- [x] WhatsApp Business Account setup ✅ (Docs + config; see `docs/setup/META_WHATSAPP_SETUP.md`)
- [x] Template management (create, approve, list) ✅ (Implemented; UI: Templates → WhatsApp tab)
- [x] Template variable mapping ✅
- [x] Media attachment handling ✅
- [x] WhatsApp campaign composer ✅ (Campaign wizard supports WhatsApp)
- [x] Delivery tracking ✅ (Meta webhooks)
- [ ] WhatsApp analytics (channel-specific dashboards) ⏳ (Needs verification / polish)

#### Unified Inbox (2 weeks)
- [x] Centralized inbox (Email, SMS, WhatsApp) ✅ (Implemented; route `/inbox`)
- [x] Conversation threads ✅
- [x] Reply functionality ✅
- [x] Quick replies & canned responses ✅ (Basic quick actions; can expand canned responses)
- [x] Assignment to team members ✅
- [x] Status tracking (Open, Pending, Closed) ✅ (Backend supports status)
- [ ] Internal notes ⏳ (Not confirmed in current UI)
- [x] Search & filters ✅

#### Push Notifications (1 week)
- [ ] Web push notification setup
- [ ] Push campaign composer
- [ ] Browser permission handling
- [ ] Delivery tracking

#### Channel Analytics (1 week)
- [ ] Cross-channel performance comparison
- [ ] Channel preference analysis
- [ ] Best channel recommendations per contact

**Phase 2 Total:** 8 weeks

---

### Phase 3: Advanced Automation & Engagement
**Goal:** Increase user retention with powerful automation

**Timeline:** Months 4-5 (8 weeks)

#### Advanced Automation (2 weeks)
- [ ] Webhook triggers
- [ ] Wait for trigger nodes
- [ ] Split testing in journeys (A/B splits)
- [ ] Goal tracking (conversion events)
- [ ] Journey analytics (funnel visualization)
- [ ] Exit conditions
- [ ] Re-entry rules

#### Smart Segmentation (1 week)
- [ ] Behavioral segments (opened last 30 days, etc.)
- [ ] Engagement scoring
- [ ] Predicted segments (likely to churn, high value)
- [ ] Segment overlap analysis
- [ ] Segment growth tracking

#### A/B Testing (2 weeks)
- [ ] Subject line A/B testing
- [ ] Content A/B testing
- [ ] Send time optimization testing
- [ ] Winner auto-selection
- [ ] Statistical significance calculator
- [ ] Test history & learnings

#### Link Tracking & Analytics (1 week)
- [ ] Link shortening service
- [ ] UTM parameter auto-tagging
- [ ] Click tracking per link
- [ ] Link performance dashboard
- [ ] Custom tracking domain
- [ ] QR code generation

#### Transactional Emails (2 weeks)
- [ ] Transactional email API endpoint
- [ ] Template management for transactional
- [ ] Trigger-based sending
- [ ] Template variables
- [ ] Delivery tracking
- [ ] Transactional analytics

**Phase 3 Total:** 8 weeks

---

### Phase 4: Integrations & Ecosystem
**Goal:** Connect with tools customers already use

**Timeline:** Months 6-7 (8 weeks)

#### Top 5 Integrations (5 weeks)
- [ ] **Shopify** (e-commerce)
  - Sync customers & orders
  - Abandoned cart recovery
  - Product recommendations
  - Order confirmation emails
- [ ] **WooCommerce** (e-commerce)
- [ ] **Google Analytics** (tracking)
- [ ] **Facebook Pixel** (ads)
- [ ] **Zapier** (workflow automation)

#### Webhook Management (1 week)
- [ ] Webhook registration UI
- [ ] Webhook event types
- [ ] Webhook logs & debugging
- [ ] Retry logic
- [ ] Webhook authentication

#### API Documentation (1 week)
- [ ] Interactive API docs (Swagger)
- [ ] Code examples (JavaScript, Python, PHP)
- [ ] Postman collection
- [ ] Rate limit documentation
- [ ] Webhook documentation

#### Integration Marketplace (1 week)
- [ ] Integration catalog
- [ ] One-click install
- [ ] Integration status dashboard
- [ ] Integration settings per workspace

**Phase 4 Total:** 8 weeks

---

### Phase 5: AI-Powered Features
**Goal:** Differentiate with AI capabilities - India's most comprehensive AI marketing platform

**Timeline:** Months 8-11 (16 weeks / 4 months)

**📋 For complete AI features list (35+ features), see `viziqo_ai_automation_intelligence.md`**

#### Phase 5.1: Foundation & Chatbot (Weeks 1-4)
**📋 Chatbot is now a standalone Python service - See `viziqochatbot/` folder**

- [ ] **VIZIQO Chatbot Service** (Python FastAPI)
  - [ ] Standalone Python service setup
  - [ ] Database schema (PostgreSQL + pgvector)
  - [ ] AI provider abstraction (OpenAI/Anthropic/Gemini)
  - [ ] Embedding service (RAG architecture)
  - [ ] Business Profile Setup (wizard + website crawler)
  - [ ] Auto-Reply Chatbot (WhatsApp/SMS/Email)
  - [ ] Hindi/Hinglish AI Support
  - [ ] Smart Handoff & Sentiment Analysis
  - [ ] API endpoints for integration
- [ ] **VIZIQO Integration**
  - [ ] API client in VIZIQO (NestJS)
  - [ ] UI integration in VIZIQO Dashboard
  - [ ] Can be used for VIZIQO's own support
  - [ ] Can be used by VIZIQO's customers

#### Phase 5.2: Content Generation (Weeks 5-6)
- [ ] Email Subject/Body Generator
- [ ] SMS/WhatsApp Generator
- [ ] One-Click Campaign Generator
- [ ] Tone Adjuster & Translator
- [ ] Festival Templates & Regional Languages

#### Phase 5.3: Quality & E-commerce (Weeks 7-9)
- [ ] Spam Checker & Compliance Tools
- [ ] Abandoned Cart AI
- [ ] Order Status Bot
- [ ] COD Confirmation & Payment Links

#### Phase 5.4: Intelligence & Automation (Weeks 10-13)
- [ ] Smart Send Time & Predictions
- [ ] Churn Prediction & Auto-Segmentation
- [ ] Journey Builder AI
- [ ] Auto-Optimize Campaigns
- [ ] Learning System

#### Phase 5.5: Advanced Features (Weeks 14-16)
- [ ] Voice/Image Understanding
- [ ] Social Media Auto-Reply
- [ ] Integrations (Shopify, Google My Business)

**Phase 5 Total:** 16 weeks (48 AI features)

**Key Differentiators:**
- ✅ India-first: Hindi/Hinglish, DLT compliance, Festival templates
- ✅ Business Context AI: Website crawler, auto-reply with business knowledge
- ✅ One-Click Campaigns: Describe → Full campaign ready
- ✅ Learning System: AI improves from your data

---

### Phase 6: Enterprise & Scale
**Goal:** Support larger teams and enterprise needs

**Timeline:** Months 10-12 (12 weeks)

#### Team Collaboration (2 weeks)
- [ ] Advanced roles & permissions
- [ ] Department-based access control
- [ ] Approval workflows
- [ ] Campaign review & approval
- [ ] Comment & feedback on campaigns
- [ ] Activity audit log
- [ ] Team activity dashboard

#### White-Label & Agency (3 weeks)
- [ ] Custom branding (logo, colors)
- [ ] Custom domain setup (`app.yourclient.com`)
- [ ] Agency dashboard (client management)
- [ ] Per-client billing
- [ ] White-label reports
- [ ] Client portal
- [ ] Reseller program setup

#### Advanced Security (2 weeks)
- [ ] SSO integration (SAML, OAuth)
- [ ] IP allowlist/blocklist
- [ ] Two-factor authentication (2FA)
- [ ] Session management
- [ ] Enhanced audit logs
- [ ] Data encryption at rest
- [ ] Compliance certifications (SOC 2, GDPR)

#### Performance & Scale (2 weeks)
- [ ] CloudFront CDN integration
- [ ] Image optimization service
- [ ] Database query optimization
- [ ] Redis cache expansion
- [ ] Rate limiting per workspace
- [ ] Message queue optimization
- [ ] Regional data centers

#### Mobile App (Basic) (3 weeks)
- [ ] React Native app
- [ ] View campaigns & stats
- [ ] View inbox conversations
- [ ] Send quick replies
- [ ] Push notifications
- [ ] Campaign milestones alerts

**Phase 6 Total:** 12 weeks

---

### Phase 7: Advanced Features (Future)
**Goal:** Continuous innovation based on market feedback

**Timeline:** Year 2+

#### Real-Time Collaboration
- [ ] Google Docs-style campaign editing
- [ ] Multi-cursor editing
- [ ] Live comments & annotations
- [ ] Real-time presence indicators
- [ ] Collaborative approval workflows

#### Advanced Analytics
- [ ] Revenue attribution (multi-touch)
- [ ] Customer lifetime value (LTV)
- [ ] Cohort analysis
- [ ] Funnel tracking with stages
- [ ] Custom report builder
- [ ] Predictive analytics dashboard

#### Next-Gen Channels
- [ ] RCS (Rich Communication Services)
- [ ] Interactive video campaigns
- [ ] In-app messaging
- [ ] Voice message campaigns
- [ ] Live shopping integration

#### Platform & Ecosystem
- [ ] Template marketplace (user-generated)
- [ ] Automation marketplace
- [ ] Plugin system
- [ ] Developer marketplace
- [ ] Open-source components

#### Privacy & Compliance
- [ ] Zero-party data collection
- [ ] Privacy-first architecture
- [ ] Blockchain-based consent
- [ ] Customer data pods
- [ ] Privacy score dashboard

---

## 📊 Feature Prioritization Matrix

| Feature | User Demand | Revenue Impact | Competitive | Strategic | Timeline |
|---------|-------------|----------------|-------------|-----------|----------|
| SMS Campaigns | 🔴 High | 🟡 Medium | 🔴 High | 🟡 Medium | Month 2 |
| WhatsApp | 🔴 High | 🟡 Medium | 🔴 High | 🟡 Medium | Month 2-3 |
| Unified Inbox | 🔴 High | 🟡 Medium | 🔴 High | 🟡 Medium | Month 3 |
| A/B Testing | 🔴 High | 🟡 Medium | 🔴 High | 🟡 Medium | Month 4 |
| Shopify Integration | 🔴 High | 🔴 High | 🔴 High | 🟡 Medium | Month 6 |
| AI Content Gen | 🟡 Medium | 🟡 Medium | 🟡 Medium | 🔴 High | Month 8 |
| Real-time Collab | 🟡 Medium | 🟡 Medium | 🟢 Low | 🔴 High | Year 2 |
| Mobile App | 🟡 Medium | 🟡 Medium | 🟡 Medium | 🟡 Medium | Month 10 |
| White-Label | 🟡 Medium | 🔴 High | 🟡 Medium | 🔴 High | Month 11 |

**Legend:**
- 🔴 High Priority
- 🟡 Medium Priority
- 🟢 Low Priority / Nice-to-Have

---

## 🎯 Success Metrics by Phase

### Phase 2: Multi-Channel
- ✅ 50%+ users try SMS/WhatsApp
- ✅ 25%+ of campaigns use 2+ channels
- ✅ Unified inbox handling 100+ messages/day

### Phase 3: Advanced Automation
- ✅ 40%+ users create advanced automations
- ✅ A/B testing on 20%+ campaigns
- ✅ 30%+ improvement in engagement rates

### Phase 4: Integrations
- ✅ 5 major integrations live
- ✅ 30%+ users connect at least 1 integration
- ✅ Zapier integration driving 10%+ new signups

### Phase 5: AI Features
- ✅ 50%+ users try AI content generation
- ✅ AI-generated content matches manual quality
- ✅ 20%+ time savings reported by users

### Phase 6: Enterprise
- ✅ 5+ enterprise customers (50+ users)
- ✅ White-label deployed for 3+ agencies
- ✅ Mobile app with 1000+ downloads

---

## 🔄 Continuous Improvements (Ongoing)

Throughout all phases, continuously work on:
- 🐛 **Bug fixes** based on user reports
- ⚡ **Performance optimization**
- 📚 **Documentation & help content**
- 🎨 **UI/UX improvements**
- 🔐 **Security enhancements**
- 🌐 **Localization** (Hindi, regional languages)
- ♿ **Accessibility** (WCAG compliance)
- 📱 **Mobile responsiveness**

---

_This roadmap is flexible and will adapt based on market feedback and user needs._

_For current status, see `PROJECT_STATUS.md`_

