// ===================================================
// TIA BACKEND - AUTHENTICATION REGISTRATION API (SUPABASE AUTH)
// Secured with Rate Limiting, Zod Validation & Centralized Error Handling
// ===================================================

import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/password';
import { setSessionCookie, clearImpersonationState } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/audit/logger';
import { saveStoredUser } from '@/lib/auth/local-auth-store';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { syncSupabaseUserToPrisma } from '@/lib/auth/supabase-sync';
import { handleApiError, ConflictError, ValidationError } from '@/lib/errors/api-error';
import { enforceRateLimit, getClientIp, RATE_LIMIT_TIERS } from '@/lib/security/rate-limiter';
import { validateRequest, registerSchema } from '@/lib/validations';

export async function POST(request: Request) {
  try {
    // 1. Rate limiting (10 attempts / min per IP)
    const clientIp = getClientIp(request);
    await enforceRateLimit(clientIp, RATE_LIMIT_TIERS.AUTH);

    // 2. Strict Zod Schema Validation
    const rawBody = await request.json();
    const finalName =
      rawBody.name ||
      rawBody.contactName ||
      rawBody.companyName ||
      rawBody.organizationName ||
      (rawBody.email ? rawBody.email.split('@')[0] : 'User');
    const rawRole = rawBody.role || 'CREATOR';
    const finalRole: 'CREATOR' | 'BRAND_ADMIN' =
      rawRole === 'BRAND' || rawRole === 'BRAND_ADMIN' || rawRole === 'BRAND_USER'
        ? 'BRAND_ADMIN'
        : 'CREATOR';

    const validated = validateRequest(registerSchema, {
      ...rawBody,
      name: finalName,
      role: finalRole,
    });

    const normalizedEmail = validated.email.toLowerCase().trim();
    const { phone, gender, age, country, organizationName, businessCategory } = rawBody;

    // 3. Check if user already exists in relational DB
    try {
      const existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (existing) {
        throw new ConflictError('An account with this email address already exists');
      }
    } catch (err: any) {
      if (err instanceof ConflictError) throw err;
    }

    // 4. Register user in Supabase Auth
    const appOrigin =
      request.headers.get('origin') ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000';

    const supabase = createServerSupabaseClient();
    const { data: sbData, error: sbError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: validated.password,
      options: {
        emailRedirectTo: `${appOrigin}/auth/callback`,
        data: {
          name: finalName,
          role: finalRole,
          phone: phone || undefined,
          country: country || 'India',
          organizationName: organizationName || undefined,
          businessCategory: businessCategory || undefined,
        },
      },
    });

    if (sbError) {
      const msg = String(sbError.message || '').toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists')) {
        throw new ConflictError('An account with this email address already exists');
      }
      throw new ValidationError(sbError.message || 'Unable to register account with Supabase Auth');
    }

    if (!sbData?.user) {
      throw new ValidationError('Registration could not be completed. Please try again.');
    }

    // Supabase obfuscates duplicate email signups by returning empty identities array
    if (Array.isArray(sbData.user.identities) && sbData.user.identities.length === 0) {
      throw new ConflictError('An account with this email address already exists');
    }

    const passwordHash = await hashPassword(validated.password);

    if (process.env.NODE_ENV !== 'production') {
      saveStoredUser({
        id: sbData.user.id,
        email: normalizedEmail,
        passwordHash,
        name: finalName,
        role: finalRole,
        phone,
        gender,
        age: age ? Number(age) : undefined,
        country: country || 'India',
        createdAt: new Date().toISOString(),
      });
    }

    // 5. Provision relational Prisma entities linked to Supabase user UUID
    const dbUser = await syncSupabaseUserToPrisma(sbData.user, {
      role: finalRole,
      name: finalName,
      phone,
      gender,
      age: age ? Number(age) : undefined,
      country: country || 'India',
      organizationName,
      businessCategory,
      passwordHash,
    });

    const userId = dbUser?.id || sbData.user.id;
    const primaryOrg = dbUser?.orgMemberships?.[0];
    const hasActiveSession = Boolean(sbData.session);

    // 6. Only set authenticated session cookie if Supabase issued an active session
    // (When email confirmation is required by Supabase, session is null until verified)
    if (hasActiveSession) {
      clearImpersonationState();
      await setSessionCookie({
        userId,
        email: normalizedEmail,
        role: finalRole,
        name: finalName,
        phone: phone || undefined,
        creatorId: dbUser?.creatorProfile?.id,
        organizationId: primaryOrg?.organizationId,
        orgRole: primaryOrg?.role,
      });
    }

    try {
      await logAuditEvent({
        userId,
        userRole: finalRole,
        action: 'REGISTER',
        entityType: 'USER',
        entityId: userId,
        metadata: {
          provider: 'supabase_auth',
          requiresEmailConfirmation: !hasActiveSession,
        },
      });
    } catch {}

    return NextResponse.json(
      {
        success: true,
        requiresEmailConfirmation: !hasActiveSession,
        message: hasActiveSession
          ? 'Account registered and verified via Supabase Auth.'
          : 'Account created! Please check your email and click the confirmation link sent by Supabase to activate your account.',
        user: {
          id: userId,
          email: normalizedEmail,
          name: finalName,
          role: finalRole,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, 'POST /api/auth/register');
  }
}
