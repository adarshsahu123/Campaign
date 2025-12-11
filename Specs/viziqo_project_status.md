# VIZIQO – Project Status & Progress Tracker

_Last updated: 4 Dec 2025_

This document tracks the development progress of the VIZIQO platform across all modules and features.

---

## 📊 Overall Progress

| Phase | Module | Progress | Status |
|-------|--------|----------|--------|
| Foundation | Project Setup | 100% | ✅ Complete |
| Foundation | Configuration System | 100% | ✅ Complete |
| Foundation | Database Schema | 100% | ✅ Complete |
| Phase 1 | Authentication | 80% | 🟡 In Progress |
| Phase 2 | Contacts | 100% | ✅ Complete |
| Phase 2.5 | Unsubscribe System | 100% | ✅ Complete 🆕 |
| Phase 3 | Campaigns | 95% | ✅ Near Complete |
| Phase 4 | Messaging Providers | 90% | ✅ Near Complete |
| Phase 5 | Automation | 0% | ⏳ Pending |
| Phase 6 | WhatsApp Inbox | 0% | ⏳ Pending |
| Phase 7 | Forms | 0% | ⏳ Pending |
| Phase 8 | Billing | 0% | ⏳ Pending |
| Phase 9 | Analytics | 0% | ⏳ Pending |
| Phase 10 | Settings | 0% | ⏳ Pending |

**Overall Completion: ~73%** (up from 70% - Unsubscribe System complete!)

---

## 🏗️ Foundation (Complete)

### Project Structure ✅
- [x] Monorepo setup with Turborepo
- [x] pnpm workspace configuration
- [x] TypeScript configuration
- [x] ESLint & Prettier setup
- [x] Git configuration

### Configuration Package ✅
- [x] `@viziqo/config` package created
- [x] App configuration (`app.config.ts`)
- [x] Feature flags (`features.config.ts`)
- [x] Channel configuration (`channels.config.ts`)
- [x] Pricing plans (`plans.config.ts`)
- [x] Provider configuration (`providers.config.ts`)
- [x] UI/Theme configuration (`ui.config.ts`)
- [x] Type definitions (`types.ts`)

### Database Package ✅
- [x] `@viziqo/database` package created
- [x] MongoDB-focused (removed PostgreSQL/MySQL schemas)
- [x] Prisma schema with all models:
  - [x] Tenant & Workspace
  - [x] User & RefreshToken
  - [x] Contact & Segment
  - [x] Campaign & Message
  - [x] Template
  - [x] DLTProfile & DLTTemplate
  - [x] WATemplate
  - [x] Automation & AutomationRun
  - [x] Form & FormSubmission
  - [x] Domain
  - [x] Conversation & InboxMessage
  - [x] Event
  - [x] WalletTransaction & Invoice
  - [x] ApiKey & Webhook
  - [x] AuditLog
- [x] All enums defined
- [x] Database service wrapper

### Frontend App (Next.js) ✅
- [x] Next.js 15 with App Router
- [x] Tailwind CSS configuration
- [x] Custom design system (globals.css)
- [x] Theme provider (dark/light)
- [x] React Query provider
- [x] Utility functions
- [x] API client with JWT support
- [x] Zustand store setup

### Frontend UI Components ✅
- [x] Button component
- [x] Input component (with error display)
- [x] Card component
- [x] Avatar component
- [x] Badge component
- [x] Toast/Toaster component
- [x] Sidebar navigation (with logout)
- [x] Header component
- [x] Protected route component
- [x] Auth layout component

### Frontend Pages ✅
- [x] Dashboard layout
- [x] Dashboard page with:
  - [x] Stats cards
  - [x] Channel performance
  - [x] Quick actions
  - [x] Recent campaigns table
- [x] Login page
- [x] Register page
- [x] Auth layout (split-screen design)

### Backend App (NestJS) ✅
- [x] NestJS 10 setup
- [x] Swagger/OpenAPI documentation
- [x] Global validation pipe
- [x] Rate limiting (Throttler)
- [x] CORS configuration
- [x] API versioning
- [x] Health check endpoint

### Backend Common ✅
- [x] Database module & service
- [x] JWT Auth guard
- [x] @CurrentUser decorator
- [x] @Public decorator

### Backend Auth Module ✅
- [x] Auth controller
- [x] Auth service
- [x] JWT Strategy
- [x] Register endpoint
- [x] Login endpoint
- [x] Refresh token endpoint
- [x] Logout endpoint
- [x] DTOs with validation

### Backend Module Stubs ✅
- [x] Users module (basic) ✅
- [x] Tenants module (basic) ✅
- [x] Contacts module (basic) ✅
- [x] Campaigns module (basic) ✅
- [x] Templates module (stub)
- [x] Automation module (stub)
- [x] Analytics module (stub)
- [x] Billing module (stub)
- [x] TypeScript type annotations added ✅

---

## 🔴 Phase 1: Authentication (In Progress - 80% Complete)

### Frontend Auth Pages
- [x] Login page ✅
- [x] Register page ✅
- [ ] Forgot password page
- [ ] Reset password page
- [ ] Email verification page
- [x] Auth layout with branding ✅

### Frontend Auth Features
- [x] Auth context/store (Zustand) ✅
- [x] Protected route wrapper ✅
- [x] Token management ✅
- [ ] Auto-refresh tokens
- [x] Redirect logic ✅
- [x] API client setup ✅
- [x] Form validation (Zod) ✅
- [x] Toast notifications ✅

### Backend Auth Features
- [x] Register with tenant creation ✅
- [x] Login with password verification ✅
- [x] JWT token generation ✅
- [x] Refresh token rotation ✅
- [x] Account lockout on failed attempts ✅
- [x] TypeScript type fixes ✅
- [ ] Forgot password endpoint
- [ ] Reset password endpoint
- [ ] Email verification endpoint
- [ ] Change password endpoint
- [ ] 2FA setup endpoints

### Email Templates
- [ ] Welcome email
- [ ] Email verification
- [ ] Password reset
- [ ] Login alert

---

## ✅ Phase 2: Contacts Module (Complete - 100%)

### Backend
- [x] Create contact endpoint ✅
- [x] Update contact endpoint ✅
- [x] Delete contact endpoint ✅
- [x] Bulk import endpoint (CSV/Excel) ✅
- [x] Import validation & deduplication ✅
- [x] Contact search with filters ✅
- [x] Tag management endpoints ✅
- [x] Custom fields management ✅
- [x] Consent management ✅
- [x] Export contacts endpoint ✅
- [x] Get contact by ID ✅
- [x] Bulk delete endpoint ✅
- [x] Get all tags endpoint ✅
- [x] Contact statistics endpoint ✅

### Frontend
- [x] Contacts list page ✅
- [x] Contact profile drawer ✅
- [x] Import wizard UI ✅
- [x] CSV/Excel file upload ✅
- [x] Field mapping interface ✅
- [x] Import progress & results ✅
- [x] Search & filter UI ✅
- [x] Bulk actions (tag, delete) ✅
- [x] Add contact dialog ✅
- [x] Contact edit form ✅
- [x] Export button and functionality ✅

### Segments
- [x] Segment builder backend ✅
- [x] Segment rules engine ✅
- [x] Dynamic segment evaluation ✅
- [x] Segment builder UI (AND/OR rules) ✅
- [x] Segment preview with count ✅
- [x] Saved segments list ✅
- [x] Segment CRUD endpoints ✅

### Unsubscribe System ✅ **NEW!**
- [x] Unsubscribe database schema (token, reason, preferences) ✅
- [x] UnsubscribeService with token generation & validation ✅
- [x] Public API endpoints (one-click unsubscribe, preferences) ✅
- [x] Admin API endpoints (manual unsub, resubscribe) ✅
- [x] Auto-inject unsubscribe link in emails ✅
- [x] Campaign logic filters unsubscribed contacts ✅
- [x] Unsubscribe landing page (public, no auth) ✅
- [x] Preference center UI (granular email preferences) ✅
- [x] Unsubscribed contacts view in dashboard ✅
- [x] Status filter (All/Active/Unsubscribed) ✅
- [x] Legal compliance (CAN-SPAM, GDPR, CASL) ✅

---

## ✅ Phase 3: Campaigns Module (Near Complete - 95%)

### Backend - Email
- [x] Create email campaign ✅
- [x] Email content storage ✅
- [x] Recipient list generation ✅
- [x] Campaign validation ✅
- [x] Schedule campaign ✅
- [x] Campaign analytics endpoint ✅
- [x] Message tracking & metrics ✅
- [x] Template management (CRUD) ✅
- [x] Send campaign (queue jobs) ✅
- [x] Duplicate campaign ✅
- [x] Resend campaign with filters ✅
- [ ] Cancel/pause campaign

### Backend - SMS
- [ ] Create SMS campaign
- [ ] DLT template validation
- [ ] DLT template mapping
- [ ] SMS content with variables
- [ ] Character/segment counting
- [ ] Night restriction check

### Backend - WhatsApp
- [ ] Create WA campaign
- [ ] WA template selection
- [ ] Template variable mapping
- [ ] Media attachment handling
- [ ] Category validation

### Frontend - Campaign List
- [x] Campaigns list page ✅
- [x] Campaign status badges ✅
- [x] Campaign metrics display ✅
- [x] Filter by channel/status ✅
- [x] Campaign actions (view, delete) ✅
- [x] Link to campaign detail page ✅

### Frontend - Email Editor
- [x] Drag-drop email builder ✅
- [x] Block types (text, image, button, divider, spacer) ✅
- [x] Mobile preview ✅
- [x] Variable insertion ✅
- [x] HTML generation from blocks ✅
- [x] Preview modal with iframe ✅
- [x] View HTML button ✅
- [ ] Template save/load (backend ready, UI pending)

### Frontend - SMS Editor
- [ ] SMS composition UI
- [ ] DLT template selector
- [ ] Variable placeholder UI
- [ ] Character counter
- [ ] Segment calculator
- [ ] Preview with sample data

### Frontend - WhatsApp Editor
- [ ] Template selector UI
- [ ] Variable input fields
- [ ] Media upload
- [ ] Preview component

### Frontend - Campaign Wizard
- [x] Step 1: Choose channel ✅
- [x] Step 2: Select/create content ✅
- [x] Step 2: Email builder integration ✅
- [x] Step 3: Select audience (contacts) ✅
- [x] Step 3: Select audience (segments) ✅
- [x] Step 4: Review & schedule ✅
- [x] Step 5: Confirmation ✅
- [x] Send Now functionality ✅

### Frontend - Campaign Detail Page
- [x] Campaign detail page ✅
- [x] Real-time metrics display ✅
- [x] Performance charts (timeline) ✅
- [x] Message status breakdown ✅
- [x] Top clicked links ✅
- [x] Tabs (Overview, Analytics, Messages) ✅

### A/B Testing
- [ ] A/B variant creation
- [ ] Split percentage
- [ ] Winner selection logic
- [ ] A/B results comparison

---

## ✅ Phase 4: Messaging Providers (Near Complete - 90%)

### Email - AWS SES
- [x] SES client setup ✅
- [x] Send email function ✅
- [x] Batch sending ✅
- [ ] Rate limiting (warmup)
- [x] SNS webhook handler (fixed eventType) ✅
- [x] Bounce handling ✅
- [x] Complaint handling ✅
- [x] Open tracking (with bot detection notes) ✅
- [x] Click tracking ✅
- [x] Campaign metrics auto-update ✅
- [ ] Domain verification flow

### SMS - MSG91
- [x] MSG91 client setup ✅
- [x] Send SMS function ✅
- [x] DLT header/template enforcement ✅
- [x] DLR webhook handler ✅
- [ ] STOP keyword processing

### SMS - 2Factor
- [ ] 2Factor client setup
- [ ] Fallback provider logic

### WhatsApp - Gupshup
- [x] Gupshup client setup ✅
- [x] Send template message ✅
- [ ] Media upload
- [ ] Template sync job
- [x] Delivery webhooks ✅
- [x] Read receipt handling ✅

### Message Queue
- [x] BullMQ setup ✅
- [x] Email worker ✅
- [x] SMS worker ✅
- [x] WhatsApp worker ✅
- [x] Retry logic ✅
- [x] Dead letter queue ✅
- [x] Campaign status auto-update ✅
- [x] Webhook idempotency ✅
- [x] High-volume webhook processing ✅
- [ ] Provider failover

---

## ⏳ Phase 5: Automation Engine

### Backend
- [ ] Flow definition model
- [ ] Trigger evaluation
- [ ] Node execution engine
- [ ] Delay/timer handling
- [ ] Branch conditions
- [ ] Action executors
- [ ] Run state management
- [ ] Error handling & retries

### Triggers
- [ ] contact.created
- [ ] contact.tag_added
- [ ] form.submitted
- [ ] date.match (birthday etc)
- [ ] campaign.opened
- [ ] campaign.clicked
- [ ] wa.replied
- [ ] webhook trigger

### Actions
- [ ] Send Email
- [ ] Send SMS
- [ ] Send WhatsApp
- [ ] Add Tag
- [ ] Remove Tag
- [ ] Update Field
- [ ] Wait/Delay
- [ ] Branch (IF/ELSE)
- [ ] Webhook call

### Frontend
- [ ] Visual flow canvas
- [ ] Node palette
- [ ] Drag-drop nodes
- [ ] Connect nodes (edges)
- [ ] Node configuration panel
- [ ] Flow validation
- [ ] Publish/unpublish
- [ ] Run statistics overlay

---

## ⏳ Phase 6: WhatsApp Inbox

### Backend
- [ ] Inbound message handler
- [ ] Conversation creation
- [ ] Message threading
- [ ] Agent assignment
- [ ] Quick replies management
- [ ] Conversation status updates
- [ ] Unread count tracking

### Frontend
- [ ] Inbox page layout
- [ ] Conversation list
- [ ] Message thread view
- [ ] Contact info sidebar
- [ ] Quick reply buttons
- [ ] Send message input
- [ ] Media preview
- [ ] Assignment dropdown
- [ ] Search conversations

---

## ⏳ Phase 7: Forms & Landing Pages

### Backend
- [ ] Create form endpoint
- [ ] Form submission handler
- [ ] Form-to-contact mapping
- [ ] Auto-tagging
- [ ] Automation trigger
- [ ] Submission export

### Frontend
- [ ] Form builder UI
- [ ] Field types (text, email, phone, select, checkbox)
- [ ] Form styling options
- [ ] Success message config
- [ ] Published form page
- [ ] Submissions list
- [ ] Landing page builder (later)

---

## ⏳ Phase 8: Billing & Payments

### Backend - Subscriptions
- [ ] Plan management
- [ ] Subscription creation
- [ ] Upgrade/downgrade logic
- [ ] Renewal processing
- [ ] Grace period handling
- [ ] Subscription pause/cancel

### Backend - Credits
- [ ] Wallet balance tracking
- [ ] Credit deduction on send
- [ ] Top-up processing
- [ ] Low balance alerts
- [ ] Usage history

### Backend - Payments
- [ ] Razorpay integration
- [ ] Create payment order
- [ ] Payment webhook handler
- [ ] Refund processing
- [ ] Stripe integration (later)

### Backend - Invoices
- [ ] Invoice generation
- [ ] GST calculation
- [ ] PDF generation
- [ ] Invoice email

### Frontend
- [ ] Billing settings page
- [ ] Current plan display
- [ ] Plan comparison/upgrade
- [ ] Credits balance widget
- [ ] Top-up modal
- [ ] Payment history
- [ ] Invoice downloads
- [ ] Trial status banner

### Trial Management
- [ ] Trial countdown
- [ ] Trial expiry handling
- [ ] Conversion prompts
- [ ] Post-trial restrictions

---

## ⏳ Phase 9: Analytics & Reporting

### Backend
- [ ] Event aggregation jobs
- [ ] Campaign metrics calculation
- [ ] Time-series data storage
- [ ] Report generation
- [ ] Export to CSV/PDF

### Frontend - Dashboards
- [ ] Enhanced dashboard charts
- [ ] Channel comparison
- [ ] Time range selector
- [ ] Real-time updates

### Frontend - Campaign Analytics
- [ ] Campaign detail analytics
- [ ] Delivery funnel
- [ ] Link click tracking
- [ ] Geographic breakdown
- [ ] Device/client breakdown

### Frontend - Reports
- [ ] Report builder
- [ ] Scheduled reports
- [ ] Email reports

---

## ⏳ Phase 10: Settings & Admin

### Workspace Settings
- [ ] Workspace name/logo
- [ ] Timezone settings
- [ ] Default preferences

### Channel Settings
- [ ] Email domain setup
- [ ] DNS verification UI
- [ ] SMS DLT profile setup
- [ ] WhatsApp BSP connection
- [ ] Provider credentials

### Team Management
- [ ] Invite team members
- [ ] Role management
- [ ] Remove members
- [ ] Activity log

### API & Integrations
- [ ] API key generation
- [ ] Webhook configuration
- [ ] Shopify integration
- [ ] WooCommerce integration
- [ ] Razorpay events
- [ ] Zoho CRM sync
- [ ] Google Sheets sync

---

## 🔮 Future Enhancements (Post-MVP)

- [ ] AI copy generation
- [ ] AI journey builder
- [ ] Smart send-time optimization
- [ ] Predictive scoring
- [ ] Multi-language support
- [ ] White-label customization
- [ ] Mobile app
- [ ] Advanced A/B testing
- [ ] Funnel builder
- [ ] Chatbot builder

---

## 📝 Notes & Decisions

### Technical Decisions
1. **Monorepo**: Using Turborepo for efficient builds
2. **Database**: MongoDB with Prisma ORM (focused on MongoDB only)
3. **Queue**: BullMQ with Redis for message processing
4. **Auth**: JWT with refresh token rotation
5. **Frontend**: Next.js 15 App Router with Server Components where applicable
6. **State Management**: Zustand with persistence for auth
7. **API Client**: Custom fetch wrapper with JWT injection
8. **Form Validation**: Zod + React Hook Form

### Design Decisions
1. **Dark-first UI**: Modern aesthetic, better than Constant Contact
2. **Configuration-driven**: Everything can be toggled/configured
3. **India-first**: DLT compliance, INR pricing, Razorpay primary

### Known Limitations
1. Email sending requires SES setup and domain verification
2. SMS requires DLT registration (India regulatory requirement)
3. WhatsApp requires BSP account and Meta approval

### Recent Updates (4 Dec 2025)

**Today's Achievements:**
- ✅ **Fixed Email Webhook Processing**:
  - Changed `notificationType` to `eventType` (SES uses eventType, not notificationType)
  - All webhook events now processed correctly (Send, Delivery, Open, Click, Bounce, Complaint)
  - Campaign metrics auto-increment on webhook events (delivered, opened, clicked, bounced, complained)
  - Enhanced logging with emojis for better debugging
  
- ✅ **Fixed Email HTML Content Generation**:
  - Email builder blocks now properly converted to HTML before sending
  - Content object structure fixed (html + blocks stored together)
  - Emails now render properly with full formatting
  - End-to-end email campaign flow fully working

- ✅ **Campaign Duplicate & Resend**:
  - Duplicate campaign functionality (creates new draft from existing)
  - Resend to filtered recipients (Non-Openers, Non-Clickers, Bounced, All)
  - 24-hour minimum wait between resends to prevent spam
  - Resend metadata tracking

- ✅ **Draft Campaign Sending**:
  - Send button for draft campaigns on list page
  - Confirmation dialog before sending
  - Status updates and toast notifications

- ✅ **Production Deployment System**:
  - High-volume webhook processing architecture
  - Webhook idempotency (prevent duplicates)
  - Webhook backup service (disaster recovery)
  - Multi-instance Docker Compose setup
  - Nginx load balancing
  - Health checks and auto-restart
  - Zero downtime and no data loss architecture

- ✅ **Pagination Everywhere**:
  - All list pages now have pagination (contacts, campaigns, segments)
  - Backend support for page/limit/search parameters

- ✅ **Segment CRUD Complete**:
  - Segment view page with contact preview
  - Segment edit page with pre-filled data
  - Delete functionality verified
  - Next.js 15 params Promise handling fixed

**Previous (2 Dec 2025)

**Latest:**
- ✅ Completed Campaign Creation Flow (100%):
  - Segment selection in Step 3 (toggle between contacts and segments)
  - Send Now functionality (automatically sends campaign after creation)
  - Audience type validation
  - Campaign summary with segment/contact count
  - Full end-to-end campaign creation and sending

**Previous (29 Nov 2025):**
- ✅ Completed Campaign Detail Page & Email Builder:
  - Campaign detail page with analytics dashboard
  - Real-time metrics (sent, delivered, opened, clicked)
  - Performance timeline charts (7 days)
  - Message status breakdown
  - Top clicked links tracking
  - Drag-and-drop email builder
  - Block types: text, image, button, divider, spacer
  - Mobile/desktop preview toggle
  - Variable insertion (firstName, lastName, email, company)
  - Block properties editor
  - Template management backend (CRUD endpoints)
  - Email builder integrated into campaign wizard

**Previous:**
- ✅ Completed Contacts Module (100%):
  - Export contacts endpoint (CSV/Excel) with filtering
  - Export button on contacts page
  - Segment builder backend with rules engine
  - Segment CRUD endpoints
  - Visual segment builder UI with AND/OR rules
  - Segments list page
  - Dynamic segment evaluation
  - Segment preview with count

**Evening:**
- ✅ Implemented Messaging Providers System (70% complete):
  - AWS SES email provider with send, batch, and webhook handling
  - MSG91 SMS provider with DLT compliance
  - Gupshup WhatsApp provider
  - BullMQ queue system with Redis
  - Worker processors for email, SMS, and WhatsApp
  - Message orchestrator service
  - Webhook handlers for delivery status (SES, MSG91, Gupshup)
  - Campaign send endpoint integration
  - Retry logic and error handling

**Morning:**
- ✅ Fixed Turbo.json for v2.0 (pipeline → tasks)
- ✅ Fixed Prisma schema duplicate index errors
- ✅ Fixed TypeScript type inference errors in API
- ✅ Built complete authentication frontend:
  - Login & Register pages with beautiful UI
  - Auth store with Zustand persistence
  - Protected routes
  - API client with JWT support
  - Form validation with Zod
- ✅ MongoDB connection working
- ✅ Both frontend and backend running successfully

**Afternoon:**
- ✅ Built Contacts Module (95% complete):
  - Full CRUD backend endpoints
  - Contacts list page with table
  - Search & filter functionality
  - Tag filtering
  - Contact profile drawer (slide-in)
  - Add contact dialog
  - Edit contact dialog
  - Import wizard (CSV/Excel upload, field mapping, preview, results)
  - Bulk delete functionality
  - Statistics cards
  - Pagination
  - Real-time data with React Query

- ✅ Started Campaigns Module (60% complete):
  - Full CRUD backend endpoints
  - Campaigns list page with filters
  - Campaign creation wizard (4-step)
  - Channel selection (Email/SMS/WhatsApp)
  - Basic content editors
  - Audience selection (contacts)
  - Campaign scheduling
  - Status badges and metrics
  - Campaign statistics

---

## 📋 COMPLETE FEATURE ROADMAP (Organized by Priority)

### **🔴 PHASE 0: Critical for Beta (Week 1-2)**

#### **Must-Have Legal & Compliance** ⏳
- [ ] Unsubscribe link (auto-added to all emails)
- [ ] Public unsubscribe page (no login required)
- [ ] Auto-exclude unsubscribed from campaigns
- [ ] Unsubscribe reason tracking
- [ ] Global suppression list
- [ ] Preference center (email types, frequency)

#### **Must-Have Testing Tools** ⏳
- [ ] Send test email button (email builder)
- [ ] Multiple test recipients
- [ ] Test email bypass queue (immediate)
- [ ] Link validation before send
- [ ] Broken link warnings

#### **Must-Have Deliverability** ⏳
- [ ] SPF/DKIM/DMARC setup wizard
- [ ] DNS record display & copy
- [ ] Domain verification status
- [ ] Verification troubleshooting guide

#### **Must-Have User Experience** ⏳
- [ ] Email template library (10 templates minimum)
- [ ] Template gallery UI
- [ ] One-click template import
- [ ] Save custom templates
- [ ] Template categories

**Phase 0 Total:** ~10 days → **Beta Ready!**

---

### **🟡 PHASE 1: Launch-Ready (Week 3-6)**

#### **Contact Management Enhancements** ⏳
- [ ] Contact activity timeline (all interactions)
- [ ] Event history (opened, clicked, bounced)
- [ ] Engagement score (hot/warm/cold)
- [ ] Last activity tracking
- [ ] Email validation on import
  - [ ] Real-time syntax check
  - [ ] MX record validation
  - [ ] Disposable email detection
  - [ ] Flag invalid/risky emails
- [ ] Double opt-in flow
  - [ ] Confirmation email
  - [ ] Track confirmed vs unconfirmed
- [ ] List hygiene automation
  - [ ] Auto-tag inactive (90+ days)
  - [ ] Hard bounce auto-removal (after X bounces)
  - [ ] Duplicate detection & merge

#### **Campaign Features** ⏳
- [ ] Campaign comparison (side-by-side metrics)
- [ ] Historical performance trends
- [ ] Cancel/pause campaign
- [ ] Resume paused campaigns
- [ ] Spam score checker (pre-send)
- [ ] Content recommendations
- [ ] Email rendering test (Gmail/Outlook/Apple)
- [ ] Dark mode preview
- [ ] Preheader text editor

#### **Advanced Email Builder** ⏳
- [ ] Dynamic content blocks (show/hide by contact data)
- [ ] Countdown timer block
- [ ] Social media block (auto-pull posts)
- [ ] RSS feed block
- [ ] Survey/poll block
- [ ] Saved content blocks (reusable headers/footers)
- [ ] Product recommendation blocks

**Phase 1 Total:** ~20 days

---

### **🟡 PHASE 2: Multi-Channel Excellence (Week 7-10)**

#### **SMS Campaigns (DLT Compliant)** ⏳
- [ ] SMS composition UI
- [ ] DLT template selector
- [ ] Variable placeholder UI
- [ ] Character counter
- [ ] Segment calculator (160 chars = 1 SMS)
- [ ] Preview with sample data
- [ ] Night restriction check (22:00-08:00)
- [ ] DLT profile setup UI
- [ ] DLT template mapping interface
- [ ] DLT validation before send
- [ ] STOP keyword handling
  - [ ] Auto-unsubscribe on STOP
  - [ ] Confirmation SMS
  - [ ] Opt-out reason logging

#### **WhatsApp Campaigns** ⏳
- [ ] Template selector UI
- [ ] Variable input fields
- [ ] Media upload (image/PDF)
- [ ] Preview component
- [ ] Template sync job (poll BSP)
- [ ] Category validation (Marketing/Utility/Auth)
- [ ] Quality rating tracking

#### **Basic Automation (MVP)** ⏳
- [ ] Welcome email automation
- [ ] Birthday reminder
- [ ] Tag-based trigger
- [ ] Simple delay action
- [ ] Send email action

**Phase 2 Total:** ~20 days

---

### **🟡 PHASE 3: Advanced Features (Week 11-16)**

#### **A/B Testing** ⏳
- [ ] Subject line A/B test
- [ ] Content variant testing (up to 5 variants)
- [ ] Send time A/B test
- [ ] Auto-winner selection
- [ ] Statistical significance calculator
- [ ] A/B test history & insights

#### **Send Time Optimization** ⏳
- [ ] Per-contact best time calculation
- [ ] Timezone-based sending (9 AM in each timezone)
- [ ] Batch sending controls (throttle)
- [ ] Recurring campaigns (daily/weekly)
- [ ] Drip campaign scheduler

#### **Advanced Segmentation** ⏳
- [ ] Engagement-based segments (opened last X days)
- [ ] RFM segmentation (Recency, Frequency, Monetary)
- [ ] Multi-step conditions (opened A but not clicked B)
- [ ] Segment overlap analysis (Venn diagram)
- [ ] Predicted segments (AI)
  - [ ] Likely to churn
  - [ ] Likely to purchase
  - [ ] Lookalike audiences

#### **Full Automation Engine** ⏳
- [ ] Visual flow canvas (drag-drop)
- [ ] Node palette (all action types)
- [ ] Connect nodes (edges)
- [ ] Flow validation
- [ ] Publish/unpublish flows
- [ ] Flow versioning
- [ ] Advanced triggers
  - [ ] campaign.opened
  - [ ] campaign.clicked
  - [ ] date.match (birthday, renewal, EMI)
  - [ ] wa.replied
  - [ ] webhook trigger (order_placed, payment_failed)
- [ ] Advanced actions
  - [ ] Send Email
  - [ ] Send SMS
  - [ ] Send WhatsApp
  - [ ] Add/Remove Tag
  - [ ] Update Field
  - [ ] Wait/Delay (with timers)
  - [ ] Branch (IF/ELSE)
  - [ ] Call Webhook (POST)
  - [ ] Assign to Agent
- [ ] Pre-built automations
  - [ ] Lead nurture (Day 0/2/5)
  - [ ] Abandoned cart
  - [ ] Appointment reminders
  - [ ] EMI/payment reminders
  - [ ] Win-back inactive users

#### **Advanced Analytics** ⏳
- [ ] Conversion funnels (email → landing → purchase)
- [ ] Multi-touch attribution
- [ ] UTM parameter auto-tagging
- [ ] Google Analytics integration
- [ ] Heatmaps (where users click)
- [ ] Geographic breakdown
- [ ] Device/client breakdown
- [ ] Report builder
- [ ] Scheduled reports (weekly digest)
- [ ] Custom dashboards (drag-drop widgets)
- [ ] Data export (CSV/Excel)
- [ ] White-label reports (for agencies)

**Phase 3 Total:** ~30 days

---

### **🟡 PHASE 4: Forms, Inbox & Integrations (Week 17-22)**

#### **Forms & Landing Pages** ⏳
- [ ] Drag-drop form builder
- [ ] Field types
  - [ ] Text, Email, Phone, Select, Checkbox
  - [ ] Radio buttons, Textarea
  - [ ] File upload
  - [ ] Date picker
- [ ] Form styling options (colors, fonts)
- [ ] Success message config
- [ ] Redirect after submit
- [ ] Published form page
- [ ] Form submission handler
- [ ] Form-to-contact mapping
- [ ] Auto-tagging on submit
- [ ] Automation trigger on submit
- [ ] Submissions list & export
- [ ] Embed code generator
- [ ] WordPress plugin
- [ ] Landing page builder (later)

#### **WhatsApp Inbox (Two-Way)** ⏳
- [ ] Inbox page layout
- [ ] Conversation list
- [ ] Message thread view
- [ ] Contact info sidebar
- [ ] Quick reply buttons
- [ ] Send message input
- [ ] Media preview
- [ ] Inbound message handler
- [ ] Conversation creation
- [ ] Message threading
- [ ] Agent assignment dropdown
- [ ] Conversation status updates (open/closed)
- [ ] Unread count tracking
- [ ] Search conversations
- [ ] Internal notes (private)
- [ ] Chatbot basics
  - [ ] Keyword-based responses
  - [ ] Handoff to agent
  - [ ] Bot timeout rules

#### **Integrations** ⏳
- [ ] **Shopify Integration**
  - [ ] OAuth app setup
  - [ ] Customer sync (real-time webhooks)
  - [ ] Order events (created, fulfilled, cancelled)
  - [ ] Abandoned checkout tracking
  - [ ] Historical sync on install
  - [ ] Automation triggers
- [ ] **WooCommerce Integration**
  - [ ] WordPress plugin
  - [ ] Customer sync
  - [ ] Order events
  - [ ] Cart abandoned tracking
- [ ] **Razorpay Integration**
  - [ ] Payment webhooks (captured, failed)
  - [ ] Order events
  - [ ] Refund events
  - [ ] Subscription events
  - [ ] Automation triggers
- [ ] **Zoho CRM Integration**
  - [ ] Leads → Contacts sync
  - [ ] Deal stage changes
  - [ ] Two-way sync
- [ ] **Google Sheets Integration**
  - [ ] Two-way contact sync
  - [ ] Campaign export
- [ ] **Web SDK (Tracking)**
  - [ ] Page view tracking
  - [ ] Event tracking (button clicks, form submits)
  - [ ] Custom events
- [ ] **Webhooks & API**
  - [ ] Webhook management UI
  - [ ] Webhook configuration
  - [ ] Event API documentation
  - [ ] API key generation UI

**Phase 4 Total:** ~30 days

---

### **🔴 PHASE 5: Billing & Team Management (Week 23-26)**

#### **Subscription Billing** ⏳
- [ ] Plan management (CRUD)
- [ ] Subscription creation
- [ ] Upgrade/downgrade logic
- [ ] Proration calculation
- [ ] Renewal processing (auto-charge)
- [ ] Grace period handling
- [ ] Subscription pause/cancel
- [ ] Trial management
  - [ ] Trial countdown
  - [ ] Trial expiry handling
  - [ ] Conversion prompts
  - [ ] Post-trial restrictions

#### **Credits Wallet** ⏳
- [ ] Wallet balance tracking
- [ ] Credit deduction on send (auto)
- [ ] Top-up processing
- [ ] Low balance alerts
- [ ] Usage history
- [ ] Credit expiry handling

#### **Payments** ⏳
- [ ] Razorpay integration (primary)
  - [ ] Create payment order
  - [ ] Payment checkout UI
  - [ ] Payment webhook handler
  - [ ] Refund processing
- [ ] Stripe integration (later)
- [ ] Payment history page
- [ ] Failed payment retry

#### **Invoicing** ⏳
- [ ] Invoice generation
- [ ] GST calculation (18%)
- [ ] PDF generation
- [ ] Invoice email
- [ ] Invoice downloads
- [ ] Invoice history

#### **Billing Frontend** ⏳
- [ ] Billing settings page
- [ ] Current plan display
- [ ] Plan comparison/upgrade UI
- [ ] Credits balance widget (top bar)
- [ ] Top-up modal
- [ ] Trial status banner

#### **Team Collaboration** ⏳
- [ ] Invite team members (email invite)
- [ ] Role management (Admin, Editor, Viewer, Sender)
- [ ] Remove members
- [ ] Activity log (audit trail)
- [ ] Role-based permissions
  - [ ] Campaigns (view/create/edit/send)
  - [ ] Contacts (view/edit/delete)
  - [ ] Billing (admin only)
  - [ ] Settings (admin only)
- [ ] Campaign approval workflow
  - [ ] Draft → Review → Approve
  - [ ] Comments on campaigns
  - [ ] Reject with feedback
- [ ] Version history (undo/revert)

**Phase 5 Total:** ~20 days

---

### **🟢 PHASE 6: AI & Premium Features (Week 27-32)**

#### **AI Copy Generation** ⏳
- [ ] Email subject line generator
  - [ ] Generate 10 variants
  - [ ] Predict open rate
  - [ ] A/B suggestions
- [ ] Email body generation
  - [ ] Auto-assemble blocks
  - [ ] Tone selection (Formal, Friendly, Salesy, Luxury)
  - [ ] Length control (Short, Medium, Long)
- [ ] SMS copy generation
  - [ ] DLT compliance check
  - [ ] Character optimization
- [ ] WhatsApp copy generation
  - [ ] Template-compliant
- [ ] Festival-based messages (Diwali, Holi, etc.)
- [ ] Hindi/Hinglish support
  - [ ] AI translation
  - [ ] Tone adaptation

#### **AI Journey Builder** ⏳
- [ ] Industry-based templates
  - [ ] E-commerce
  - [ ] Real estate
  - [ ] Healthcare
  - [ ] Education
  - [ ] SaaS
- [ ] Goal-based suggestions
  - [ ] Lead generation
  - [ ] Onboarding
  - [ ] Retention
  - [ ] Win-back
- [ ] Channel mix optimization (Email vs SMS vs WA)
- [ ] Recommended delays (smart timing)
- [ ] Ready-to-use content for each step

#### **AI Optimization** ⏳
- [ ] Send time optimization (AI per contact)
- [ ] Subject line optimizer (predict performance)
- [ ] Content recommendations (improve engagement)
- [ ] Design best practices checker
  - [ ] CTA placement
  - [ ] Image-to-text ratio
  - [ ] Mobile optimization
- [ ] Accessibility checker
  - [ ] Alt text
  - [ ] Color contrast
  - [ ] Font size

#### **Inbox AI** ⏳
- [ ] Suggest replies
- [ ] Auto-categorize conversations (lead/support/follow-up)
- [ ] Smart routing to agents
- [ ] Sentiment analysis

#### **Predictive Intelligence** ⏳
- [ ] Churn prediction (likely to leave)
- [ ] Purchase likelihood score
- [ ] Lead scoring (hot/warm/cold)
- [ ] Best product recommendations per contact
- [ ] Optimal channel per contact

#### **Advanced Heatmaps & Analytics** ⏳
- [ ] Click heatmap overlay on emails
- [ ] Engagement zones (where people spend time)
- [ ] Scroll depth tracking
- [ ] Device-specific heatmaps

#### **Revenue Attribution** ⏳
- [ ] Track revenue per campaign
- [ ] Track revenue per channel
- [ ] E-commerce integration (order values)
- [ ] Goal tracking (conversions)
- [ ] ROI calculator
- [ ] Lifetime value (LTV) per contact

#### **White-Label & Agency Features** ⏳
- [ ] Custom branding (logo, colors)
- [ ] Custom domain (app.yourdomain.com)
- [ ] Agency dashboard (client management)
- [ ] Per-client billing
- [ ] White-label reports
- [ ] Reseller program setup

#### **Mobile App (Basic)** ⏳
- [ ] View campaigns
- [ ] Check stats (real-time)
- [ ] View inbox conversations
- [ ] Send quick replies
- [ ] Push notifications (campaign milestones)

**Phase 6 Total:** ~30 days

---

## 🗓️ Milestone Timeline (Estimated)

| Milestone | Target | Status |
|-----------|--------|--------|
| Foundation Complete | Week 1 | ✅ Done (29 Nov 2025) |
| Auth Frontend Complete | Week 1 | ✅ Done (29 Nov 2025) |
| Auth Backend Complete | Week 1 | ✅ Done (29 Nov 2025) |
| **Phase 0: Beta Ready** | **Week 2** | ⏳ **In Progress** |
| Phase 1: Launch-Ready | Week 6 | ⏳ Pending |
| Phase 2: Multi-Channel | Week 10 | ⏳ Pending |
| Phase 3: Advanced Features | Week 16 | ⏳ Pending |
| Phase 4: Ecosystem | Week 22 | ⏳ Pending |
| Phase 5: Monetization | Week 26 | ⏳ Pending |
| Phase 6: AI Premium | Week 32 | ⏳ Pending |
| **Beta Launch** | Week 2 | 🎯 Target |
| **Public Launch** | Week 6 | 🎯 Target |
| **Production Launch** | Week 16 | 🎯 Target |
| **Enterprise Ready** | Week 32 | 🎯 Target |

---

_This document will be updated as development progresses._

