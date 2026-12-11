import { PrismaClient } from '@prisma/client';

const rawUrl = process.env.DATABASE_URL || process.env.DIRECT_URL;

if (!rawUrl) {
  console.warn('WARNING: DATABASE_URL is not set in environment variables. Database operations will fail.');
}

const dbUrl = rawUrl || '';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const cachedPrisma = globalForPrisma.prisma;
const hasLatestDelegates = Boolean(
  cachedPrisma &&
    (cachedPrisma as any).creatorBankAccount &&
    (cachedPrisma as any).creatorCollabThread,
);

if (cachedPrisma && !hasLatestDelegates) {
  cachedPrisma.$disconnect().catch(() => {});
}

export const prisma =
  (hasLatestDelegates ? cachedPrisma : undefined) ??
  new PrismaClient({
    datasources: {
      db: {
        url: dbUrl,
      },
    },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

// Reuse PrismaClient across hot-reloads in dev AND warm serverless invocations in production
globalForPrisma.prisma = prisma;
export default prisma;
