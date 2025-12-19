# VIZIQO Documentation Index

_Last updated: December 14, 2025_

Quick navigation to all VIZIQO documentation.

---

## 🚀 **Start Here**

### **For Quick Overview:**
1. 📄 **[QUICK-SUMMARY.md](./QUICK-SUMMARY.md)** - TL;DR of VIZIQO (read this first!)
2. 📄 **[STRATEGIC-DECISIONS.md](./STRATEGIC-DECISIONS.md)** - Why we chose SendGrid, competitive strategy
3. 📄 **[README.md](./README.md)** - Project overview, tech stack, features
4. 🚀 **[GETTING-STARTED.md](./GETTING-STARTED.md)** - Quick start guide (5-minute setup)
5. 🤝 **[CONTRIBUTING.md](./CONTRIBUTING.md)** - Contribution guidelines and coding standards
6. 📋 **[CHANGELOG.md](./CHANGELOG.md)** - Version history and changes

### **For Detailed Status:**
4. 📄 **[Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md)** - Complete project status with Strategic Development Roadmap ⭐
5. 📄 **[APPLICATION-CONFIG-INDEX.md](./APPLICATION-CONFIG-INDEX.md)** - All configuration/seed data locations

---

## 📂 **Documentation by Category**

### **🏗️ Setup & Infrastructure**

**Getting Started:**
- [README.md](./README.md) - Project setup, development workflow
- [docs/setup/ENV-SETUP.md](./docs/setup/ENV-SETUP.md) - Environment variables configuration
- [docs/setup/MIGRATION-GUIDE.md](./docs/setup/MIGRATION-GUIDE.md) - MongoDB to PostgreSQL migration guide
- [docs/setup/PRISMA-REGENERATE.md](./docs/setup/PRISMA-REGENERATE.md) - Prisma client regeneration guide

**Database:**
- [packages/database/seed-data/README.md](./packages/database/seed-data/README.md) - Seed data management guide
- [packages/database/README.md](./packages/database/README.md) - Database package documentation

**Provider Setup:**
- [docs/setup/MESSAGING-PROVIDERS-SETUP.md](./docs/setup/MESSAGING-PROVIDERS-SETUP.md) - Messaging provider configuration
- [docs/setup/META_WHATSAPP_SETUP.md](./docs/setup/META_WHATSAPP_SETUP.md) - WhatsApp Business API setup
- [docs/setup/SENDGRID_INBOUND_PARSE_SETUP.md](./docs/setup/SENDGRID_INBOUND_PARSE_SETUP.md) - SendGrid inbound parse setup
- [docs/setup/WORKSPACE_PROVIDER_CREDENTIALS.md](./docs/setup/WORKSPACE_PROVIDER_CREDENTIALS.md) - Workspace provider credentials

**Deployment:**
- [docs/deployment/DEPLOYMENT.md](./docs/deployment/DEPLOYMENT.md) - Production deployment guide
- [docs/deployment/PRODUCTION-READY.md](./docs/deployment/PRODUCTION-READY.md) - Production readiness checklist

---

### **📧 Email & Features**

**Email Testing:**
- [docs/features/EMAIL-TESTING-GUIDE.md](./docs/features/EMAIL-TESTING-GUIDE.md) - Email testing procedures
- [docs/features/QUICK-EMAIL-TEST.md](./docs/features/QUICK-EMAIL-TEST.md) - Quick test guide
- [docs/features/SEND-TEST-CURRENT-CONTENT.md](./docs/features/SEND-TEST-CURRENT-CONTENT.md) - Test email content guide

**Templates:**
- [docs/features/TEMPLATE-LIBRARY-QUICK-START.md](./docs/features/TEMPLATE-LIBRARY-QUICK-START.md) - Template library quick start
- [docs/features/TEMPLATE-DEBUG-GUIDE.md](./docs/features/TEMPLATE-DEBUG-GUIDE.md) - Template debugging guide
- [docs/features/EMAIL-TEMPLATE-BEST-PRACTICES-REVIEW.md](./docs/features/EMAIL-TEMPLATE-BEST-PRACTICES-REVIEW.md) - Best practices review

**Compliance:**
- [docs/features/CONSENT_MANAGEMENT_GUIDE.md](./docs/features/CONSENT_MANAGEMENT_GUIDE.md) - Consent management & compliance

---

### **🔧 Technical Architecture**

**Rate Limiting:**
- [docs/reference/RATE-LIMITING-STRATEGY.md](./docs/reference/RATE-LIMITING-STRATEGY.md) - Rate limiting strategy
- [docs/reference/RATE-LIMITING-USER-BASED.md](./docs/reference/RATE-LIMITING-USER-BASED.md) - User-based rate limits
- [docs/reference/RATE-LIMITING-DATABASE-DRIVEN.md](./docs/reference/RATE-LIMITING-DATABASE-DRIVEN.md) - Dynamic rate limit config

**Webhooks:**
- [docs/reference/HIGH-VOLUME-WEBHOOKS.md](./docs/reference/HIGH-VOLUME-WEBHOOKS.md) - High-volume webhook handling
- [docs/reference/WEBHOOK-COMPARISON.md](./docs/reference/WEBHOOK-COMPARISON.md) - Webhook architecture comparison
- [docs/reference/WEBHOOK-DISASTER-RECOVERY.md](./docs/reference/WEBHOOK-DISASTER-RECOVERY.md) - Disaster recovery strategy
- [docs/reference/WEBHOOK-LOCAL-DEVELOPMENT.md](./docs/reference/WEBHOOK-LOCAL-DEVELOPMENT.md) - Local webhook testing
- [docs/reference/WEBHOOK-IMPROVEMENTS.md](./docs/reference/WEBHOOK-IMPROVEMENTS.md) - Webhook optimization

**Best Practices:**
- [docs/reference/SPAM-DETECTION-BEST-PRACTICES.md](./docs/reference/SPAM-DETECTION-BEST-PRACTICES.md) - Spam detection guidelines
- [docs/reference/PACKAGE-UPDATES.md](./docs/reference/PACKAGE-UPDATES.md) - Package version updates

---

### **🔧 Troubleshooting**

**Email Issues:**
- [docs/troubleshooting/TEST_EMAIL_REPLIES.md](./docs/troubleshooting/TEST_EMAIL_REPLIES.md) - Email reply testing
- [docs/troubleshooting/TROUBLESHOOT_EMAIL_REPLIES.md](./docs/troubleshooting/TROUBLESHOOT_EMAIL_REPLIES.md) - Email reply troubleshooting

**Webhook Issues:**
- [docs/troubleshooting/SENDGRID-WEBHOOKS-TROUBLESHOOTING.md](./docs/troubleshooting/SENDGRID-WEBHOOKS-TROUBLESHOOTING.md) - SendGrid webhook troubleshooting

---

### **🔍 Analysis & Strategy**

**Project Management:**
- [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md) - **MAIN STATUS FILE** (complete progress + Strategic Development Roadmap) ⭐
- [STRATEGIC-DECISIONS.md](./STRATEGIC-DECISIONS.md) - Strategic decisions & rationale
- [QUICK-SUMMARY.md](./QUICK-SUMMARY.md) - Quick overview (TL;DR)

**Product Specifications:**
- [Specs/viziqo_prd.md](./Specs/viziqo_prd.md) - Product Requirements Document
- [Specs/viziqo_analytics_reporting_dashboards.md](./Specs/viziqo_analytics_reporting_dashboards.md) - Analytics specification
- [Specs/viziqo_ai_automation_intelligence.md](./Specs/viziqo_ai_automation_intelligence.md) - AI & Automation specification
- [Specs/viziqo_integrations_ecosystem.md](./Specs/viziqo_integrations_ecosystem.md) - Integrations specification
- [Specs/viziqo_messaging_channels_compliance.md](./Specs/viziqo_messaging_channels_compliance.md) - Messaging channels specification
- [Specs/viziqo_pricing_billing_revenue_system.md](./Specs/viziqo_pricing_billing_revenue_system.md) - Pricing & billing specification
- [Specs/viziqo_ui_ux_component_specification.md](./Specs/viziqo_ui_ux_component_specification.md) - UI/UX specification

---

### **📁 Archived Documents**

**Historical/Obsolete:**
- [docs/archive/SES-PRODUCTION-ACCESS-REQUEST-ARCHIVED.md](./docs/archive/SES-PRODUCTION-ACCESS-REQUEST-ARCHIVED.md) - AWS SES request guide (not used - we use SendGrid)
- [docs/archive/SPF-DKIM-DMARC-SES-IMPLEMENTATION-ARCHIVED.md](./docs/archive/SPF-DKIM-DMARC-SES-IMPLEMENTATION-ARCHIVED.md) - SES-specific implementation (archived)

---

## 🎯 **Quick Links by Task**

### **I Want to...**

**Understand the Project:**
→ Read [QUICK-SUMMARY.md](./QUICK-SUMMARY.md) (5 min)

**Set Up Development Environment:**
→ Follow [GETTING-STARTED.md](./GETTING-STARTED.md) (5 min) or [README.md](./README.md) + [docs/setup/ENV-SETUP.md](./docs/setup/ENV-SETUP.md) (30 min)

**Check Project Status:**
→ Open [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md) (detailed + roadmap)

**Understand Strategic Decisions:**
→ Read [STRATEGIC-DECISIONS.md](./STRATEGIC-DECISIONS.md) (10 min)

**Deploy to Production:**
→ Follow [docs/deployment/DEPLOYMENT.md](./docs/deployment/DEPLOYMENT.md)

**Test Email Sending:**
→ Follow [docs/features/QUICK-EMAIL-TEST.md](./docs/features/QUICK-EMAIL-TEST.md)

**Manage Seed Data:**
→ Follow [packages/database/seed-data/README.md](./packages/database/seed-data/README.md)

**Troubleshoot Issues:**
→ Check [docs/troubleshooting/](./docs/troubleshooting/) folder

---

## 📝 **Documentation Structure**

### **Organized Folders:**
- **`docs/setup/`** - Setup and configuration guides
- **`docs/features/`** - Feature-specific documentation
- **`docs/deployment/`** - Deployment and production guides
- **`docs/troubleshooting/`** - Troubleshooting guides
- **`docs/reference/`** - Technical reference documentation
- **`docs/archive/`** - Archived/historical documents

### **Main Files:**
- **`README.md`** - Main project README (root)
- **`GETTING-STARTED.md`** - Quick start guide (5-minute setup)
- **`CONTRIBUTING.md`** - Contribution guidelines
- **`CHANGELOG.md`** - Version history
- **`Specs/viziqo_project_status.md`** - Project status & roadmap ⭐
- **`docs/README.md`** - Documentation index
- **`DOCUMENTATION-INDEX.md`** - This file (navigation index)

---

## 🔄 **Maintenance**

**Update Frequency:**
- Project Status: Daily during active development
- README: When setup process changes
- Strategic Decisions: When major decisions are made
- This Index: When new docs are added or structure changes

**Last Review:** December 14, 2025  
**Documentation Status:** ✅ Organized and up-to-date

---

**Total Documents:** 30+ active files (organized)  
**Main Status File:** `Specs/viziqo_project_status.md`  
**Quick Reference:** This file!

_Navigate efficiently, build better!_ 🚀
