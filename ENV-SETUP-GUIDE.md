# 🔧 Environment Setup Guide

This guide helps you create the necessary `.env` files for VIZIQO.

## 📁 Required `.env` Files

You need to create these files (they are gitignored for security):

1. `apps/api/.env` - API server configuration
2. `apps/web/.env.local` - Web app configuration (Next.js)
3. `packages/database/.env` - Database configuration

---

## 📝 Step 1: Create `apps/api/.env`

Create `apps/api/.env` with this content:

```env
# ===========================================
# Database (PostgreSQL)
# ===========================================
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"

# ===========================================
# Redis (for queues & caching)
# ===========================================
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# ===========================================
# JWT Authentication
# ===========================================
# Generate strong secrets: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars
JWT_REFRESH_SECRET=your-refresh-secret-change-in-production-min-32-chars
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# ===========================================
# Application URLs
# ===========================================
NODE_ENV=development
PORT=4000
API_URL=http://localhost:4000
WEB_URL=http://localhost:3000
APP_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000

# ===========================================
# Email Provider (SendGrid - Recommended)
# ===========================================
EMAIL_PROVIDER=sendgrid
SENDGRID_API_KEY=SG.your-sendgrid-api-key-here
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
SENDGRID_FROM_NAME=VIZIQO

# ===========================================
# Rate Limiting
# ===========================================
THROTTLE_TTL=60
THROTTLE_LIMIT=100

# ===========================================
# Logging
# ===========================================
LOG_LEVEL=debug

# ===========================================
# Webhook Security (Production)
# ===========================================
# Set to 'true' ONLY in development - NEVER in production
ALLOW_UNVERIFIED_WEBHOOKS=false
```

**Optional variables** (uncomment if needed):

```env
# AWS SES (Alternative email provider)
# EMAIL_PROVIDER=ses
# AWS_REGION=us-east-1
# AWS_ACCESS_KEY_ID=your-aws-access-key-id
# AWS_SECRET_ACCESS_KEY=your-aws-secret-access-key
# AWS_SES_FROM_EMAIL=noreply@yourdomain.com

# SMS Provider (MSG91)
# MSG91_AUTH_KEY=your-msg91-auth-key
# MSG91_SENDER_ID=your-sender-id

# WhatsApp Provider (Meta Business API)
# META_WHATSAPP_APP_ID=your-app-id
# META_WHATSAPP_APP_SECRET=your-app-secret
# META_WHATSAPP_ACCESS_TOKEN=your-access-token
# META_WHATSAPP_PHONE_NUMBER_ID=your-phone-number-id
# META_WHATSAPP_VERIFY_TOKEN=your-verify-token

# Payment Gateways
# RAZORPAY_KEY_ID=your-razorpay-key-id
# RAZORPAY_KEY_SECRET=your-razorpay-key-secret
# RAZORPAY_WEBHOOK_SECRET=your-razorpay-webhook-secret
# STRIPE_PUBLISHABLE_KEY=your-stripe-publishable-key
# STRIPE_SECRET_KEY=your-stripe-secret-key
# STRIPE_WEBHOOK_SECRET=your-stripe-webhook-secret

# AWS S3 (for file uploads)
# AWS_REGION=us-east-1
# AWS_ACCESS_KEY_ID=your-aws-access-key-id
# AWS_SECRET_ACCESS_KEY=your-aws-secret-access-key
# AWS_S3_BUCKET=your-s3-bucket-name

# OAuth Providers
# GOOGLE_CLIENT_ID=your-google-client-id
# GOOGLE_CLIENT_SECRET=your-google-client-secret
# LINKEDIN_CLIENT_ID=your-linkedin-client-id
# LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret

# Sentry Error Tracking
# SENTRY_DSN=your-sentry-dsn
# SENTRY_ENVIRONMENT=development
```

---

## 📝 Step 2: Create `apps/web/.env.local`

Create `apps/web/.env.local` with this content:

```env
# ===========================================
# API Configuration
# ===========================================
NEXT_PUBLIC_API_URL=http://localhost:4000

# ===========================================
# Application URLs
# ===========================================
NEXT_PUBLIC_APP_URL=http://localhost:3000

# ===========================================
# Optional: Sentry Error Tracking
# ===========================================
# NEXT_PUBLIC_SENTRY_DSN=your-sentry-dsn
# SENTRY_AUTH_TOKEN=your-sentry-auth-token
# SENTRY_ORG=your-sentry-org
# SENTRY_PROJECT=your-sentry-project

# ===========================================
# Optional: Payment Gateways (Frontend)
# ===========================================
# NEXT_PUBLIC_RAZORPAY_KEY_ID=your-razorpay-key-id
# NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your-stripe-publishable-key
```

---

## 📝 Step 3: Create `packages/database/.env`

Create `packages/database/.env` with this content:

```env
# ===========================================
# Database (PostgreSQL)
# ===========================================
# For local development with Docker:
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"

# For production, use connection pooling:
# DATABASE_URL="postgresql://user:password@host:5432/viziqo?schema=public&connection_limit=20&pool_timeout=30"
```

---

## 🚀 Quick Setup Scripts

### Option 1: Use Setup Scripts (Recommended)

**Windows (PowerShell):**
```powershell
.\setup-postgres.ps1
```

**Linux/Mac:**
```bash
chmod +x setup-postgres.sh
./setup-postgres.sh
```

These scripts will create the `.env` files automatically.

### Option 2: Manual Setup

1. Copy the content above into the respective files
2. Update the values (especially JWT secrets and API keys)
3. Generate JWT secrets:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

---

## ✅ Verification

After creating the files, verify they exist:

```bash
# Check API .env
ls apps/api/.env

# Check Web .env.local
ls apps/web/.env.local

# Check Database .env
ls packages/database/.env
```

---

## 🔐 Security Notes

1. **Never commit `.env` files to Git** - They are already in `.gitignore`
2. **Generate strong JWT secrets** - Use the command above or a password generator
3. **Use different secrets for production** - Never use development secrets in production
4. **Rotate secrets regularly** - Especially if they are exposed or compromised

---

## 📚 Next Steps

After setting up environment variables:

1. Start Docker services: `docker-compose up -d`
2. Generate Prisma client: `pnpm db:generate`
3. Run migrations: `pnpm db:migrate:deploy`
4. Start development: `pnpm dev`

For more details, see [GETTING-STARTED.md](./GETTING-STARTED.md)

