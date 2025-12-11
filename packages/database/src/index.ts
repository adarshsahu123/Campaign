// ===========================================
// Database Client Export - MongoDB (Prisma 6)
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

// Helper to convert string to ObjectId format for MongoDB
export function toObjectId(id: string): string {
  return id;
}

// Helper to check if string is valid ObjectId
export function isValidObjectId(id: string): boolean {
  return /^[a-fA-F0-9]{24}$/.test(id);
}

export { prisma as db };

