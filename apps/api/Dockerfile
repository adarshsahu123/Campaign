# Multi-stage build for production
FROM node:24-alpine AS base

# Enable Corepack (recommended way to manage pnpm)
RUN corepack enable

# Install dependencies stage
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy entire monorepo structure for workspace resolution
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/database/package.json ./packages/database/
COPY packages/database/prisma ./packages/database/prisma
COPY packages/config/package.json ./packages/config/
COPY packages/shared/package.json ./packages/shared/

# Prepare pnpm
RUN corepack prepare pnpm@9.14.2 --activate

# Install all dependencies (including devDependencies for prisma)
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Build stage
FROM base AS builder
WORKDIR /app

# Prepare pnpm
RUN corepack prepare pnpm@9.14.2 --activate

# Copy everything from deps stage
COPY --from=deps /app ./

# Copy all source code
COPY apps/api ./apps/api
COPY packages ./packages
COPY turbo.json* ./

# Generate Prisma client
# Use pnpm in the specific package directory where it can find the workspace
WORKDIR /app/packages/database
RUN pnpm prisma generate

# Back to root and build API
WORKDIR /app
RUN pnpm --filter @viziqo/api build

# Production stage
FROM base AS runner
WORKDIR /app

# Install wget for healthcheck
RUN apk add --no-cache wget

# Prepare pnpm
RUN corepack prepare pnpm@9.14.2 --activate

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nestjs

# Copy workspace configuration files (needed for pnpm workspace resolution)
COPY --from=builder --chown=nestjs:nodejs /app/package.json ./
COPY --from=builder --chown=nestjs:nodejs /app/pnpm-workspace.yaml ./
COPY --from=builder --chown=nestjs:nodejs /app/pnpm-lock.yaml ./

# Copy workspace package.json files
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/package.json ./apps/api/
COPY --from=builder --chown=nestjs:nodejs /app/packages/database/package.json ./packages/database/
COPY --from=builder --chown=nestjs:nodejs /app/packages/config/package.json ./packages/config/
COPY --from=builder --chown=nestjs:nodejs /app/packages/shared/package.json ./packages/shared/

# Copy workspace packages (source files and generated Prisma client needed for workspace:* resolution)
# This must be done BEFORE installing dependencies so pnpm can resolve workspace packages
COPY --from=builder --chown=nestjs:nodejs /app/packages ./packages

# Install only production dependencies
# This creates a proper node_modules structure without broken symlinks
# The packages directory is already copied above, so workspace:* dependencies will resolve
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod

# Copy built application (after dependencies are installed)
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./dist

USER nestjs

EXPOSE 4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/health/live || exit 1

CMD ["node", "dist/main.js"]
