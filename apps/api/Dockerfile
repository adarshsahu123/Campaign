# Multi-stage build for production
FROM node:24-alpine AS base

# Enable Corepack (recommended way to manage pnpm)
# Corepack reads packageManager from package.json automatically
RUN corepack enable

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files (including package structure for workspace)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/database/package.json ./packages/database/
COPY packages/config/package.json ./packages/config/
COPY packages/shared/package.json ./packages/shared/

# Copy schema so prisma can be found during install
COPY packages/database/prisma ./packages/database/prisma

# Prepare pnpm version from package.json (packageManager field)
# This ensures the exact version specified in package.json is used
RUN corepack prepare pnpm@9.14.2 --activate

# Install dependencies with BuildKit cache mount for faster rebuilds
# pnpm store location: ~/.local/share/pnpm/store (default)
# Include dev dependencies for prisma CLI
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Build stage
FROM base AS builder
WORKDIR /app

# Prepare pnpm (Corepack is already enabled in base)
RUN corepack prepare pnpm@9.14.2 --activate

# Copy dependencies from deps stage (cached layer - only rebuilds if package.json changes)
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=deps /app/pnpm-workspace.yaml ./pnpm-workspace.yaml

# Copy source code (exclude node_modules via .dockerignore or selective copy)
# pnpm hoists all dependencies to root node_modules, so packages don't need their own node_modules
COPY apps ./apps
COPY packages ./packages

# Generate Prisma client
# Run from root with pnpm to ensure workspace context
RUN pnpm --filter @viziqo/database run db:generate

# Build the application using pnpm
RUN pnpm --filter @viziqo/api build

# Production stage
FROM base AS runner
WORKDIR /app

# Install wget for healthcheck (smaller than curl)
RUN apk add --no-cache wget

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs

# Copy built application
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/packages ./packages
COPY --from=builder --chown=nestjs:nodejs /app/package.json ./

USER nestjs

EXPOSE 4000

# Health check using wget (no curl dependency needed)
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/health/live || exit 1

CMD ["node", "dist/main.js"]

