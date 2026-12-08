'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { SupabaseAuthService } from '@/lib/services/supabase-auth.service';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await SupabaseAuthService.sendPasswordReset(email);
      setSent(true);
    } catch (err: any) {
      setError(err?.message || 'Unable to send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-viewport">
      <div className="auth-card">
        <div className="auth-form-pane">
          <div className="auth-header">
            <Link href="/" className="auth-brand">
              <img
                src="/logo-cropped.png"
                alt="The Influencer's Agency"
                className="auth-brand-logo-img"
              />
            </Link>
            <div className="auth-switch-prompt">
              <span>Remembered it?</span>
              <Link href="/login" className="auth-switch-btn">Sign in</Link>
            </div>
          </div>

          <div className="auth-body">
            <h1 className="auth-title">Reset your password</h1>
            <p className="auth-subtitle">
              Enter the email registered with your TIA account and Supabase Auth will send you a secure password recovery link.
            </p>

            {error && (
              <div className="auth-error-box">
                <span>{error}</span>
              </div>
            )}

            {sent ? (
              <div style={{
                padding: '16px',
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                color: '#1E40AF',
                fontSize: '13.5px',
                lineHeight: 1.5,
                marginBottom: '20px',
              }}>
                Recovery link sent to <strong>{email}</strong>. Open the link in your email to choose a new password.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-input-group">
                  <label className="auth-label">Account Email</label>
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="auth-input"
                  />
                </div>
                <button type="submit" disabled={loading} className="auth-submit-btn">
                  {loading ? 'Sending recovery email...' : 'Send Password Reset Link →'}
                </button>
              </form>
            )}
          </div>

          <div className="auth-footer">
            <Link href="/login" style={{ color: '#64748B', textDecoration: 'none' }}>Back to Login</Link>
            <Link href="/legal" style={{ color: '#64748B', textDecoration: 'none' }}>Legal</Link>
          </div>
        </div>

        <div className="auth-showcase-pane">
          <div className="auth-ambient-grid" />
          <div className="auth-glow-orb orb-1" />
          <div className="auth-glow-orb orb-2" />
          <div className="auth-showcase-content">
            <h2 className="auth-showcase-title">
              <span>Enterprise Security</span><br />
              <span style={{ color: '#0052FF', fontWeight: 600 }}>Powered by Supabase Auth.</span>
            </h2>
            <p className="auth-showcase-desc">
              Cryptographically signed recovery tokens protect your creator earnings, brand escrow wallets, and active campaign workspaces.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
