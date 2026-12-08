// ===================================================
// TIA - SUPABASE AUTHENTICATION CLIENT SERVICE
// Browser-side wrapper around @supabase/ssr client
// ===================================================

import { createClient } from '@/lib/supabase/client';

export type AllowedSignupRole = 'CREATOR' | 'BRAND_ADMIN' | 'BRAND_USER';

export interface SupabaseAuthUser {
  id: string;
  email: string | null;
  displayName: string | null;
  phone: string | null;
  role: AllowedSignupRole | string;
}

export class SupabaseAuthService {
  private static getClient() {
    return createClient();
  }

  /**
   * 1. Email & Password Sign In via Supabase Auth
   */
  static async signInWithEmail(email: string, password: string) {
    const supabase = this.getClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.toLowerCase().trim(),
      password,
    });
    if (error) throw error;
    return data;
  }

  /**
   * 2. Email & Password Sign Up via Supabase Auth
   */
  static async signUpWithEmail(params: {
    email: string;
    password: string;
    name: string;
    role: AllowedSignupRole;
    phone?: string;
    organizationName?: string;
    businessCategory?: string;
    country?: string;
  }) {
    const supabase = this.getClient();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { data, error } = await supabase.auth.signUp({
      email: params.email.toLowerCase().trim(),
      password: params.password,
      options: {
        emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
        data: {
          name: params.name,
          role: params.role,
          phone: params.phone,
          organizationName: params.organizationName,
          businessCategory: params.businessCategory,
          country: params.country || 'India',
        },
      },
    });
    if (error) throw error;
    return data;
  }

  /**
   * 3. Google OAuth Sign In via Supabase Auth
   * Verifies provider availability first to avoid redirecting to a raw JSON 400 page.
   */
  static async signInWithGoogle(role: AllowedSignupRole = 'CREATOR', next?: string) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      '';

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: supabaseAnonKey },
        });
        if (settingsRes.ok) {
          const settings = await settingsRes.json();
          if (settings?.external && settings.external.google === false) {
            throw new Error(
              `Google OAuth is not enabled yet in Supabase. Go to Supabase Dashboard → Authentication → Sign In / Providers → Google, toggle it ON with your Google Client ID/Secret, and add Authorized Redirect URI: ${supabaseUrl}/auth/v1/callback`
            );
          }
        }
      } catch (preflightErr: any) {
        if (preflightErr?.message?.includes('Google OAuth is not enabled')) {
          throw preflightErr;
        }
      }
    }

    const supabase = this.getClient();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const params = new URLSearchParams({ role });
    if (next && next.startsWith('/')) {
      params.set('next', next);
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${origin}/auth/callback?${params.toString()}`,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) throw error;
    return data;
  }

  /**
   * 4. Resend Email Confirmation Link via Supabase Auth
   */
  static async resendConfirmationEmail(email: string) {
    const supabase = this.getClient();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.toLowerCase().trim(),
      options: {
        emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
      },
    });
    if (error) throw error;
    return { success: true };
  }

  /**
   * 5. Send Password Reset Email via Supabase Auth
   */
  static async sendPasswordReset(email: string) {
    const supabase = this.getClient();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { error } = await supabase.auth.resetPasswordForEmail(email.toLowerCase().trim(), {
      redirectTo: origin ? `${origin}/auth/callback?next=/reset-password` : undefined,
    });
    if (error) throw error;
    return { success: true };
  }

  /**
   * 6. Update Password for Authenticated / Recovery Session
   */
  static async updatePassword(newPassword: string) {
    const supabase = this.getClient();
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
    return data;
  }

  /**
   * 7. Phone SMS OTP Sign In / Verify via Supabase Auth
   */
  static async sendPhoneOtp(phoneE164: string) {
    const supabase = this.getClient();
    const { data, error } = await supabase.auth.signInWithOtp({
      phone: phoneE164,
    });
    if (error) throw error;
    return data;
  }

  static async verifyPhoneOtp(phoneE164: string, token: string) {
    const supabase = this.getClient();
    const { data, error } = await supabase.auth.verifyOtp({
      phone: phoneE164,
      token,
      type: 'sms',
    });
    if (error) throw error;
    return data;
  }

  /**
   * 8. Sign Out from Supabase Auth & Clear Server Session
   */
  static async signOut() {
    const supabase = this.getClient();
    await supabase.auth.signOut().catch(() => {});
    if (typeof fetch !== 'undefined') {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
  }
}
