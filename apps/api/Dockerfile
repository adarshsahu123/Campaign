# ============================================
# Multi-Stage Production Dockerfile
# ============================================
# Stage 1: Dependencies - Install all dependencies
# Stage 2: Builder - Build the application
# Stage 3: Production - Minimal runtime image
# ============================================

# ============================================
# Stage 1: Dependencies
# ============================================
FROM node:24-alpine AS dependencies

# Install system dependencies
RUN apk add --no-cache libc6-compat

# Enable pnpm
RUN corepack enable
RUN corepack prepare pnpm@9.14.2 --activate

WORKDIR /app

# Copy package files for dependency installation
# Copying only package files first enables Docker layer caching
# Dependencies will only reinstall if these files change
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY packages/database/package.json ./packages/database/
COPY packages/database/prisma ./packages/database/prisma
COPY packages/config/package.json ./packages/config/
COPY packages/shared/package.json ./packages/shared/

# Install ALL dependencies (including devDependencies needed for build)
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Generate Prisma Client directly (without turbo)
WORKDIR /app/packages/database
RUN pnpm prisma generate
WORKDIR /app

# ============================================
# Stage 2: Builder
# ============================================
FROM node:24-alpine AS builder

# Install system dependencies
RUN apk add --no-cache libc6-compat

# Enable pnpm
RUN corepack enable
RUN corepack prepare pnpm@9.14.2 --activate

WORKDIR /app

# Copy installed dependencies and generated Prisma client from previous stage
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/package.json ./package.json
COPY --from=dependencies /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=dependencies /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=dependencies /app/.npmrc ./.npmrc

# Copy ALL workspace packages source code from build context
COPY packages ./packages

# Copy API source code
COPY apps/api ./apps/api
COPY turbo.json* ./

# Reinstall to recreate workspace symlinks (fast, uses cache)
# This fixes the workspace:* links after copying packages
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# Build the application (workspace symlinks are now fixed)
RUN pnpm --filter @viziqo/api build

# ============================================
# Stage 3: Production Runtime
# ============================================
FROM node:24-alpine AS production

# Install system dependencies (wget for healthcheck)
RUN apk add --no-cache wget libc6-compat

# Enable pnpm (needed for workspace resolution)
RUN corepack enable
RUN corepack prepare pnpm@9.14.2 --activate

WORKDIR /app

# Set production environment
ENV NODE_ENV=production

# Copy workspace configuration
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

# Copy package.json files for workspace structure
COPY apps/api/package.json ./apps/api/
COPY packages/database/package.json ./packages/database/
COPY packages/config/package.json ./packages/config/
COPY packages/shared/package.json ./packages/shared/

# Copy built application from builder stage
COPY --from=builder /app/apps/api/dist ./apps/api/dist

# Copy workspace packages source (TypeScript files)
COPY --from=builder /app/packages/config ./packages/config
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/packages/database/src ./packages/database/src
COPY --from=builder /app/packages/database/package.json ./packages/database/
COPY --from=builder /app/packages/database/prisma ./packages/database/prisma

# Install ONLY production dependencies (excludes devDependencies like prisma CLI)
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --prod --frozen-lockfile

# Copy generated Prisma client from builder (in node_modules)
# This avoids needing prisma CLI in production
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nestjs && \
    chown -R nestjs:nodejs /app

USER nestjs

EXPOSE 4000

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/health/live || exit 1

# Start the application
CMD ["node", "apps/api/dist/main.js"]
