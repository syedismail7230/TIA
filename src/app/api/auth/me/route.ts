import { NextResponse } from 'next/server';
import { clearSessionCookie, clearImpersonationState, getCurrentUser } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const supabase = createServerSupabaseClient();
    await supabase.auth.signOut();
  } catch {}
  clearSessionCookie();
  clearImpersonationState();
  return NextResponse.json({ message: 'Logged out successfully' });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user });
}
