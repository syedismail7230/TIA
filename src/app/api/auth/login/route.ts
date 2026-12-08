// ===================================================
// TIA BACKEND - AUTHENTICATION LOGIN API (SUPABASE AUTH)
// Secured with Rate Limiting (anti-brute force), Zod validation & Centralized Error Handling
// ===================================================

import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { verifyPassword } from '@/lib/auth/password';
import { setSessionCookie, clearImpersonationState } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/audit/logger';
import { findStoredUserByEmail } from '@/lib/auth/local-auth-store';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { syncSupabaseUserToPrisma, extractSupabaseUserRole } from '@/lib/auth/supabase-sync';
import { handleApiError, AuthenticationError } from '@/lib/errors/api-error';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { validateRequest, loginSchema } from '@/lib/validations';

export async function POST(request: Request) {
  try {
    // 1. Anti-brute force rate limiting (10 attempts / min per IP)
    const clientIp = getClientIp(request);
    await enforceRateLimit(clientIp, RATE_LIMIT_TIERS.AUTH);

    // 2. Strict Zod Schema Validation
    const rawBody = await request.json();
    const { email, password } = validateRequest(loginSchema, rawBody);
    const normalizedEmail = email.toLowerCase().trim();

    // 3. Authoritative Supabase Auth Sign-In
    let sbError: any = null;
    try {
      const supabase = createServerSupabaseClient();
      const { data: sbData, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      sbError = error;

      if (sbData?.user && sbData?.session) {
        const dbUser = await syncSupabaseUserToPrisma(sbData.user);
        const resolvedRole = extractSupabaseUserRole(sbData.user, dbUser?.role);
        const primaryOrg = dbUser?.orgMemberships?.[0];
        const userPhone = dbUser?.phone || dbUser?.creatorProfile?.phone || sbData.user.phone || undefined;
        const resolvedName =
          dbUser?.name ||
          sbData.user.user_metadata?.name ||
          normalizedEmail.split('@')[0];

        clearImpersonationState();
        await setSessionCookie({
          userId: dbUser?.id || sbData.user.id,
          email: normalizedEmail,
          role: resolvedRole,
          name: resolvedName,
          phone: userPhone,
          creatorId: dbUser?.creatorProfile?.id,
          organizationId: primaryOrg?.organizationId,
          orgRole: primaryOrg?.role,
        });

        try {
          await logAuditEvent({
            userId: dbUser?.id || sbData.user.id,
            userRole: resolvedRole,
            action: 'LOGIN',
            entityType: 'USER',
            entityId: dbUser?.id || sbData.user.id,
            metadata: { provider: 'supabase_auth' },
          });
        } catch {}

        return NextResponse.json({
          success: true,
          message: 'Login successful',
          provider: 'supabase',
          user: {
            id: dbUser?.id || sbData.user.id,
            email: normalizedEmail,
            name: resolvedName,
            phone: userPhone,
            role: resolvedRole,
            creatorProfile: dbUser?.creatorProfile || null,
            organization: primaryOrg?.organization || null,
          },
        });
      }
    } catch (sbCatchErr: any) {
      sbError = sbCatchErr;
    }

    // Explicit check for unconfirmed email in Supabase Auth
    const sbMsg = String(sbError?.message || '').toLowerCase();
    const sbCode = String(sbError?.code || '').toLowerCase();
    if (sbCode === 'email_not_confirmed' || sbMsg.includes('email not confirmed')) {
      return NextResponse.json(
        {
          success: false,
          code: 'EMAIL_NOT_CONFIRMED',
          error: 'Please confirm your email address before signing in. Check your inbox or resend the verification link.',
        },
        { status: 403 }
      );
    }

    // 4. Legacy Bridge: Pre-existing Prisma DB accounts (seeded/created before Supabase Auth migration)
    let user: any = null;
    try {
      user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: {
          creatorProfile: true,
          orgMemberships: {
            include: {
              organization: true,
            },
          },
        },
      });
    } catch {
      // Graceful fallback
    }

    if (user && user.passwordHash !== 'SUPABASE_MANAGED_AUTH') {
      const isValid = await verifyPassword(password, user.passwordHash);
      if (!isValid) {
        throw new AuthenticationError('Invalid email or password');
      }

      // Attempt silent bridge into Supabase Auth for future sessions
      try {
        const supabase = createServerSupabaseClient();
        const { data: migrated } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: {
              name: user.name,
              role: user.role,
              phone: user.phone || undefined,
              country: user.country || 'India',
            },
          },
        });
        if (migrated?.user && !migrated?.session && user.emailVerified) {
          // Existing DB account remains authenticated via signed TIA session cookie
        }
      } catch {}

      const primaryOrg = user.orgMemberships?.[0];
      const userPhone = user.phone || user.creatorProfile?.phone || undefined;

      clearImpersonationState();
      await setSessionCookie({
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        phone: userPhone,
        creatorId: user.creatorProfile?.id,
        organizationId: primaryOrg?.organizationId,
        orgRole: primaryOrg?.role,
      });

      try {
        await logAuditEvent({
          userId: user.id,
          userRole: user.role,
          action: 'LOGIN',
          entityType: 'USER',
          entityId: user.id,
        });
      } catch {}

      return NextResponse.json({
        success: true,
        message: 'Login successful',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: userPhone,
          role: user.role,
          creatorProfile: user.creatorProfile,
          organization: primaryOrg?.organization,
        },
      });
    }

    // 5. Development-only local auth store fallback
    if (process.env.NODE_ENV !== 'production') {
      const localUser = findStoredUserByEmail(normalizedEmail);
      if (localUser) {
        const isValid = await verifyPassword(password, localUser.passwordHash);
        if (!isValid) {
          throw new AuthenticationError('Invalid email or password');
        }

        clearImpersonationState();
        await setSessionCookie({
          userId: localUser.id,
          email: localUser.email,
          role: localUser.role,
          name: localUser.name,
          phone: localUser.phone || undefined,
          creatorId: localUser.role === 'CREATOR' ? `cr_${localUser.id}` : undefined,
          organizationId: localUser.role !== 'CREATOR' ? `org_${localUser.id}` : undefined,
        });

        return NextResponse.json({
          success: true,
          message: 'Login successful',
          user: {
            id: localUser.id,
            email: localUser.email,
            name: localUser.name,
            phone: localUser.phone || undefined,
            role: localUser.role,
            creatorProfile: {
              id: `cr_${localUser.id}`,
              displayName: localUser.name,
              username: localUser.email.split('@')[0],
              verificationStatus: 'EMAIL_VERIFIED',
            },
          },
        });
      }
    }

    throw new AuthenticationError('Invalid email or password');
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/login');
  }
}
