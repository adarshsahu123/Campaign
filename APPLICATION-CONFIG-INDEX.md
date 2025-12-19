# 📋 VIZIQO Application Configuration Index

**Complete guide to all configuration, seed data, and setup files**

**Last Updated:** 10 December 2025

---

## 🗂️ **Configuration Categories**

### **1. Seed Data & Initial Setup** 📁
**Location:** `packages/database/seed-data/`

| File | Purpose | Type | Status |
|------|---------|------|--------|
| `email-templates.json` | Pre-built email templates (8 templates) | JSON | ✅ Active |
| `seed-rate-limits.sql` | Rate limiting configurations (12 limits) | SQL | ✅ Active |
| `README.md` | How to feed all seed data | Docs | ✅ Complete |

**Quick Start:**
```bash
# Seed all initial data
cd packages/database
npx prisma db execute --file seed-data/seed-rate-limits.sql
```

📖 **Full Documentation:** `packages/database/seed-data/README.md`

---

### **2. Environment Configuration** 🔐
**Location:** `.env`, `.env.local`, `.env.example`

| Variable | Purpose | Example | Required |
|----------|---------|---------|----------|
| `DATABASE_URL` | PostgreSQL connection | `postgresql://user:pass@localhost:5432/viziqo` | ✅ Yes |
| `REDIS_HOST` | Redis for queues | `localhost` | ✅ Yes |
| `REDIS_PORT` | Redis port | `6379` | ✅ Yes |
| `JWT_SECRET` | Auth token secret | `your-secret-key-min-32-chars` | ✅ Yes |
| `JWT_REFRESH_SECRET` | Refresh token secret | `your-refresh-secret-min-32-chars` | ✅ Yes |
| `AWS_REGION` | AWS SES region | `us-east-1` | ⚠️ If using email |
| `AWS_ACCESS_KEY_ID` | AWS credentials | `AKIA...` | ⚠️ If using email |
| `AWS_SECRET_ACCESS_KEY` | AWS credentials | `...` | ⚠️ If using email |
| `MSG91_AUTH_KEY` | SMS provider | `...` | ⚠️ If using SMS |
| `GUPSHUP_API_KEY` | WhatsApp provider | `...` | ⚠️ If using WhatsApp |
| `NODE_ENV` | Environment | `development` / `production` | ✅ Yes |

**Setup:**
```bash
# Copy example
cp .env.example .env

# Edit with your values
nano .env
```

---

### **3. Database Configuration** 🗄️
**Location:** `packages/database/`

| File | Purpose | When to Use |
|------|---------|-------------|
| `prisma/schema.prisma` | Database schema definition | Define models, relations |
| `prisma/migrations/` | Database migrations | Auto-generated on schema changes |
| `scripts/enable-timescaledb.sql` | TimescaleDB setup | Run once after PostgreSQL setup |

**Commands:**
```bash
# Create migration after schema changes
pnpm db:migrate

# Generate Prisma client
pnpm db:generate

# Reset database (⚠️ deletes all data!)
pnpm db:reset

# View database in browser
pnpm db:studio
```

📖 **Full Documentation:** `packages/database/README.md`

---

### **4. Rate Limiting Configuration** ⏱️
**Location:** Database (`RateLimitConfig` table)

**Default Limits:**

| Endpoint Type | Limit | Window | Scope |
|---------------|-------|--------|-------|
| Test Email | 5 | 1 min | Per USER |
| Send Campaign | 5 | 1 min | Per USER |
| Login | 5 | 1 min | Per IP |
| Register | 3 | 1 min | Per IP |
| Import Contacts | 10 | 1 min | Per USER |
| Read Resources | 100 | 1 min | Per USER |

**Manage:**
```bash
# View all limits
GET /api/v1/admin/rate-limits

# Update limit (NO DEPLOYMENT!)
PUT /api/v1/admin/rate-limits/TEST_EMAIL
{
  "limit": 20,
  "ttl": 60000
}
```

📖 **Full Documentation:** `docs/RATE-LIMITING-DATABASE-DRIVEN.md`

---

### **5. Logging Configuration** 📝
**Location:** `apps/api/src/common/logger/winston.config.ts`

**Log Files:**

| File | Level | Retention | Max Size | Purpose |
|------|-------|-----------|----------|---------|
| `combined-DATE.log` | All | 14 days | 20MB | All logs |
| `error-DATE.log` | Error | 30 days | 20MB | Errors only |
| `http-DATE.log` | HTTP | 7 days | 50MB | HTTP requests |
| `exceptions-DATE.log` | Error | 30 days | 20MB | Uncaught exceptions |
| `rejections-DATE.log` | Error | 30 days | 20MB | Unhandled rejections |

**Location:** `apps/api/logs/`

**Configuration:**
```typescript
// winston.config.ts
transports: [
  new transports.DailyRotateFile({
    filename: 'logs/combined-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '14d',
  }),
]
```

📖 **Full Documentation:** `apps/api/src/common/logger/README.md`

---

### **6. Docker Configuration** 🐳
**Location:** `docker-compose.yml`, `Dockerfile`

**Services:**

| Service | Port | Purpose | Status |
|---------|------|---------|--------|
| `postgres` | 5432 | PostgreSQL database | ✅ Running |
| `redis` | 6379 | Queue & caching | ✅ Running |
| `pgadmin` | 5050 | Database admin UI | ✅ Running |
| `redis-insight` | 5540 | Redis admin UI | ✅ Running |

**Commands:**
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Reset everything (⚠️ deletes data!)
docker-compose down -v
```

---

### **7. API Configuration** ⚙️
**Location:** `apps/api/src/`

**Key Settings:**

| File | Configuration | Purpose |
|------|---------------|---------|
| `main.ts` | Port (4000), CORS, Swagger | API bootstrap |
| `app.module.ts` | Modules, guards, middleware | App structure |
| `common/guards/user-throttler.guard.ts` | Rate limiting | Per-user limits |
| `common/guards/jwt-auth.guard.ts` | Authentication | JWT validation |

**Swagger API Docs:** `http://localhost:4000/docs`

---

### **8. Frontend Configuration** 🖥️
**Location:** `apps/web/`

| File | Configuration | Purpose |
|------|---------------|---------|
| `next.config.js` | Next.js settings | App config |
| `tailwind.config.ts` | Tailwind CSS | Styling |
| `.env.local` | Frontend env vars | API URLs, etc. |
| `src/lib/api-client.ts` | API client | Backend communication |

**Environment Variables:**
```bash
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

### **9. Package Configuration** 📦

**Workspace Packages:**

| Package | Purpose | Location |
|---------|---------|----------|
| `@viziqo/api` | Backend API (NestJS) | `apps/api/` |
| `@viziqo/web` | Frontend (Next.js) | `apps/web/` |
| `@viziqo/database` | Database layer (Prisma) | `packages/database/` |
| `@viziqo/config` | Shared config | `packages/config/` |
| `@viziqo/shared` | Shared utilities | `packages/shared/` |

**Root Configuration:**

| File | Purpose |
|------|---------|
| `package.json` | Workspace scripts |
| `pnpm-workspace.yaml` | Workspace packages |
| `turbo.json` | Build pipeline |
| `tsconfig.json` | TypeScript base config |

---

## 🚀 **Complete Setup Guide**

### **Step 1: Clone & Install**
```bash
git clone <repo>
cd Campaign
pnpm install
```

### **Step 2: Environment Setup**
```bash
# Copy example files
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local

# Edit with your values
nano .env
```

### **Step 3: Start Infrastructure**
```bash
# Start PostgreSQL, Redis, pgAdmin, Redis Insight
docker-compose up -d
```

### **Step 4: Database Setup**
```bash
# Run migrations
pnpm db:migrate

# Generate Prisma client
pnpm db:generate

# Seed initial data
cd packages/database
npx prisma db execute --file seed-data/seed-rate-limits.sql
```

### **Step 5: Start Applications**
```bash
# Start both API and Web
pnpm dev

# API: http://localhost:4000
# Web: http://localhost:3000
# Swagger: http://localhost:4000/docs
```

---

## 📊 **Configuration Checklist**

### **Development Setup**
- [ ] Install Node.js 18+
- [ ] Install pnpm
- [ ] Install Docker
- [ ] Clone repository
- [ ] Run `pnpm install`
- [ ] Copy `.env.example` to `.env`
- [ ] Start Docker services
- [ ] Run database migrations
- [ ] Seed initial data
- [ ] Start development servers
- [ ] Open `http://localhost:3000`

### **Production Setup**
- [ ] Set `NODE_ENV=production`
- [ ] Configure PostgreSQL (production URL)
- [ ] Configure Redis (production URL)
- [ ] Set strong JWT secrets (32+ chars)
- [ ] Configure AWS SES (email)
- [ ] Configure MSG91 (SMS)
- [ ] Configure Gupshup (WhatsApp)
- [ ] Set up SSL certificates
- [ ] Configure Nginx/load balancer
- [ ] Set up monitoring (optional)
- [ ] Configure log aggregation (optional)

---

## 🔐 **Security Configuration**

### **Required Secrets**

⚠️ **NEVER commit these to Git:**

```bash
# .env (local only)
JWT_SECRET=<generate-strong-32-char-secret>
JWT_REFRESH_SECRET=<generate-different-32-char-secret>
AWS_ACCESS_KEY_ID=<your-aws-key>
AWS_SECRET_ACCESS_KEY=<your-aws-secret>
MSG91_AUTH_KEY=<your-msg91-key>
GUPSHUP_API_KEY=<your-gupshup-key>
DATABASE_URL=<production-database-url>
```

### **Generate Secrets**

```bash
# Generate random JWT secrets
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 🎯 **Quick Reference**

### **View All Configuration**

```bash
# Seed data
ls packages/database/seed-data/

# Environment
cat .env

# Database schema
cat packages/database/prisma/schema.prisma

# Rate limits (in database)
psql -d viziqo -c "SELECT key, limit, ttl FROM \"RateLimitConfig\";"

# Logs
tail -f apps/api/logs/combined-*.log
```

### **Common Tasks**

```bash
# Update rate limit
curl -X PUT localhost:4000/api/v1/admin/rate-limits/TEST_EMAIL \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN" \
  -d '{"limit":20,"ttl":60000}'

# View email templates
curl localhost:4000/api/v1/templates/system/all

# Check database
docker exec -it postgres psql -U viziqo -d viziqo

# Check Redis
docker exec -it redis redis-cli
```

---

## 📚 **Complete Documentation Index**

### **Core Documentation**
| Document | Location | Purpose |
|----------|----------|---------|
| **Seed Data Guide** | `packages/database/seed-data/README.md` | How to feed all seed data |
| **Database Guide** | `packages/database/README.md` | Database setup & management |
| **Rate Limiting** | `docs/RATE-LIMITING-DATABASE-DRIVEN.md` | Database-driven rate limits |
| **Logging System** | `apps/api/src/common/logger/README.md` | Winston logging guide |
| **Project Status** | `Specs/viziqo_project_status.md` | Development progress |

### **Technical Guides**
| Document | Location | Purpose |
|----------|----------|---------|
| **Email Templates** | `docs/EMAIL-TEMPLATE-BEST-PRACTICES-REVIEW.md` | Email system review |
| **User-Based Rate Limiting** | `docs/RATE-LIMITING-USER-BASED.md` | Per-user limits |
| **Winston Logging** | `docs/WINSTON-LOGGING-COMPLETE.md` | Logging implementation |
| **Deployment** | `docs/DEPLOYMENT.md` | Production deployment |

### **Migration Guides**
| Document | Location | Purpose |
|----------|----------|---------|
| **PostgreSQL Migration** | `docs/MONGODB-TO-POSTGRESQL-MIGRATION-COMPLETE.md` | Database migration |
| **Package Updates** | `docs/PACKAGE-UPDATES-COMPLETE.md` | Dependency updates |

---

## 🆘 **Need Help?**

### **Configuration Issues**
1. Check this file first
2. Review `packages/database/seed-data/README.md`
3. Check specific documentation in `docs/`
4. Review environment variables in `.env.example`

### **Common Problems**
- **Database connection failed:** Check `DATABASE_URL` in `.env`
- **Redis connection failed:** Check if `docker-compose up -d` ran successfully
- **Migrations failing:** Run `pnpm db:reset` (⚠️ deletes data!)
- **Templates not loading:** Check if `email-templates.json` exists
- **Rate limits not working:** Run `seed-rate-limits.sql` seed file

---

**This is your one-stop reference for all VIZIQO configuration! 🎯**

**Last Updated:** 10 December 2025  
**Maintained By:** Development Team

