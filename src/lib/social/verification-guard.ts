import prisma from '@/lib/db/prisma';

/**
 * Checks whether a creator user has at least one connected & verified
 * social media account (Bio Verified or OAuth Verified with connectionStatus = 'CONNECTED').
 */
export async function hasVerifiedConnectedSocialAccount(userId: string): Promise<boolean> {
  if (!userId) return false;

  const creator = await prisma.creator.findFirst({
    where: { userId },
    select: {
      socialAccounts: {
        where: {
          connectionStatus: 'CONNECTED',
        },
        select: { id: true },
        take: 1,
      },
    },
  });

  return Boolean(creator?.socialAccounts && creator.socialAccounts.length > 0);
}
