# VIZIQO Production Deployment Guide

## Overview

VIZIQO is a monorepo using **pnpm workspaces** and **Turborepo**. The workspace packages (`@viziqo/config`, `@viziqo/database`) are **private** and do **NOT** need to be published to npm.

## How Workspace Packages Work

- **`workspace:*` protocol**: pnpm automatically links packages within the monorepo
- **No npm publishing needed**: Packages are resolved locally during build
- **TypeScript compilation**: Happens during app builds (NestJS/Next.js compile everything)

## Production Deployment Options

### Option 1: Docker (Recommended)

Create a multi-stage Dockerfile that builds everything:

```dockerfile
# Dockerfile
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.14.2 --activate

# Install dependencies
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/*/package.json ./packages/*/
RUN pnpm install --frozen-lockfile

# Generate Prisma client
FROM base AS prisma
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY packages/database ./packages/database
RUN pnpm --filter @viziqo/database db:generate

# Build API
FROM base AS api-builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=prisma /app/packages/database ./packages/database
COPY packages/config ./packages/config
COPY apps/api ./apps/api
COPY turbo.json ./
RUN pnpm --filter @viziqo/api build

# Build Web
FROM base AS web-builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=prisma /app/packages/database ./packages/database
COPY packages/config ./packages/config
COPY apps/web ./apps/web
COPY turbo.json ./
RUN pnpm --filter @viziqo/web build

# Production API
FROM base AS api
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=prisma /app/packages/database ./packages/database
COPY --from=api-builder /app/apps/api/dist ./apps/api/dist
COPY --from=api-builder /app/apps/api/package.json ./apps/api/
COPY packages/config ./packages/config
WORKDIR /app/apps/api
CMD ["node", "dist/main.js"]

# Production Web
FROM base AS web
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=web-builder /app/apps/web/.next ./apps/web/.next
COPY --from=web-builder /app/apps/web/public ./apps/web/public
COPY --from=web-builder /app/apps/web/package.json ./apps/web/
COPY packages/config ./packages/config
WORKDIR /app/apps/web
CMD ["pnpm", "start"]
```

### Option 2: Build Locally & Deploy

```bash
# 1. Install dependencies
pnpm install --frozen-lockfile

# 2. Generate Prisma client
pnpm db:generate

# 3. Build everything
pnpm build

# 4. Deploy built artifacts
# - apps/api/dist/ → API server
# - apps/web/.next/ → Next.js build
# - node_modules/ → Dependencies
# - packages/ → Source files (for TypeScript resolution)
```

### Option 3: CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
        with:
          version: 9.14.2
      - uses: actions/setup-node@v3
        with:
          node-version: 22
          cache: 'pnpm'
      
      - run: pnpm install --frozen-lockfile
      - run: pnpm db:generate
      - run: pnpm build
      
      # Deploy to your hosting (Vercel, Railway, etc.)
```

## Production Build Steps

### 1. Prerequisites
```bash
# Ensure you have:
- Node.js 22+
- pnpm 9.14.2+
- MongoDB connection string
- Redis (for queues)
- Environment variables configured
```

### 2. Build Process
```bash
# From project root
pnpm install --frozen-lockfile  # Install all dependencies
pnpm db:generate                 # Generate Prisma client
pnpm build                       # Build all apps (Turborepo handles order)
```

### 3. What Gets Built

**API (`apps/api`):**
- TypeScript → JavaScript in `dist/`
- Packages are compiled inline (no separate build needed)

**Web (`apps/web`):**
- Next.js build in `.next/`
- Static assets optimized
- Packages are compiled inline

**Packages:**
- `@viziqo/config`: TypeScript source used directly (compiled by apps)
- `@viziqo/database`: Prisma client generated in `node_modules/.prisma/`

## Environment Variables for Production

### API (`apps/api/.env`)
```env
# Database
DATABASE_URL="postgresql://user:password@host:5432/viziqo?schema=public"

# JWT
JWT_SECRET="your-production-secret-min-32-chars"
JWT_REFRESH_SECRET="your-refresh-secret-min-32-chars"
JWT_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# Redis
REDIS_HOST=your-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password

# AWS SES
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_SES_FROM_EMAIL=...
AWS_SES_FROM_NAME=...

# MSG91
MSG91_AUTH_KEY=...
MSG91_SENDER_ID=...

# Gupshup
GUPSHUP_API_KEY=...
GUPSHUP_APP_NAME=...

# App
NODE_ENV=production
APP_URL=https://yourdomain.com
API_URL=https://api.yourdomain.com
PORT=4000
```

### Web (`apps/web/.env.local`)
```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

## Deployment Platforms

### 🆓 AWS Free Tier (Recommended for Beta) ⭐

**Completely FREE for 12+ months!**

- **EC2 + RDS**: $0/month (free tier)
- **Setup Time**: 1-2 hours
- **Best For**: Beta launch, staying on AWS ecosystem
- **Guide**: See [`AWS-FREE-TIER-SETUP.md`](./AWS-FREE-TIER-SETUP.md)

**Cost**: $0/month for 12 months, then ~$22.30/month (covered by $100 credits for 4.5 more months)

---

### Vercel (Frontend)
- Connect GitHub repo
- Root directory: `apps/web`
- Build command: `cd ../.. && pnpm install && pnpm db:generate && pnpm --filter @viziqo/web build`
- Output directory: `apps/web/.next`

### Railway / Render (Backend)
- Connect GitHub repo
- Root directory: `apps/api`
- Build command: `cd ../.. && pnpm install && pnpm db:generate && pnpm --filter @viziqo/api build`
- Start command: `node dist/main.js`

### AWS EKS (Production Scale)
- For production with paying customers
- See [`AWS-EKS-QUICK-START.md`](./AWS-EKS-QUICK-START.md)
- **Cost**: ~$16-31/month (even with free tier)

### Docker Compose (Full Stack)
```yaml
version: '3.8'
services:
  api:
    build:
      context: .
      dockerfile: Dockerfile
      target: api
    ports:
      - "4000:4000"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - REDIS_HOST=redis
      # ... other env vars
  
  web:
    build:
      context: .
      dockerfile: Dockerfile
      target: web
    ports:
      - "3000:3000"
    environment:
      - NEXT_PUBLIC_API_URL=http://api:4000
  
  redis:
    image: redis:alpine
    ports:
      - "6379:6379"
```

## Important Notes

1. **No Package Publishing Required**: Workspace packages are linked automatically
2. **Prisma Client**: Must be generated before building (`pnpm db:generate`)
3. **TypeScript**: Compiled during app builds (no separate package builds needed)
4. **Dependencies**: All `node_modules` must be available (pnpm handles workspace linking)
5. **Environment Variables**: Must be set in production environment

## Build Optimization

For better production builds, you can add build scripts to packages (optional):

```json
// packages/config/package.json
{
  "scripts": {
    "build": "tsc",
    "build:watch": "tsc --watch"
  }
}
```

But this is **not required** - NestJS and Next.js will compile TypeScript during their builds.

## Quick Production Checklist

- [ ] Set all environment variables
- [ ] MongoDB connection configured
- [ ] Redis running (for queues)
- [ ] Run `pnpm install --frozen-lockfile`
- [ ] Run `pnpm db:generate`
- [ ] Run `pnpm build`
- [ ] Test API: `pnpm --filter @viziqo/api start`
- [ ] Test Web: `pnpm --filter @viziqo/web start`
- [ ] Deploy to hosting platform

---

**TL;DR**: No publishing needed! Just build the monorepo and deploy. Workspace packages are automatically linked by pnpm.

