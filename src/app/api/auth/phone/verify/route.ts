// ===================================================
// TIA BACKEND - SUPABASE AUTH SESSION SYNC & VERIFY API
// Verifies authoritative Supabase SSR session before syncing Prisma & cookies
// ===================================================

import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { syncSupabaseUserToPrisma, extractSupabaseUserRole, resolveSafeRole } from '@/lib/auth/supabase-sync';
import { setSessionCookie, clearImpersonationState } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/audit/logger';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const requestedRole = body?.role ? resolveSafeRole(body.role) : undefined;

    const supabase = createServerSupabaseClient();
    const {
      data: { user: sbUser },
      error,
    } = await supabase.auth.getUser();

    if (error || !sbUser) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Valid Supabase Auth session required' },
        { status: 401 }
      );
    }

    const dbUser = await syncSupabaseUserToPrisma(
      sbUser,
      requestedRole ? { role: requestedRole } : {}
    );

    const resolvedRole = extractSupabaseUserRole(sbUser, dbUser?.role);
    const resolvedEmail = (
      dbUser?.email ||
      sbUser.email ||
      (sbUser.phone ? `${sbUser.phone.replace(/\D/g, '')}@phone.tia.agency` : `${sbUser.id}@auth.tia.agency`)
    ).toLowerCase();
    const resolvedName =
      dbUser?.name ||
      sbUser.user_metadata?.name ||
      resolvedEmail.split('@')[0];
    const primaryOrg = dbUser?.orgMemberships?.[0];

    clearImpersonationState();
    await setSessionCookie({
      userId: dbUser?.id || sbUser.id,
      email: resolvedEmail,
      role: resolvedRole,
      name: resolvedName,
      phone: dbUser?.phone || sbUser.phone || undefined,
      creatorId: dbUser?.creatorProfile?.id,
      organizationId: primaryOrg?.organizationId,
      orgRole: primaryOrg?.role,
    });

    try {
      await logAuditEvent({
        userId: dbUser?.id || sbUser.id,
        userRole: resolvedRole,
        action: 'SUPABASE_SESSION_SYNC',
        entityType: 'USER',
        entityId: dbUser?.id || sbUser.id,
      });
    } catch {}

    return NextResponse.json({
      success: true,
      message: 'Supabase session verified & synced',
      user: {
        id: dbUser?.id || sbUser.id,
        email: resolvedEmail,
        name: resolvedName,
        role: resolvedRole,
        phoneNumber: dbUser?.phone || sbUser.phone || undefined,
      },
    });
  } catch (error: any) {
    console.error('Supabase Session Sync API Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to verify Supabase session' },
      { status: 500 }
    );
  }
}
