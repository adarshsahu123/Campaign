# 📁 Environment File Location Guide

**Single source of truth - no duplication**

---

## ✅ Best Practice: Single `.env.production` at Root

**Location**: **Root level** (same directory as `docker-compose.yml`)

```
Campaign/                          ← Turborepo root
├── .env.production               ← ✅ SINGLE SOURCE OF TRUTH
├── docker-compose.free-prod.yml  ← Loads from .env.production
├── apps/
│   └── api/
└── packages/
```

---

## 🎯 How It Works (No Duplication)

### 1. Single File: `.env.production` (Root)

```bash
# .env.production (root level)
DATABASE_URL="postgresql://..."
REDIS_PASSWORD=your-password
JWT_SECRET=your-secret
JWT_REFRESH_SECRET=your-refresh-secret
SENDGRID_API_KEY=your-key
# ... all variables here
```

### 2. Docker Compose Loads It Once

```yaml
# docker-compose.free-prod.yml
services:
  api:
    env_file:
      - .env.production  # ✅ Loads ALL variables from here
    environment:
      # Only fixed values that don't change
      - NODE_ENV=production
      - PORT=4000
      - REDIS_HOST=redis  # Fixed in Docker network
      - REDIS_PORT=6379   # Fixed standard port
```

**Result**: All variables from `.env.production` are loaded into the container as environment variables.

### 3. NestJS Reads from `process.env`

```typescript
// apps/api/src/app.module.ts
ConfigModule.forRoot({
  envFilePath: [
    '.env.production',  // Checked but process.env takes precedence
    // ... other files
  ],
})
```

**Result**: NestJS reads from `process.env` (which Docker populated). File reading is a fallback for local dev.

---

## 📊 Variable Flow

```
.env.production (root)
    ↓
Docker Compose (env_file)
    ↓
Container process.env
    ↓
NestJS ConfigModule (reads from process.env)
```

**No duplication** - variables defined once in `.env.production`!

---

## 🔄 Development vs Production

### Production (Docker)
- ✅ `.env.production` at root
- ✅ Docker Compose loads it via `env_file`
- ✅ Container gets all variables
- ✅ NestJS reads from `process.env`

### Development (Local)
- ✅ `apps/api/.env` or `/.env` for defaults
- ✅ `apps/api/.env.local` or `/.env.local` for overrides (gitignored)
- ✅ NestJS reads from files (process.env takes precedence if set)

---

## 📝 Complete `.env.production` Example

Create at: `Campaign/.env.production`

```bash
# Database (RDS)
DATABASE_URL="postgresql://viziqo_admin:password@viziqo-db-beta.xxxxx.us-east-1.rds.amazonaws.com:5432/viziqo?schema=viziqo"

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-strong-redis-password-here

# JWT Secrets
JWT_SECRET=your-super-secret-jwt-key-min-32-chars-change-in-production
JWT_REFRESH_SECRET=your-refresh-secret-min-32-chars-change-in-production

# Email Provider
SENDGRID_API_KEY=your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com

# WhatsApp (optional)
META_ACCESS_TOKEN=your-meta-token

# App URLs
WEB_URL=https://yourdomain.com
API_URL=http://YOUR_EC2_PUBLIC_IP:4000
```

**That's it!** All variables in one place, no duplication.

---

## ❌ What NOT to Do (Avoid Duplication)

### ❌ Don't duplicate in docker-compose:

```yaml
# ❌ BAD - Duplication
services:
  api:
    env_file:
      - .env.production
    environment:
      - DATABASE_URL=${DATABASE_URL}  # ❌ Already in .env.production
      - JWT_SECRET=${JWT_SECRET}      # ❌ Already in .env.production
      - REDIS_PASSWORD=${REDIS_PASSWORD}  # ❌ Already in .env.production
```

### ✅ Do this instead:

```yaml
# ✅ GOOD - No duplication
services:
  api:
    env_file:
      - .env.production  # All variables loaded from here
    environment:
      # Only fixed values
      - NODE_ENV=production
      - PORT=4000
      - REDIS_HOST=redis
```

---

## 🔒 Security

1. **Never commit `.env.production`** to git (already in `.gitignore`)
2. **Create on EC2 manually:**
   ```bash
   ssh -i your-key.pem ec2-user@YOUR_EC2_IP
   nano ~/viziqo/.env.production
   # Paste your variables
   ```

---

## ✅ Summary

| Aspect | Solution |
|--------|----------|
| **File Location** | `/.env.production` (root) |
| **Docker Compose** | `env_file: .env.production` |
| **Variables** | Defined once in `.env.production` |
| **Duplication** | ❌ None - single source of truth |
| **NestJS** | Reads from `process.env` (populated by Docker) |

**Result**: One file, no duplication, works everywhere! 🎉

---

**See also:**
- [`AWS-FREE-TIER-SETUP.md`](./AWS-FREE-TIER-SETUP.md) - Complete setup guide
