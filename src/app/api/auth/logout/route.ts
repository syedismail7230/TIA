import { NextResponse } from 'next/server';
import { clearSessionCookie, clearImpersonationState } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function POST() {
  clearSessionCookie();
  clearImpersonationState();
  return NextResponse.json({ message: 'Logged out successfully' });
}
