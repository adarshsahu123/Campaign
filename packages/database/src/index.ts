// ===========================================
// Database Client Export - PostgreSQL (Prisma 6)
// ===========================================

import type { PrismaClient as PrismaClientType } from '@prisma/client';
import { PrismaClient } from '@prisma/client';

// Re-export everything from Prisma Client
export * from '@prisma/client';
export { PrismaClient };

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientType | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// Helper to convert string to UUID format (PostgreSQL uses UUIDs)
export function toObjectId(id: string): string {
  return id;
}

// Helper to check if string is valid UUID (PostgreSQL uses UUIDs, not ObjectIds)
export function isValidObjectId(id: string): boolean {
  // UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export { prisma as db };

