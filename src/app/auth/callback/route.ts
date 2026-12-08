import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { syncSupabaseUserToPrisma, extractSupabaseUserRole } from '@/lib/auth/supabase-sync';
import { setSessionCookie, clearImpersonationState } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/audit/logger';

export const dynamic = 'force-dynamic';

function sanitizeNextPath(nextParam: string | null): string | null {
  if (!nextParam) return null;
  if (nextParam.startsWith('/') && !nextParam.startsWith('//')) {
    return nextParam;
  }
  return null;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const roleParam = searchParams.get('role');
  const nextPath = sanitizeNextPath(searchParams.get('next'));

  const supabase = createServerSupabaseClient();

  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        return NextResponse.redirect(
          `${origin}/login?error=${encodeURIComponent(error.message || 'Authentication callback failed')}`
        );
      }
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (error) {
        return NextResponse.redirect(
          `${origin}/login?error=${encodeURIComponent(error.message || 'Verification link is invalid or expired')}`
        );
      }
    } else {
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('Missing authorization code')}`);
    }

    const {
      data: { user: sbUser },
    } = await supabase.auth.getUser();

    if (!sbUser) {
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('Unable to verify Supabase session')}`);
    }

    const roleOverride =
      roleParam === 'BRAND_ADMIN' || roleParam === 'BRAND_USER' || roleParam === 'CREATOR'
        ? roleParam
        : undefined;

    const dbUser = await syncSupabaseUserToPrisma(sbUser, roleOverride ? { role: roleOverride } : {});
    const resolvedRole = extractSupabaseUserRole(sbUser, dbUser?.role);
    const primaryOrg = dbUser?.orgMemberships?.[0];

    clearImpersonationState();
    await setSessionCookie({
      userId: dbUser?.id || sbUser.id,
      email: dbUser?.email || sbUser.email || `${sbUser.id}@auth.tia.agency`,
      role: resolvedRole,
      name: dbUser?.name || sbUser.user_metadata?.name,
      phone: dbUser?.phone || sbUser.phone || undefined,
      creatorId: dbUser?.creatorProfile?.id,
      organizationId: primaryOrg?.organizationId,
      orgRole: primaryOrg?.role,
    });

    try {
      await logAuditEvent({
        userId: dbUser?.id || sbUser.id,
        userRole: resolvedRole,
        action: 'SUPABASE_AUTH_CALLBACK',
        entityType: 'USER',
        entityId: dbUser?.id || sbUser.id,
      });
    } catch {}

    if (nextPath) {
      return NextResponse.redirect(`${origin}${nextPath}`);
    }

    if (resolvedRole.startsWith('TIA_')) {
      return NextResponse.redirect(`${origin}/admin`);
    }
    if (resolvedRole.startsWith('BRAND_')) {
      return NextResponse.redirect(`${origin}/brand`);
    }
    return NextResponse.redirect(`${origin}/creator`);
  } catch (err: any) {
    console.error('Supabase Auth Callback Error:', err);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(err?.message || 'Authentication failed')}`
    );
  }
}
