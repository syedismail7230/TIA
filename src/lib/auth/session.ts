import { cache } from 'react';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { auth, currentUser } from '@clerk/nextjs/server';
import prisma from '@/lib/db/prisma';
import { syncClerkUserToPrisma, extractClerkUserRole } from '@/lib/auth/clerk-sync';
import { sanitizeAvatarUrl } from '@/lib/auth/avatar';

const clerkToDbIdCache = new Map<string, string>();
function rememberClerkToDbMapping(clerkId: string, dbId: string) {
  if (!clerkId || !dbId || clerkId === dbId) return;
  if (clerkToDbIdCache.size > 500) {
    clerkToDbIdCache.clear();
  }
  clerkToDbIdCache.set(clerkId, dbId);
}

const LEGACY_PLACEHOLDER_FRAGMENT = 'tia_production_grade_jwt_secret_key';

function getJwtSecretBytes(): Uint8Array | null {
  const rawJwtSecret = process.env.JWT_SECRET;
  if (rawJwtSecret && !rawJwtSecret.includes(LEGACY_PLACEHOLDER_FRAGMENT)) {
    return new TextEncoder().encode(rawJwtSecret);
  }
  const clerkSecret = process.env.CLERK_SECRET_KEY;
  if (clerkSecret && clerkSecret.trim().length > 0) {
    return new TextEncoder().encode(`tia_hmac_session:${clerkSecret.trim()}`);
  }
  if (process.env.NODE_ENV === 'production') {
    return null;
  }
  return new TextEncoder().encode('tia-local-dev-only-ephemeral-secret-not-for-prod');
}

const SESSION_COOKIE_NAME = 'tia_session_token';
const IMPERSONATOR_COOKIE_NAME = 'tia_admin_impersonator';
const IMPERSONATION_META_COOKIE = 'tia_impersonation_meta';
const SESSION_EXPIRATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  userId: string;
  email: string;
  role: string;
  name?: string;
  phone?: string;
  creatorId?: string;
  organizationId?: string;
  orgRole?: string;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  const secret = getJwtSecretBytes();
  if (!secret) {
    throw new Error('Server session signing secret is not configured.');
  }
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_EXPIRATION_SECONDS}s`)
    .sign(secret);
}

export const signJwtToken = createSessionToken;

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const secret = getJwtSecretBytes();
    if (!secret) return null;
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export const verifyJwtToken = verifySessionToken;

export async function setSessionCookie(payload: SessionPayload) {
  const token = await createSessionToken(payload);
  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_EXPIRATION_SECONDS,
    path: '/',
  });
}

export function clearSessionCookie() {
  const cookieStore = cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function setImpersonationState(
  adminPayload: SessionPayload,
  targetPayload: SessionPayload
) {
  const cookieStore = cookies();
  const adminToken = await createSessionToken(adminPayload);

  cookieStore.set(IMPERSONATOR_COOKIE_NAME, adminToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 12,
    path: '/',
  });

  cookieStore.set(
    IMPERSONATION_META_COOKIE,
    JSON.stringify({
      adminEmail: adminPayload.email,
      targetEmail: targetPayload.email,
      targetName: targetPayload.name || targetPayload.email.split('@')[0],
      targetRole: targetPayload.role,
    }),
    {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 12,
      path: '/',
    }
  );

  await setSessionCookie(targetPayload);
}

export async function getImpersonatorSession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(IMPERSONATOR_COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

export function clearImpersonationState() {
  const cookieStore = cookies();
  cookieStore.delete(IMPERSONATOR_COOKIE_NAME);
  cookieStore.delete(IMPERSONATION_META_COOKIE);
}

export interface CurrentUserResult {
  id: string;
  userId: string;
  email: string;
  name: string;
  phone?: string;
  role: string;
  avatarUrl?: string;
  country?: string;
  creatorId?: string;
  organizationId?: string;
  creatorProfile: any | null;
  orgMemberships: any[];
}

function buildMinimalFallback(payload: {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: string;
  creatorId?: string;
  organizationId?: string;
}): CurrentUserResult {
  return {
    id: payload.id,
    userId: payload.id,
    email: payload.email,
    name: payload.name,
    phone: payload.phone || '',
    role: payload.role,
    creatorId: payload.creatorId,
    organizationId: payload.organizationId,
    creatorProfile: null,
    orgMemberships: [],
  };
}

const withRequestCache =
  typeof cache === 'function' ? cache : <T extends (...args: any[]) => any>(fn: T): T => fn;

const resolveCurrentUser = withRequestCache(async (minimal: boolean): Promise<CurrentUserResult | null> => {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const impersonatorToken = cookieStore.get(IMPERSONATOR_COOKIE_NAME)?.value;

    // 1. Honor active admin impersonation session first
    if (impersonatorToken && token) {
      const adminPayload = await verifySessionToken(impersonatorToken);
      const targetPayload = await verifySessionToken(token);
      if (adminPayload && targetPayload?.userId) {
        let impersonatedUser: any = null;
        try {
          impersonatedUser = minimal
            ? await prisma.user.findUnique({
                where: { id: targetPayload.userId },
                select: {
                  id: true,
                  email: true,
                  name: true,
                  phone: true,
                  role: true,
                  avatarUrl: true,
                  country: true,
                  creatorProfile: { select: { id: true, phone: true } },
                  orgMemberships: { select: { organizationId: true, role: true } },
                },
              })
            : await prisma.user.findUnique({
                where: { id: targetPayload.userId },
                include: {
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
                },
              });
        } catch {}

        if (impersonatedUser) {
          return {
            id: impersonatedUser.id,
            userId: impersonatedUser.id,
            email: impersonatedUser.email,
            name: impersonatedUser.name,
            phone: impersonatedUser.phone || impersonatedUser.creatorProfile?.phone || '',
            role: impersonatedUser.role,
            avatarUrl: sanitizeAvatarUrl(impersonatedUser.avatarUrl),
            country: impersonatedUser.country || undefined,
            creatorId: impersonatedUser.creatorProfile?.id,
            organizationId: impersonatedUser.orgMemberships?.[0]?.organizationId,
            creatorProfile: impersonatedUser.creatorProfile || null,
            orgMemberships: impersonatedUser.orgMemberships || [],
          };
        }

        return buildMinimalFallback({
          id: targetPayload.userId,
          email: targetPayload.email,
          name: targetPayload.name || targetPayload.email.split('@')[0],
          phone: targetPayload.phone,
          role: targetPayload.role,
          creatorId: targetPayload.creatorId,
          organizationId: targetPayload.organizationId,
        });
      }
    }

    // 2. Authoritative Clerk Auth session (local JWT verify, zero Clerk HTTPS latency in steady state)
    const { isAuthenticated, userId: clerkUserId } = await auth();
    if (!isAuthenticated || !clerkUserId) {
      return null;
    }

    const mappedUserId = clerkToDbIdCache.get(clerkUserId) || clerkUserId;
    let dbUser: any = null;
    try {
      dbUser = minimal
        ? await prisma.user.findUnique({
            where: { id: mappedUserId },
            select: {
              id: true,
              email: true,
              name: true,
              phone: true,
              role: true,
              avatarUrl: true,
              country: true,
              creatorProfile: { select: { id: true, phone: true } },
              orgMemberships: { select: { organizationId: true, role: true } },
            },
          })
        : await prisma.user.findUnique({
            where: { id: mappedUserId },
            include: {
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
            },
          });
    } catch {}

    if (dbUser) {
      const userCreatorId =
        dbUser.creatorProfile?.id ||
        (dbUser.role === 'CREATOR' ? `creator_${dbUser.id}` : undefined);
      const userOrgId =
        dbUser.orgMemberships?.[0]?.organizationId ||
        dbUser.orgMemberships?.[0]?.organization?.id ||
        (dbUser.role?.startsWith('BRAND_') ? `org_${dbUser.id}` : undefined);

      return {
        id: dbUser.id,
        userId: dbUser.id,
        email: String(dbUser.email || '').toLowerCase(),
        name: dbUser.name,
        phone: dbUser.phone || dbUser.creatorProfile?.phone || '',
        role: dbUser.role,
        avatarUrl: sanitizeAvatarUrl(dbUser.avatarUrl),
        country: dbUser.country || undefined,
        creatorId: userCreatorId,
        organizationId: userOrgId,
        creatorProfile: dbUser.creatorProfile || null,
        orgMemberships: dbUser.orgMemberships || [],
      };
    }

    // First-time / unsynced user fallback: hydrate from Clerk Backend API and sync to PostgreSQL
    const clerkUser = await currentUser();
    if (!clerkUser) {
      return null;
    }

    const syncedUser = await syncClerkUserToPrisma(clerkUser);
    if (syncedUser) {
      rememberClerkToDbMapping(clerkUserId, syncedUser.id);
    }

    const resolvedRole = extractClerkUserRole(clerkUser, syncedUser?.role);
    const resolvedEmail = (
      syncedUser?.email ||
      clerkUser.primaryEmailAddress?.emailAddress ||
      clerkUser.emailAddresses?.[0]?.emailAddress ||
      `${clerkUser.id}@clerk.tia.agency`
    ).toLowerCase();
    const resolvedName =
      syncedUser?.name ||
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      clerkUser.username ||
      resolvedEmail.split('@')[0];

    if (syncedUser) {
      const userPhone =
        syncedUser.phone ||
        syncedUser.creatorProfile?.phone ||
        clerkUser.primaryPhoneNumber?.phoneNumber ||
        '';
      const userCreatorId =
        syncedUser.creatorProfile?.id ||
        (resolvedRole === 'CREATOR' ? `creator_${syncedUser.id}` : undefined);
      const userOrgId =
        syncedUser.orgMemberships?.[0]?.organizationId ||
        syncedUser.orgMemberships?.[0]?.organization?.id ||
        (resolvedRole.startsWith('BRAND_') ? `org_${syncedUser.id}` : undefined);

      return {
        id: syncedUser.id,
        userId: syncedUser.id,
        email: resolvedEmail,
        name: resolvedName,
        phone: userPhone,
        role: resolvedRole,
        avatarUrl:
          sanitizeAvatarUrl(syncedUser.avatarUrl) ||
          (clerkUser.hasImage ? sanitizeAvatarUrl(clerkUser.imageUrl) : undefined),
        country: syncedUser.country || undefined,
        creatorId: userCreatorId,
        organizationId: userOrgId,
        creatorProfile: syncedUser.creatorProfile,
        orgMemberships: syncedUser.orgMemberships || [],
      };
    }

    const fallbackCreatorId = resolvedRole === 'CREATOR' ? `creator_${clerkUser.id}` : undefined;
    const fallbackOrgId = resolvedRole.startsWith('BRAND_') ? `org_${clerkUser.id}` : undefined;
    return {
      id: clerkUser.id,
      userId: clerkUser.id,
      email: resolvedEmail,
      name: resolvedName,
      phone: clerkUser.primaryPhoneNumber?.phoneNumber || '',
      role: resolvedRole,
      avatarUrl: clerkUser.hasImage ? sanitizeAvatarUrl(clerkUser.imageUrl) : undefined,
      creatorId: fallbackCreatorId,
      organizationId: fallbackOrgId,
      creatorProfile:
        resolvedRole === 'CREATOR'
          ? {
              id: fallbackCreatorId,
              displayName: resolvedName,
              username: resolvedEmail.split('@')[0],
              verificationStatus: 'EMAIL_VERIFIED',
              bio: 'Verified Creator • India',
            }
          : null,
      orgMemberships: resolvedRole.startsWith('BRAND_')
        ? [
            {
              role: 'OWNER',
              organization: {
                id: fallbackOrgId,
                name: `${resolvedName}'s Brand`,
                verificationStatus: 'PENDING',
              },
            },
          ]
        : [],
    };
  } catch {
    return null;
  }
});

export async function getCurrentUser(options?: { minimal?: boolean }): Promise<CurrentUserResult | null> {
  return resolveCurrentUser(Boolean(options?.minimal));
}

export const getSession = getCurrentUser;
