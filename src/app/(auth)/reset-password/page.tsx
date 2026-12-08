'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SupabaseAuthService } from '@/lib/services/supabase-auth.service';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await SupabaseAuthService.updatePassword(password);
      setDone(true);
      setTimeout(() => {
        router.push('/login');
      }, 1500);
    } catch (err: any) {
      setError(err?.message || 'Unable to update password. Please request a fresh reset link.');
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
              <Link href="/login" className="auth-switch-btn">Sign in</Link>
            </div>
          </div>

          <div className="auth-body">
            <h1 className="auth-title">Set a new password</h1>
            <p className="auth-subtitle">
              Choose a strong password for your TIA account.
            </p>

            {error && (
              <div className="auth-error-box">
                <span>{error}</span>
              </div>
            )}

            {done ? (
              <div style={{
                padding: '16px',
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                color: '#047857',
                fontSize: '13.5px',
              }}>
                Password updated successfully! Redirecting you to Sign In...
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-input-group">
                  <label className="auth-label">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="auth-input"
                  />
                </div>
                <div className="auth-input-group">
                  <label className="auth-label">Confirm Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="auth-input"
                  />
                </div>
                <button type="submit" disabled={loading} className="auth-submit-btn">
                  {loading ? 'Updating password...' : 'Update Password →'}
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
          <div className="auth-showcase-content">
            <h2 className="auth-showcase-title">
              <span>Account Recovery</span><br />
              <span style={{ color: '#0052FF', fontWeight: 600 }}>Secured by Supabase Auth.</span>
            </h2>
          </div>
        </div>
      </div>
    </div>
  );
}
