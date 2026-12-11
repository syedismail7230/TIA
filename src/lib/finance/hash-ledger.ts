import crypto from 'crypto';
import prisma from '@/lib/db/prisma';

export interface CreatorHashEntryRecord {
  id: string;
  userId: string;
  delta: number;
  kind: 'CREDIT' | 'DEBIT' | string;
  source: 'WELCOME_BONUS' | 'PURCHASE' | 'CAMPAIGN_APPLY' | 'ADMIN_GRANT' | string;
  title: string;
  subtitle: string | null;
  amountRupees: number;
  referenceId: string;
  createdAt: Date;
}

export interface CreatorHashSummary {
  availableHashes: number;
  totalCredited: number;
  totalUtilized: number;
  entries: CreatorHashEntryRecord[];
}

export function getHashPackPricing(qty: number) {
  const safeQty = Math.max(1, Math.min(500, Math.round(qty)));
  const baseUnitRate = 99;
  const baseTotal = safeQty * baseUnitRate;
  let discountPct = 0;
  if (safeQty >= 50) discountPct = 0.35;
  else if (safeQty >= 25) discountPct = 0.25;
  else if (safeQty >= 10) discountPct = 0.15;
  else if (safeQty >= 5) discountPct = 0.1;

  const discountAmount = Math.round(baseTotal * discountPct);
  const finalAmount = baseTotal - discountAmount;
  return {
    qty: safeQty,
    baseTotal,
    discountPct: Math.round(discountPct * 100),
    discountAmount,
    finalAmount,
  };
}

async function insertHashEntryIdempotent(entry: {
  userId: string;
  delta: number;
  kind: 'CREDIT' | 'DEBIT';
  source: string;
  title: string;
  subtitle?: string | null;
  amountRupees?: number;
  referenceId: string;
  createdAt?: Date;
}): Promise<void> {
  const id = crypto.randomUUID();
  const createdAt = entry.createdAt || new Date();
  const amountRupees = Math.max(0, Math.round(entry.amountRupees || 0));

  await prisma.$executeRaw`
    INSERT INTO "CreatorHashEntry" (
      "id", "userId", "delta", "kind", "source", "title", "subtitle", "amountRupees", "referenceId", "createdAt"
    ) VALUES (
      ${id}, ${entry.userId}, ${entry.delta}, ${entry.kind}, ${entry.source}, ${entry.title}, ${entry.subtitle ?? null}, ${amountRupees}, ${entry.referenceId}, ${createdAt}
    )
    ON CONFLICT ("referenceId") DO NOTHING
  `;
}

async function listUserHashEntries(userId: string): Promise<CreatorHashEntryRecord[]> {
  const rows: any[] = await prisma.$queryRaw`
    SELECT "id", "userId", "delta", "kind", "source", "title", "subtitle", "amountRupees", "referenceId", "createdAt"
    FROM "CreatorHashEntry"
    WHERE "userId" = ${userId}
    ORDER BY "createdAt" DESC
  `;
  return rows.map((r) => ({
    ...r,
    delta: Number(r.delta),
    amountRupees: Number(r.amountRupees || 0),
    createdAt: new Date(r.createdAt),
  }));
}

export async function ensureCreatorHashLedgerInitialized(userId: string): Promise<void> {
  if (!userId) return;

  let creatorCreatedAt: Date | null = null;
  try {
    const creator = await prisma.creator.findFirst({
      where: { userId },
      select: { createdAt: true },
    });
    if (creator?.createdAt) {
      creatorCreatedAt = new Date(creator.createdAt);
    }
  } catch {}

  // 1. Grant 1 complimentary starter Free Welcome Hash idempotently
  await insertHashEntryIdempotent({
    userId,
    delta: 1,
    kind: 'CREDIT',
    source: 'WELCOME_BONUS',
    title: 'Free Welcome Hash Credit',
    subtitle: 'Starter Bonus',
    amountRupees: 0,
    referenceId: `welcome-${userId}`,
    createdAt: creatorCreatedAt || new Date(),
  });

  // 2. Backfill any prior campaign pitches created before hash ledger was added
  try {
    const threads: Array<{ id: string; campaignTitle: string; brandName: string; createdAt: Date }> =
      await prisma.$queryRaw`
        SELECT "id", "campaignTitle", "brandName", "createdAt"
        FROM "CreatorCollabThread"
        WHERE "userId" = ${userId}
      `;
    for (const th of threads) {
      await insertHashEntryIdempotent({
        userId,
        delta: -1,
        kind: 'DEBIT',
        source: 'CAMPAIGN_APPLY',
        title: 'Campaign Pitch Applied',
        subtitle: th.campaignTitle,
        amountRupees: 0,
        referenceId: `collab-${th.id}`,
        createdAt: new Date(th.createdAt),
      });
    }
  } catch {}
}

export async function getCreatorHashSummary(userId: string): Promise<CreatorHashSummary> {
  // Fast path: 1 indexed SELECT when welcome bonus has already been initialized
  let entries = await listUserHashEntries(userId);
  if (!entries.some((e) => e.source === 'WELCOME_BONUS')) {
    await ensureCreatorHashLedgerInitialized(userId);
    entries = await listUserHashEntries(userId);
  }

  let totalCredited = 0;
  let totalUtilized = 0;
  for (const e of entries) {
    if (e.delta > 0) totalCredited += e.delta;
    else if (e.delta < 0) totalUtilized += Math.abs(e.delta);
  }

  return {
    availableHashes: Math.max(0, totalCredited - totalUtilized),
    totalCredited,
    totalUtilized,
    entries,
  };
}

export async function creditPurchasedHashes(input: {
  userId: string;
  hashCount: number;
  amountRupees: number;
  paymentId: string;
  title?: string;
  subtitle?: string;
}): Promise<CreatorHashSummary> {
  const safeCount = Math.max(1, Math.round(input.hashCount));
  await ensureCreatorHashLedgerInitialized(input.userId);
  await insertHashEntryIdempotent({
    userId: input.userId,
    delta: safeCount,
    kind: 'CREDIT',
    source: 'PURCHASE',
    title: input.title || 'Application Hashes Top-up',
    subtitle: input.subtitle || `+${safeCount} ${safeCount === 1 ? 'Hash' : 'Hashes'}`,
    amountRupees: input.amountRupees,
    referenceId: `rzp-hash-${input.paymentId}`,
  });
  return await getCreatorHashSummary(input.userId);
}

export async function debitCampaignApplicationHash(input: {
  userId: string;
  threadId: string;
  campaignTitle: string;
}): Promise<CreatorHashSummary> {
  await ensureCreatorHashLedgerInitialized(input.userId);
  await insertHashEntryIdempotent({
    userId: input.userId,
    delta: -1,
    kind: 'DEBIT',
    source: 'CAMPAIGN_APPLY',
    title: 'Campaign Pitch Applied',
    subtitle: input.campaignTitle,
    amountRupees: 0,
    referenceId: `collab-${input.threadId}`,
  });
  return await getCreatorHashSummary(input.userId);
}
