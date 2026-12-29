import { createClient } from '@supabase/supabase-js';

/**
 * Service Role Admin client (SERVER-ONLY).
 * Bypasses Row Level Security (RLS) for server-only background processes:
 * - Payment webhook processing
 * - Financial ledger milestone settlement
 * - Storage object uploads
 *
 * NEVER expose SUPABASE_SERVICE_ROLE_KEY to the browser or public client!
 */
export function createAdminClient() {
  if (typeof window !== 'undefined') {
    throw new Error('SECURITY: createAdminClient() must never be called in a browser bundle.');
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!supabaseUrl || !serviceRoleKey) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[SECURITY] SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL is missing on server.');
    }
    // Safe non-privileged stub only when unconfigured locally so imports never crash builds
    return createClient(
      supabaseUrl || 'https://placeholder.supabase.co',
      serviceRoleKey || 'unconfigured-server-only-placeholder',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export const supabaseAdmin = createAdminClient();
