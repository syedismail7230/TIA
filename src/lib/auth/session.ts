import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { auth, currentUser } from '@clerk/nextjs/server';
import prisma from '@/lib/db/prisma';
import { syncClerkUserToPrisma, extractClerkUserRole } from '@/lib/auth/clerk-sync';

const isProd = process.env.NODE_ENV === 'production';
const rawJwtSecret = process.env.JWT_SECRET;
if (isProd && (!rawJwtSecret || rawJwtSecret.includes('tia_production_grade_jwt_secret_key'))) {
  console.warn('[SECURITY CRITICAL] Default or weak JWT_SECRET is configured in production environment! Set an independent 256-bit entropy secret.');
}

const JWT_SECRET = new TextEncoder().encode(
  rawJwtSecret || 'tia_production_grade_jwt_secret_key_minimum_32_characters_long_entropy_secure_2026'
);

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
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_EXPIRATION_SECONDS}s`)
    .sign(JWT_SECRET);
}

export const signJwtToken = createSessionToken;

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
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

export async function getCurrentUser(): Promise<{
  id: string;
  userId: string;
  email: string;
  name: string;
  phone?: string;
  role: string;
  creatorId?: string;
  organizationId?: string;
  creatorProfile: any | null;
  orgMemberships: any[];
} | null> {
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
          impersonatedUser = await prisma.user.findUnique({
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
            creatorId: impersonatedUser.creatorProfile?.id,
            organizationId: impersonatedUser.orgMemberships?.[0]?.organizationId,
            creatorProfile: impersonatedUser.creatorProfile,
            orgMemberships: impersonatedUser.orgMemberships,
          };
        }

        return {
          id: targetPayload.userId,
          userId: targetPayload.userId,
          email: targetPayload.email,
          name: targetPayload.name || targetPayload.email.split('@')[0],
          phone: targetPayload.phone || '',
          role: targetPayload.role,
          creatorId: targetPayload.creatorId,
          organizationId: targetPayload.organizationId,
          creatorProfile: null,
          orgMemberships: [],
        };
      }
    }

    // 2. Authoritative Clerk Auth session
    const { isAuthenticated, userId: clerkUserId } = await auth();
    if (!isAuthenticated || !clerkUserId) {
      return null;
    }

    const clerkUser = await currentUser();
    if (!clerkUser) {
      return null;
    }

    const dbUser = await syncClerkUserToPrisma(clerkUser);
    const resolvedRole = extractClerkUserRole(clerkUser, dbUser?.role);
    const resolvedEmail = (
      dbUser?.email ||
      clerkUser.primaryEmailAddress?.emailAddress ||
      clerkUser.emailAddresses?.[0]?.emailAddress ||
      `${clerkUser.id}@clerk.tia.agency`
    ).toLowerCase();
    const resolvedName =
      dbUser?.name ||
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      clerkUser.username ||
      resolvedEmail.split('@')[0];

    if (dbUser) {
      const userPhone =
        dbUser.phone ||
        dbUser.creatorProfile?.phone ||
        clerkUser.primaryPhoneNumber?.phoneNumber ||
        '';
      const userCreatorId =
        dbUser.creatorProfile?.id ||
        (resolvedRole === 'CREATOR' ? `creator_${dbUser.id}` : undefined);
      const userOrgId =
        dbUser.orgMemberships?.[0]?.organizationId ||
        dbUser.orgMemberships?.[0]?.organization?.id ||
        (resolvedRole.startsWith('BRAND_') ? `org_${dbUser.id}` : undefined);

      return {
        id: dbUser.id,
        userId: dbUser.id,
        email: resolvedEmail,
        name: resolvedName,
        phone: userPhone,
        role: resolvedRole,
        creatorId: userCreatorId,
        organizationId: userOrgId,
        creatorProfile: dbUser.creatorProfile,
        orgMemberships: dbUser.orgMemberships || [],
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
}

export const getSession = getCurrentUser;
