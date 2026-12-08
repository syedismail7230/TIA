import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import prisma from '@/lib/db/prisma';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { syncSupabaseUserToPrisma, extractSupabaseUserRole } from '@/lib/auth/supabase-sync';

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

  // Store original admin session
  cookieStore.set(IMPERSONATOR_COOKIE_NAME, adminToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 12, // 12 hours max impersonation window
    path: '/',
  });

  // Client-readable metadata for immediate UI banners without extra roundtrips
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

  // Now set the active session cookie to target user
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

    let payload: SessionPayload | null = null;
    let isImpersonating = false;

    // 1. Honor active admin impersonation session first
    if (impersonatorToken && token) {
      const adminPayload = await verifySessionToken(impersonatorToken);
      const targetPayload = await verifySessionToken(token);
      if (adminPayload && targetPayload?.userId) {
        payload = targetPayload;
        isImpersonating = true;
      }
    }

    // 2. Check authoritative Supabase Auth session (unless impersonating)
    if (!isImpersonating) {
      try {
        const supabase = createServerSupabaseClient();
        const {
          data: { user: sbUser },
        } = await supabase.auth.getUser();

        if (sbUser) {
          const dbUser = await syncSupabaseUserToPrisma(sbUser);
          const meta = sbUser.user_metadata || {};
          const resolvedEmail = (
            dbUser?.email ||
            sbUser.email ||
            (sbUser.phone ? `${sbUser.phone.replace(/\D/g, '')}@phone.tia.agency` : `${sbUser.id}@auth.tia.agency`)
          ).toLowerCase();
          const resolvedRole = extractSupabaseUserRole(sbUser, dbUser?.role);
          const resolvedName =
            dbUser?.name ||
            meta.name ||
            meta.full_name ||
            (resolvedEmail.includes('@') ? resolvedEmail.split('@')[0] : 'TIA User');

          if (dbUser) {
            const userPhone = dbUser.phone || dbUser.creatorProfile?.phone || sbUser.phone || '';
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

          // Fallback when DB is unreachable but Supabase session is verified
          const fallbackCreatorId = resolvedRole === 'CREATOR' ? `creator_${sbUser.id}` : undefined;
          const fallbackOrgId = resolvedRole.startsWith('BRAND_') ? `org_${sbUser.id}` : undefined;
          return {
            id: sbUser.id,
            userId: sbUser.id,
            email: resolvedEmail,
            name: resolvedName,
            phone: sbUser.phone || meta.phone || '',
            role: resolvedRole,
            creatorId: fallbackCreatorId,
            organizationId: fallbackOrgId,
            creatorProfile:
              resolvedRole === 'CREATOR'
                ? {
                    id: fallbackCreatorId,
                    displayName: resolvedName,
                    username: resolvedEmail.split('@')[0],
                    verificationStatus: sbUser.email_confirmed_at ? 'EMAIL_VERIFIED' : 'UNVERIFIED',
                    bio: 'Verified Creator • India',
                  }
                : null,
            orgMemberships: resolvedRole.startsWith('BRAND_')
              ? [
                  {
                    role: 'OWNER',
                    organization: {
                      id: fallbackOrgId,
                      name: meta.organizationName || `${resolvedName}'s Brand`,
                      verificationStatus: 'PENDING',
                    },
                  },
                ]
              : [],
          };
        }
      } catch {
        // Ignore if Supabase env is absent (e.g. unit test environment) and fall through
      }
    }

    // 3. Fallback to signed TIA session cookie (impersonation / legacy pre-seeded accounts)
    if (!payload && token) {
      payload = await verifySessionToken(token);
    }
    if (!payload?.userId) return null;

    let user: any = null;
    try {
      user = await prisma.user.findUnique({
        where: { id: payload.userId },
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
    } catch (dbErr) {
      // Graceful fallback to verified token metadata if database is unreachable
    }

    if (!user) {
      const derivedName = payload.email.includes('@')
        ? payload.email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
        : 'TIA User';

      const fallbackCreatorId = payload.role === 'CREATOR' ? (payload.creatorId || `creator_${payload.userId}`) : undefined;
      const fallbackOrgId = payload.role.startsWith('BRAND_') ? (payload.organizationId || `org_${payload.userId}`) : undefined;

      return {
        id: payload.userId,
        userId: payload.userId,
        email: payload.email,
        name: derivedName,
        phone: (payload as any).phone || '',
        role: payload.role,
        creatorId: fallbackCreatorId,
        organizationId: fallbackOrgId,
        creatorProfile: payload.role === 'CREATOR'
          ? {
            id: fallbackCreatorId,
            displayName: derivedName,
            username: payload.email.split('@')[0],
            verificationStatus: 'IDENTITY_VERIFIED',
            bio: 'Verified Creator • India',
          }
          : null,
        orgMemberships: payload.role.startsWith('BRAND_')
          ? [
            {
              role: payload.orgRole || 'OWNER',
              organization: {
                id: fallbackOrgId,
                name: `${derivedName}'s Brand`,
                verificationStatus: 'VERIFIED',
              },
            },
          ]
          : [],
      };
    }

    const userPhone = (user as any).phone || user.creatorProfile?.phone || '';
    const userCreatorId = user.creatorProfile?.id || (payload.role === 'CREATOR' ? (payload.creatorId || `creator_${payload.userId}`) : undefined);
    const userOrgId = user.orgMemberships?.[0]?.organizationId || user.orgMemberships?.[0]?.organization?.id || (payload.role.startsWith('BRAND_') ? (payload.organizationId || `org_${payload.userId}`) : undefined);

    return {
      id: user.id,
      userId: user.id,
      email: user.email,
      name: user.name,
      phone: userPhone,
      role: user.role,
      creatorId: userCreatorId,
      organizationId: userOrgId,
      creatorProfile: user.creatorProfile,
      orgMemberships: user.orgMemberships,
    };
  } catch {
    return null;
  }
}

export const getSession = getCurrentUser;
