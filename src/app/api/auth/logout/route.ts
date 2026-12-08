import { NextResponse } from 'next/server';
import { clearSessionCookie, clearImpersonationState } from '@/lib/auth/session';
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
