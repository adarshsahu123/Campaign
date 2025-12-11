# Environment Variables Configuration Guide

_Last updated: 11 Dec 2025_

Quick reference for all VIZIQO environment variables.

---

## 📋 **Required Variables**

```env
# Database (REQUIRED)
DATABASE_URL="mongodb://localhost:27017/viziqo"

# JWT Auth (REQUIRED)
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_REFRESH_SECRET="your-refresh-secret-change-in-production"

# Email Provider (REQUIRED)
EMAIL_PROVIDER="sendgrid"  # Options: "sendgrid" | "ses"
SENDGRID_API_KEY="SG.your-api-key-here"
SENDGRID_FROM_EMAIL="noreply@yourdomain.com"

# URLs (REQUIRED)
WEB_URL="http://localhost:3000"
API_URL="http://localhost:4000"
```

---

## 🌐 **Full Configuration Template**

Copy this to your `.env` file:

```env
# ==============================================
# VIZIQO - Environment Variables
# ==============================================

# Database
DATABASE_URL="mongodb://localhost:27017/viziqo"

# Redis (for queues)
REDIS_HOST="localhost"
REDIS_PORT=6379
REDIS_PASSWORD=""

# API
PORT=4000
NODE_ENV="development"
WEB_URL="http://localhost:3000"
API_URL="http://localhost:4000"

# JWT
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="15m"
JWT_REFRESH_SECRET="your-super-secret-refresh-key"
JWT_REFRESH_EXPIRES_IN="7d"

# Email Provider
EMAIL_PROVIDER="sendgrid"
SENDGRID_API_KEY="SG.your-key-here"
SENDGRID_FROM_EMAIL="noreply@yourdomain.com"
SENDGRID_FROM_NAME="VIZIQO"

# CORS
CORS_ORIGINS="http://localhost:3000"

# Logging
LOG_LEVEL="info"
LOG_FILE_PATH="./logs"

# Rate Limiting
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100

# Webhooks
WEBHOOK_SECRET="your-webhook-secret"
```

---

## 🔧 **Provider-Specific Configuration**

### **Using SendGrid (Recommended)**

```env
EMAIL_PROVIDER="sendgrid"
SENDGRID_API_KEY="SG.your-api-key-here"
SENDGRID_FROM_EMAIL="noreply@yourdomain.com"
SENDGRID_FROM_NAME="VIZIQO"
```

**How to Get SendGrid API Key:**
1. Sign up: https://signup.sendgrid.com/
2. Go to: Settings → API Keys
3. Create API Key with "Full Access"
4. Copy key (starts with `SG.`)

---

### **Using AWS SES (Alternative)**

```env
EMAIL_PROVIDER="ses"
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="your-aws-access-key"
AWS_SECRET_ACCESS_KEY="your-aws-secret-key"
AWS_SES_FROM_EMAIL="noreply@yourdomain.com"
AWS_SES_FROM_NAME="VIZIQO"
AWS_SNS_TOPIC_ARN="arn:aws:sns:region:account:topic"
```

**Note:** Requires AWS SES production access approval (may take weeks).

---

## 🚀 **Quick Start**

### **Development Setup (5 minutes)**

1. **Create `.env` file:**
```bash
cp .env.example .env  # If example exists
# Or create manually using template above
```

2. **Update required values:**
```env
DATABASE_URL="mongodb://localhost:27017/viziqo"
JWT_SECRET="change-this-to-random-string"
JWT_REFRESH_SECRET="change-this-to-another-random-string"
EMAIL_PROVIDER="sendgrid"
SENDGRID_API_KEY="your-key-after-sendgrid-signup"
SENDGRID_FROM_EMAIL="your-email@example.com"
```

3. **Start development:**
```bash
pnpm dev
```

---

### **Production Setup**

**Required Changes:**
```env
NODE_ENV="production"
WEB_URL="https://yourdomain.com"
API_URL="https://api.yourdomain.com"
DATABASE_URL="mongodb+srv://user:pass@cluster.mongodb.net/viziqo"
REDIS_PASSWORD="strong-redis-password"
JWT_SECRET="very-long-random-string-production"
JWT_REFRESH_SECRET="another-very-long-random-string"
```

**Security Checklist:**
- ✅ Use strong, unique secrets (>32 characters)
- ✅ Never commit `.env` to Git
- ✅ Use environment-specific configs
- ✅ Enable HTTPS URLs only
- ✅ Rotate secrets regularly

---

## 🔍 **Troubleshooting**

### **Error: "SendGrid API key not configured"**
- Check `SENDGRID_API_KEY` is set in `.env`
- Verify key starts with `SG.`
- Ensure no extra spaces in key
- Restart API server after changes

### **Error: "MongoDB connection failed"**
- Check `DATABASE_URL` format
- Verify MongoDB is running
- Test connection: `mongosh <DATABASE_URL>`

### **Error: "Redis connection failed"**
- Check Redis is running: `redis-cli ping`
- Verify `REDIS_HOST` and `REDIS_PORT`
- Check `REDIS_PASSWORD` if set

---

## 📝 **Environment Variable Priorities**

1. **System Environment Variables** (highest priority)
2. **`.env` file** (local development)
3. **Default Values** (in code)

---

## 🔒 **Security Best Practices**

### **DO:**
- ✅ Use strong, random secrets (use `openssl rand -hex 32`)
- ✅ Keep `.env` in `.gitignore`
- ✅ Use different secrets per environment
- ✅ Store production secrets in vault (AWS Secrets Manager, etc.)
- ✅ Rotate secrets periodically

### **DON'T:**
- ❌ Commit `.env` to Git
- ❌ Share secrets in plain text
- ❌ Use same secrets across environments
- ❌ Use weak/predictable secrets
- ❌ Store secrets in code

---

## 📚 **Additional Resources**

- **SendGrid Setup:** [docs/SENDGRID-IMPLEMENTATION-COMPLETE.md](./SENDGRID-IMPLEMENTATION-COMPLETE.md)
- **Production Deployment:** [docs/PRODUCTION-DEPLOYMENT-COMPLETE.md](./PRODUCTION-DEPLOYMENT-COMPLETE.md)
- **Main Setup Guide:** [README.md](../README.md)

---

_Keep your secrets safe!_ 🔐

