# 🚀 VIZIQO - Getting Started Guide

_Last updated: December 14, 2025_

Quick start guide to get VIZIQO up and running in minutes.

---

## ⚡ **5-Minute Quick Start**

### Step 1: Prerequisites

Install these tools first:

```bash
# Node.js 22+
node --version  # Should be v22.x or higher

# pnpm 9+
pnpm --version  # Should be 9.x or higher

# Docker (for PostgreSQL & Redis)
docker --version
```

### Step 2: Clone & Install

```bash
# Clone repository
git clone <your-repo-url>
cd Campaign

# Install dependencies
pnpm install
```

### Step 3: Start Services

```bash
# Start PostgreSQL + Redis (Docker)
docker-compose up -d

# Verify services are running
docker-compose ps
```

**Expected output:**
```
NAME                 STATUS   PORTS
viziqo-postgres      running  0.0.0.0:5432->5432/tcp
viziqo-redis         running  0.0.0.0:6379->6379/tcp
```

### Step 4: Configure Environment

**Option A: Use Setup Script (Recommended)**
```bash
# Windows
.\setup-postgres.ps1

# Linux/Mac
chmod +x setup-postgres.sh && ./setup-postgres.sh
```

**Option B: Manual Setup**
```bash
# See ENV-SETUP-GUIDE.md for complete instructions
# Or use the minimal configuration below
```

**Note:** `.env` files are gitignored. See [ENV-SETUP-GUIDE.md](./ENV-SETUP-GUIDE.md) for complete setup.

**Minimal `.env` configuration:**
```env
# Database (Docker setup - already configured)
# Note: We use 'viziqo' schema instead of 'public' for better organization
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=viziqo"

# JWT Secrets (generate random strings)
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_REFRESH_SECRET="your-refresh-secret-change-in-production"

# Email Provider (SendGrid - get free API key)
EMAIL_PROVIDER="sendgrid"
SENDGRID_API_KEY="SG.your-api-key-here"
SENDGRID_FROM_EMAIL="noreply@yourdomain.com"

# URLs
WEB_URL="http://localhost:3000"
API_URL="http://localhost:4000"
```

### Step 5: Setup Database

```bash
# Generate Prisma client
pnpm db:generate

# Apply migrations
# - Local dev: `pnpm db:migrate` (creates migrations if schema changed; can be interactive)
# - Fresh DB / CI / Prod: `pnpm db:migrate:deploy` (applies existing migrations only; non-interactive)
pnpm db:migrate:deploy

# (Optional) Seed sample data
pnpm db:seed
```

### Reset Database (Fresh DB)

If your local DB gets into a bad state or you want a clean database (recommended during setup changes):

- See `docs/setup/DB-RESET.md`

**Note:** Migrations are tracked in git, so fresh setups will automatically apply all database changes.

### Step 6: Start Development

```bash
# Start all services (API + Web)
pnpm dev
```

**Access Points:**
- 🌐 **Frontend**: http://localhost:3000
- 🔌 **API**: http://localhost:4000
- 📚 **API Docs**: http://localhost:4000/docs
- 🏥 **Health Check**: http://localhost:4000/health

---

## ✅ **Verify Installation**

### Test API Health

```bash
curl http://localhost:4000/health
```

**Expected response:**
```json
{
  "status": "ok",
  "database": "connected",
  "redis": "connected",
  "timestamp": "2025-12-14T..."
}
```

### Test Frontend

1. Open http://localhost:3000
2. Click "Register" to create an account
3. You should see the dashboard

---

## 🎯 **Next Steps**

### For Developers

1. **Read the Codebase:**
   - Start with `apps/api/src/modules/auth/` (authentication)
   - Then `apps/api/src/modules/campaigns/` (campaigns)
   - Then `apps/web/src/app/` (frontend pages)

2. **Check Documentation:**
   - [README.md](./README.md) - Project overview
   - [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md) - Complete status
   - [docs/README.md](./docs/README.md) - Documentation index

3. **Explore Features:**
   - Create a campaign
   - Import contacts
   - Send test email

### For Product Managers

1. **Review Specifications:**
   - [Specs/viziqo_prd.md](./Specs/viziqo_prd.md) - Product requirements
   - [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md) - Current status

2. **Check Roadmap:**
   - See "Strategic Development Roadmap" in status file
   - Understand what's built vs. what's planned

### For Designers

1. **Review UI/UX Specs:**
   - [Specs/viziqo_ui_ux_component_specification.md](./Specs/viziqo_ui_ux_component_specification.md)

2. **Explore Frontend:**
   - `apps/web/src/components/` - UI components
   - `apps/web/src/app/` - Pages

---

## 🐛 **Troubleshooting**

### Issue: "Can't connect to database"

**Solution:**
```bash
# Check if Docker is running
docker ps

# Restart services
docker-compose restart postgres

# Check logs
docker-compose logs postgres
```

### Issue: "Port 4000 already in use"

**Solution:**
```bash
# Find process using port 4000
netstat -ano | findstr :4000  # Windows
lsof -i :4000                  # Mac/Linux

# Kill process or change PORT in .env
```

### Issue: "Prisma client not found"

**Solution:**
```bash
# Regenerate Prisma client
pnpm db:generate

# Restart TypeScript server in IDE
```

### Issue: "Module not found errors"

**Solution:**
```bash
# Reinstall dependencies
rm -rf node_modules
pnpm install

# Regenerate Prisma client
pnpm db:generate
```

---

## 📚 **Additional Resources**

### Setup Guides
- [docs/setup/ENV-SETUP.md](./docs/setup/ENV-SETUP.md) - Detailed environment setup
- [docs/setup/MIGRATION-GUIDE.md](./docs/setup/MIGRATION-GUIDE.md) - Database migration
- [docs/setup/MESSAGING-PROVIDERS-SETUP.md](./docs/setup/MESSAGING-PROVIDERS-SETUP.md) - Provider setup

### Testing
- [docs/features/EMAIL-TESTING-GUIDE.md](./docs/features/EMAIL-TESTING-GUIDE.md) - Email testing
- [docs/features/QUICK-EMAIL-TEST.md](./docs/features/QUICK-EMAIL-TEST.md) - Quick test

### Deployment
- [docs/deployment/DEPLOYMENT.md](./docs/deployment/DEPLOYMENT.md) - Production deployment
- [docs/deployment/PRODUCTION-READY.md](./docs/deployment/PRODUCTION-READY.md) - Production checklist

---

## 🎉 **You're Ready!**

Once you see the dashboard at http://localhost:3000, you're all set!

**What to do next:**
1. ✅ Create your first campaign
2. ✅ Import contacts
3. ✅ Send a test email
4. ✅ Explore the features

**Need Help?**
- Check [docs/troubleshooting/](./docs/troubleshooting/) for common issues
- Review [docs/README.md](./docs/README.md) for detailed guides
- See [DOCUMENTATION-INDEX.md](./DOCUMENTATION-INDEX.md) for navigation

---

**Happy Coding!** 🚀

