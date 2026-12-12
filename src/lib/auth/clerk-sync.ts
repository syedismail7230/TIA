import type { User as ClerkUser } from '@clerk/nextjs/server';
import prisma from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/password';
import { isClerkDefaultAvatar, sanitizeAvatarUrl } from '@/lib/auth/avatar';
import crypto from 'crypto';

const ALLOWED_PUBLIC_ROLES = new Set(['CREATOR', 'BRAND_ADMIN', 'BRAND_USER']);

export function resolveSafeClerkRole(candidate?: unknown): 'CREATOR' | 'BRAND_ADMIN' | 'BRAND_USER' {
  if (typeof candidate === 'string' && ALLOWED_PUBLIC_ROLES.has(candidate)) {
    return candidate as 'CREATOR' | 'BRAND_ADMIN' | 'BRAND_USER';
  }
  return 'CREATOR';
}

export function extractClerkUserRole(clerkUser: ClerkUser, dbRole?: string): string {
  if (dbRole) return dbRole;
  const privateRole = clerkUser.privateMetadata?.role;
  if (typeof privateRole === 'string' && privateRole.length > 0) return privateRole;
  return resolveSafeClerkRole(clerkUser.publicMetadata?.role ?? clerkUser.unsafeMetadata?.role);
}

/**
 * Synchronizes an authenticated Clerk user with relational Prisma User,
 * Creator, and Organization tables so all platform entities remain linked.
 */
export async function syncClerkUserToPrisma(clerkUser: ClerkUser) {
  const primaryEmail =
    clerkUser.primaryEmailAddress?.emailAddress ||
    clerkUser.emailAddresses?.[0]?.emailAddress ||
    (clerkUser.primaryPhoneNumber?.phoneNumber
      ? `${clerkUser.primaryPhoneNumber.phoneNumber.replace(/\D/g, '')}@phone.tia.agency`
      : `${clerkUser.id}@clerk.tia.agency`);

  const normalizedEmail = primaryEmail.toLowerCase().trim();
  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    clerkUser.username ||
    normalizedEmail.split('@')[0] ||
    'TIA User';

  const metadataPhone =
    typeof clerkUser.unsafeMetadata?.phoneNumber === 'string'
      ? clerkUser.unsafeMetadata.phoneNumber
      : null;
  const primaryPhone = clerkUser.primaryPhoneNumber?.phoneNumber || metadataPhone || null;
  const isVerified =
    clerkUser.primaryEmailAddress?.verification?.status === 'verified' ||
    clerkUser.primaryPhoneNumber?.verification?.status === 'verified';

  const requestedRole = resolveSafeClerkRole(
    clerkUser.publicMetadata?.role ?? clerkUser.unsafeMetadata?.role
  );

  const includeRelations = {
    creatorProfile: {
      include: {
        socialAccounts: true,
        rateCard: true,
        availability: true,
      },
    },
    orgMemberships: {
      include: {
        organization: {
          include: {
            brandProfile: true,
          },
        },
      },
    },
  } as const;

  try {
    // 1. Lookup by Clerk user ID or email
    let existing = await prisma.user.findUnique({
      where: { id: clerkUser.id },
      include: includeRelations,
    });

    if (!existing && normalizedEmail) {
      existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: includeRelations,
      });
    }

    const realClerkAvatar = clerkUser.hasImage ? sanitizeAvatarUrl(clerkUser.imageUrl) || null : null;

    if (existing) {
      const hasStaleDefaultAvatar = isClerkDefaultAvatar(existing.avatarUrl);
      if ((isVerified && !existing.emailVerified) || (!existing.avatarUrl && realClerkAvatar) || hasStaleDefaultAvatar) {
        existing = await prisma.user.update({
          where: { id: existing.id },
          data: {
            ...(isVerified && !existing.emailVerified ? { emailVerified: true } : {}),
            ...(hasStaleDefaultAvatar
              ? { avatarUrl: realClerkAvatar }
              : !existing.avatarUrl && realClerkAvatar
                ? { avatarUrl: realClerkAvatar }
                : {}),
            ...(!existing.phone && primaryPhone ? { phone: primaryPhone } : {}),
          },
          include: includeRelations,
        });
      }
      return existing;
    }

    // 2. Provision new User + Role-Specific Profile atomically
    const passwordHash = await hashPassword(crypto.randomBytes(24).toString('hex'));

    const createdUserId = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          id: clerkUser.id,
          email: normalizedEmail,
          passwordHash,
          name: fullName,
          role: requestedRole,
          emailVerified: isVerified,
          country: 'India',
          phone: primaryPhone,
          avatarUrl: realClerkAvatar,
        },
      });

      if (requestedRole === 'CREATOR') {
        const baseHandle =
          (clerkUser.username || fullName).toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator';
        const username = `${baseHandle}_${Math.floor(100 + Math.random() * 9000)}`;
        const creator = await tx.creator.create({
          data: {
            userId: newUser.id,
            displayName: fullName,
            username,
            phone: primaryPhone,
            country: 'India',
            verificationStatus: isVerified ? 'EMAIL_VERIFIED' : 'UNVERIFIED',
            bio: 'Verified Creator • India',
          },
        });

        await tx.creatorRateCard.create({
          data: {
            creatorId: creator.id,
            startingPrice: 2500000,
            currency: 'INR',
          },
        });

        await tx.creatorAvailability.create({
          data: {
            creatorId: creator.id,
            status: 'AVAILABLE',
            leadTimeDays: 7,
            maxSimultaneousCampaigns: 3,
          },
        });
      } else if (requestedRole === 'BRAND_ADMIN' || requestedRole === 'BRAND_USER') {
        const org = await tx.organization.create({
          data: {
            name: `${fullName}'s Organization`,
            legalName: `${fullName}'s Organization`,
            country: 'India',
            businessCategory: 'General',
            verificationStatus: 'PENDING',
          },
        });

        await tx.organizationMember.create({
          data: {
            organizationId: org.id,
            userId: newUser.id,
            role: requestedRole === 'BRAND_ADMIN' ? 'OWNER' : 'CAMPAIGN_MANAGER',
          },
        });

        await tx.brandProfile.create({
          data: {
            organizationId: org.id,
            companyName: `${fullName}'s Brand`,
            industry: 'General',
            description: `Contact: ${fullName}${primaryPhone ? ` • Phone: ${primaryPhone}` : ''}`,
          },
        });
      }

      return newUser.id;
    });

    return await prisma.user.findUnique({
      where: { id: createdUserId },
      include: includeRelations,
    });
  } catch (err: any) {
    console.warn('Clerk-to-Prisma user sync note:', err?.message);
    return null;
  }
}
