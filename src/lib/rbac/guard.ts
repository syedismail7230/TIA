// ============================================================================
// TIA API RBAC ROUTE GUARD HELPERS
// Enforces authenticated sessions and fine-grained role checks cleanly.
// ============================================================================

import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { isTiaStaff, type UserRole } from '@/lib/rbac/permissions';

export async function requireAuthenticatedUser(options?: { minimal?: boolean }) {
  const user = await getCurrentUser(options);
  if (!user) {
    return {
      authorized: false as const,
      user: null,
      response: NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      ),
    };
  }
  return {
    authorized: true as const,
    user,
    response: null,
  };
}

export async function requireRoles(allowedRoles: readonly UserRole[], options?: { minimal?: boolean }) {
  const authResult = await requireAuthenticatedUser(options);
  if (!authResult.authorized) return authResult;

  const userRole = authResult.user.role as UserRole;
  const isAllowed =
    allowedRoles.includes(userRole) ||
    userRole === 'TIA_SUPER_ADMIN' ||
    (allowedRoles.includes('TIA_SUPPORT') && isTiaStaff(userRole));

  if (!isAllowed) {
    return {
      authorized: false as const,
      user: null,
      response: NextResponse.json(
        { success: false, error: 'Forbidden: insufficient permissions for this resource' },
        { status: 403 }
      ),
    };
  }

  return authResult;
}
