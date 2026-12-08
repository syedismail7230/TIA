import type { User as SupabaseUser } from '@supabase/supabase-js';
import prisma from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/password';
import crypto from 'crypto';

export interface SyncOverrides {
  role?: 'CREATOR' | 'BRAND_ADMIN' | 'BRAND_USER';
  name?: string;
  phone?: string;
  country?: string;
  gender?: string;
  age?: number;
  organizationName?: string;
  businessCategory?: string;
  passwordHash?: string;
}

const ALLOWED_PUBLIC_ROLES = new Set(['CREATOR', 'BRAND_ADMIN', 'BRAND_USER']);

export function resolveSafeRole(candidate?: unknown): 'CREATOR' | 'BRAND_ADMIN' | 'BRAND_USER' {
  if (typeof candidate === 'string' && ALLOWED_PUBLIC_ROLES.has(candidate)) {
    return candidate as 'CREATOR' | 'BRAND_ADMIN' | 'BRAND_USER';
  }
  return 'CREATOR';
}

/**
 * Resolves the authoritative role for an authenticated Supabase user.
 * Never trusts self-assigned admin roles from user_metadata.
 */
export function extractSupabaseUserRole(sbUser: SupabaseUser, dbRole?: string): string {
  if (dbRole) return dbRole;
  const appRole = sbUser.app_metadata?.role;
  if (typeof appRole === 'string' && appRole.length > 0) return appRole;
  return resolveSafeRole(sbUser.user_metadata?.role);
}

/**
 * Synchronizes a verified Supabase Auth user with our relational Prisma User,
 * Creator, and Organization tables so all business entities remain linked.
 */
export async function syncSupabaseUserToPrisma(
  sbUser: SupabaseUser,
  overrides: SyncOverrides = {}
) {
  const meta = sbUser.user_metadata || {};
  const email = (
    sbUser.email ||
    (sbUser.phone ? `${sbUser.phone.replace(/\D/g, '')}@phone.tia.agency` : `${sbUser.id}@auth.tia.agency`)
  )
    .toLowerCase()
    .trim();

  const finalName = (
    overrides.name ||
    meta.name ||
    meta.full_name ||
    meta.displayName ||
    email.split('@')[0]
  )
    .toString()
    .trim();

  const finalRole = resolveSafeRole(overrides.role || meta.role);
  const phone = overrides.phone || sbUser.phone || meta.phone || null;
  const country = overrides.country || meta.country || 'India';
  const organizationName = overrides.organizationName || meta.organizationName;
  const businessCategory = overrides.businessCategory || meta.businessCategory || 'General';
  const isVerified = Boolean(sbUser.email_confirmed_at || sbUser.phone_confirmed_at);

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
    // 1. Lookup by Supabase Auth UUID first, then fallback to email for legacy pre-seeded users
    let existing = await prisma.user.findUnique({
      where: { id: sbUser.id },
      include: includeRelations,
    });

    if (!existing && email) {
      existing = await prisma.user.findUnique({
        where: { email },
        include: includeRelations,
      });
    }

    if (existing) {
      if (isVerified && !existing.emailVerified) {
        existing = await prisma.user.update({
          where: { id: existing.id },
          data: {
            emailVerified: true,
            ...(phone && !existing.phone ? { phone } : {}),
          },
          include: includeRelations,
        });
      }
      return existing;
    }

    // 2. Provision new User + Role-Specific Profile atomically
    const passwordHash =
      overrides.passwordHash || (await hashPassword(crypto.randomBytes(24).toString('hex')));

    const createdUserId = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          id: sbUser.id,
          email,
          passwordHash,
          name: finalName,
          role: finalRole,
          emailVerified: isVerified,
          country,
          phone,
          avatarUrl: meta.avatar_url || meta.picture || null,
        },
      });

      if (finalRole === 'CREATOR') {
        const baseHandle = finalName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator';
        const username = `${baseHandle}_${Math.floor(100 + Math.random() * 9000)}`;
        const creator = await tx.creator.create({
          data: {
            userId: newUser.id,
            displayName: finalName,
            username,
            phone,
            country,
            verificationStatus: isVerified ? 'EMAIL_VERIFIED' : 'UNVERIFIED',
            bio:
              overrides.gender || overrides.age
                ? `Demographics: ${overrides.gender || 'Not specified'}, Age: ${overrides.age || '18+'}${phone ? ` • Phone: ${phone}` : ''}`
                : 'Verified Creator • India',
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
      } else if (finalRole === 'BRAND_ADMIN' || finalRole === 'BRAND_USER') {
        const org = await tx.organization.create({
          data: {
            name: organizationName || `${finalName}'s Organization`,
            legalName: organizationName || `${finalName}'s Organization`,
            country,
            businessCategory,
            verificationStatus: 'PENDING',
          },
        });

        await tx.organizationMember.create({
          data: {
            organizationId: org.id,
            userId: newUser.id,
            role: finalRole === 'BRAND_ADMIN' ? 'OWNER' : 'CAMPAIGN_MANAGER',
          },
        });

        await tx.brandProfile.create({
          data: {
            organizationId: org.id,
            companyName: organizationName || `${finalName}'s Brand`,
            industry: businessCategory,
            description: `Contact: ${finalName}${phone ? ` • Phone: ${phone}` : ''}`,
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
    console.warn('Supabase-to-Prisma user sync note:', err?.message);
    return null;
  }
}
