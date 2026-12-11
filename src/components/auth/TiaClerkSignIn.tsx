'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSignIn, useAuth, useClerk, useUser } from '@clerk/nextjs';
import { ActiveSessionNotice } from './ActiveSessionNotice';
import { Preloader } from '@/components/ui/Preloader';

function TiaClerkSignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clerk = useClerk();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { signIn, errors, fetchStatus } = useSignIn();
  const finalizingRef = useRef(false);
  const [redirecting, setRedirecting] = useState(false);

  const redirectParam = searchParams.get('redirect') || searchParams.get('redirect_url');
  const urlError = searchParams.get('error');
  const safeRedirect =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? redirectParam
      : null;

  const [mode, setMode] = useState<'SIGN_IN' | 'MFA_VERIFY' | 'FORGOT_EMAIL' | 'FORGOT_CODE' | 'FORGOT_NEW_PWD'>('SIGN_IN');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [mfaChannel, setMfaChannel] = useState<'email_code' | 'phone_code'>('email_code');
  const [error, setError] = useState(
    urlError === 'forbidden'
      ? 'Administrative privileges are required to access that workspace.'
      : urlError || ''
  );
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const isBusy = submitting || (clerk.loaded && fetchStatus === 'fetching');

  const getLiveSignInSnapshot = () => {
    const signalSnapshot = (clerk as any)?.__internal_state?.signInSignal?.();
    const liveSignIn =
      signalSnapshot?.signIn ?? (clerk.client as any)?.signIn ?? signIn;
    const liveErrors = signalSnapshot?.errors ?? errors;
    return { liveSignIn, liveErrors };
  };

  const getClerkErrorMsg = (err: any, fallback: string) => {
    const { liveErrors } = getLiveSignInSnapshot();
    const msg =
      err?.errors?.[0]?.longMessage ||
      err?.errors?.[0]?.message ||
      err?.longMessage ||
      err?.message ||
      liveErrors?.fields?.identifier?.message ||
      liveErrors?.fields?.password?.message ||
      liveErrors?.fields?.code?.message ||
      liveErrors?.global?.[0]?.message ||
      errors?.fields?.identifier?.message ||
      errors?.fields?.password?.message ||
      errors?.fields?.code?.message ||
      errors?.global?.[0]?.message ||
      fallback;
    return typeof msg === 'string' ? msg.replace(/\bclerk(?:'s)?\b/gi, 'TIA') : fallback;
  };

  const resolveDestination = async (): Promise<string> => {
    if (safeRedirect) return safeRedirect;
    try {
      const meRes = await fetch('/api/auth/me');
      if (meRes.ok) {
        const meData = await meRes.json();
        const role = String(meData?.user?.role || '');
        if (role.startsWith('TIA_')) return '/admin';
        if (role.startsWith('BRAND_')) return '/brand';
        if (role === 'CREATOR') return '/creator';
      }
    } catch {}
    const metaRole = String(user?.publicMetadata?.role || user?.unsafeMetadata?.role || '');
    if (metaRole.startsWith('TIA_')) return '/admin';
    if (metaRole.startsWith('BRAND_')) return '/brand';
    return '/creator';
  };

  useEffect(() => {
    if (!isSignedIn || urlError === 'forbidden' || finalizingRef.current) return;
    let active = true;
    setRedirecting(true);
    resolveDestination().then((target) => {
      if (active) {
        router.replace(target);
      }
    });
    return () => {
      active = false;
    };
  }, [isSignedIn, urlError]);

  const finalizeAndRedirect = async () => {
    finalizingRef.current = true;
    setRedirecting(true);
    const { liveSignIn } = getLiveSignInSnapshot();
    const activeSignIn = (liveSignIn ?? signIn) as typeof signIn;
    try {
      await activeSignIn.finalize({
        navigate: async ({ session, decorateUrl }) => {
          if (session?.currentTask) {
            const taskUrl = decorateUrl(`/sign-in/tasks/${session.currentTask.key}`);
            window.location.href = taskUrl;
            return;
          }

          const target = await resolveDestination();
          const decorated = decorateUrl(target);
          if (decorated.startsWith('http')) {
            window.location.href = decorated;
          } else {
            router.replace(decorated);
          }
        },
      });
    } catch (err) {
      finalizingRef.current = false;
      setRedirecting(false);
      throw err;
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
      setError('Authentication is temporarily unavailable. Please try again later.');
      return;
    }
    if (!clerk.loaded || !signIn) {
      setError('Authentication service is still initializing. Please refresh the page and try again.');
      return;
    }

    setSubmitting(true);

    try {
      const { error: pwdErr } = await Promise.race([
        signIn.password({
          identifier: identifier.trim(),
          password,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Sign-in timed out. Please check your connection and try again.')), 15000)
        ),
      ]);

      if (pwdErr) {
        setError(getClerkErrorMsg(pwdErr, 'Invalid email or password.'));
        return;
      }

      const { liveSignIn } = getLiveSignInSnapshot();
      const status = liveSignIn?.status ?? signIn.status;

      if (status === 'complete') {
        await finalizeAndRedirect();
        return;
      }

      if (status === 'needs_second_factor' || status === 'needs_client_trust') {
        const factors = (liveSignIn?.supportedSecondFactors || signIn.supportedSecondFactors || []) as Array<{ strategy: string }>;
        const hasEmail = factors.some((f) => f.strategy === 'email_code');
        const hasPhone = factors.some((f) => f.strategy === 'phone_code');
        const activeSignIn = liveSignIn ?? signIn;

        if (hasEmail || !hasPhone) {
          setMfaChannel('email_code');
          await activeSignIn.mfa.sendEmailCode();
          setSuccessMsg('We sent a 6-digit security verification code to your email.');
        } else {
          setMfaChannel('phone_code');
          await activeSignIn.mfa.sendPhoneCode();
          setSuccessMsg('We sent a 6-digit security verification code to your phone.');
        }
        setResendCooldown(30);
        setMode('MFA_VERIFY');
        return;
      }

      setError('Additional verification is required to complete sign-in.');
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Unable to sign in. Please verify your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMfaCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res =
        mfaChannel === 'phone_code'
          ? await signIn.mfa.verifyPhoneCode({ code: otpCode.trim() })
          : await signIn.mfa.verifyEmailCode({ code: otpCode.trim() });

      if (res.error) {
        setError(getClerkErrorMsg(res.error, 'Invalid verification code.'));
        return;
      }

      const { liveSignIn } = getLiveSignInSnapshot();
      if ((liveSignIn?.status ?? signIn.status) === 'complete') {
        await finalizeAndRedirect();
      }
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Verification failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const { error: ssoErr } = await signIn.sso({
        strategy: 'oauth_google',
        redirectUrl: safeRedirect || '/login',
        redirectCallbackUrl: '/sso-callback',
      });
      if (ssoErr) {
        setError(getClerkErrorMsg(ssoErr, 'Google sign-in could not be initiated.'));
        setSubmitting(false);
      }
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Google sign-in was cancelled.'));
      setSubmitting(false);
    }
  };

  const handleStartForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const createRes = await signIn.create({ identifier: identifier.trim() });
      if (createRes.error) {
        setError(getClerkErrorMsg(createRes.error, 'Account not found for that email.'));
        return;
      }
      const sendRes = await signIn.resetPasswordEmailCode.sendCode();
      if (sendRes.error) {
        setError(getClerkErrorMsg(sendRes.error, 'Failed to send password reset code.'));
        return;
      }
      setOtpCode('');
      setSuccessMsg(`Sent a 6-digit password reset code to ${identifier.trim()}.`);
      setResendCooldown(30);
      setMode('FORGOT_CODE');
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Failed to initiate password reset.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendMfaCode = async () => {
    if (resendingOtp || resendCooldown > 0) return;
    setError('');
    setResendingOtp(true);
    try {
      const { liveSignIn } = getLiveSignInSnapshot();
      const activeSignIn = (liveSignIn ?? signIn) as typeof signIn;
      const resendRes =
        mfaChannel === 'phone_code'
          ? await activeSignIn.mfa.sendPhoneCode()
          : await activeSignIn.mfa.sendEmailCode();

      if (resendRes?.error) {
        setError(getClerkErrorMsg(resendRes.error, 'Unable to resend OTP right now. Please try again.'));
        return;
      }

      setSuccessMsg(
        mfaChannel === 'phone_code'
          ? 'A new 6-digit security OTP has been sent to your phone.'
          : 'A new 6-digit security OTP has been sent to your email.'
      );
      setResendCooldown(30);
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Failed to resend verification code.'));
    } finally {
      setResendingOtp(false);
    }
  };

  const handleResendResetCode = async () => {
    if (resendingOtp || resendCooldown > 0) return;
    setError('');
    setResendingOtp(true);
    try {
      const resendRes = await signIn.resetPasswordEmailCode.sendCode();
      if (resendRes?.error) {
        setError(getClerkErrorMsg(resendRes.error, 'Failed to resend password reset OTP.'));
        return;
      }
      setSuccessMsg(`Resent 6-digit password reset code to ${identifier.trim()}.`);
      setResendCooldown(30);
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Failed to resend password reset OTP.'));
    } finally {
      setResendingOtp(false);
    }
  };

  const handleVerifyResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await signIn.resetPasswordEmailCode.verifyCode({ code: otpCode.trim() });
      if (res.error) {
        setError(getClerkErrorMsg(res.error, 'Invalid reset code.'));
        return;
      }
      setMode('FORGOT_NEW_PWD');
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Reset code verification failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword });
      if (res.error) {
        setError(getClerkErrorMsg(res.error, 'Unable to update password.'));
        return;
      }
      const { liveSignIn } = getLiveSignInSnapshot();
      if ((liveSignIn?.status ?? signIn.status) === 'complete') {
        await finalizeAndRedirect();
      }
    } catch (err: any) {
      setError(getClerkErrorMsg(err, 'Unable to reset password.'));
    } finally {
      setSubmitting(false);
    }
  };

  if ((redirecting || isSignedIn) && urlError !== 'forbidden') {
    return <Preloader fullScreen label="Signing you in..." />;
  }

  if (isSignedIn && urlError === 'forbidden') {
    const metaRole = String(user?.publicMetadata?.role || user?.unsafeMetadata?.role || '');
    const ownHref = metaRole.startsWith('BRAND_') ? '/brand' : '/creator';
    return (
      <ActiveSessionNotice
        message="Administrative privileges are required for that workspace."
        ctaLabel="Return to Workspace →"
        ctaHref={ownHref}
      />
    );
  }

  return (
    <div className="auth-viewport">
      <div className="auth-card">
        {/* LEFT COLUMN: TIA LOGIN FORM (POWERED BY CLERK) */}
        <div className="auth-form-pane">
          {/* Header */}
          <div className="auth-header">
            <Link href="/" className="auth-brand">
              <img
                src="/logo-cropped.png"
                alt="The Influencer's Agency"
                className="auth-brand-logo-img auth-brand-logo-dark"
              />
              <img
                src="/logo-white-cropped.png"
                alt="The Influencer's Agency"
                className="auth-brand-logo-img auth-brand-logo-light"
              />
            </Link>

            <div className="auth-switch-prompt">
              <span>Don&apos;t have an account?</span>
              <Link href="/register" className="auth-switch-btn">Sign up</Link>
            </div>
          </div>

          {/* Body Content */}
          <div className="auth-body">
            <h1 className="auth-title">
              {mode === 'SIGN_IN' && 'Welcome back to TIA'}
              {mode === 'MFA_VERIFY' && 'Verify your identity'}
              {(mode === 'FORGOT_EMAIL' || mode === 'FORGOT_CODE' || mode === 'FORGOT_NEW_PWD') && 'Reset your password'}
            </h1>
            <p className="auth-subtitle">
              {mode === 'SIGN_IN' && 'Sign in to manage your creator deals, campaigns & deliverables.'}
              {mode === 'MFA_VERIFY' && 'Enter the 6-digit verification code sent to complete your sign-in.'}
              {mode === 'FORGOT_EMAIL' && 'Enter your email address to receive a password recovery code.'}
              {mode === 'FORGOT_CODE' && 'Enter the 6-digit recovery code sent to your email.'}
              {mode === 'FORGOT_NEW_PWD' && 'Choose a strong new password for your TIA account.'}
            </p>

            {/* Error Message Box */}
            {error && (
              <div className="auth-error-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {/* Success Message Box */}
            {successMsg && (
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 16px',
                  background: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  borderRadius: '12px',
                  color: '#1E40AF',
                  fontSize: '13px',
                  marginBottom: '16px',
                  boxSizing: 'border-box',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0052FF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'SIGN_IN' && (
              <div style={{ width: '100%' }}>
                {/* Social 1-Click Button */}
                <div className="auth-social-stack">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isBusy}
                    className="auth-social-btn"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                </div>

                <div className="auth-divider">
                  <span className="auth-divider-text">Or sign in with email</span>
                </div>

                {/* Email / Password Form */}
                <form onSubmit={handlePasswordSignIn} className="auth-form">
                  <div className="auth-input-group">
                    <label className="auth-label">Business / Personal Email</label>
                    <input
                      type="text"
                      required
                      placeholder="name@company.com or username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="auth-input"
                    />
                  </div>

                  <div className="auth-input-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="auth-label">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setSuccessMsg('');
                          setMode('FORGOT_EMAIL');
                        }}
                        style={{ fontSize: '11.5px', color: '#0052FF', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="auth-password-wrapper">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="auth-input"
                        style={{ paddingRight: '40px' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="auth-password-toggle-btn"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  <button type="submit" disabled={isBusy} className="auth-submit-btn">
                    {isBusy ? 'Signing in...' : 'Sign In to Dashboard →'}
                  </button>
                </form>
              </div>
            )}

            {mode === 'MFA_VERIFY' && (
              <form onSubmit={handleVerifyMfaCode} className="auth-form" style={{ width: '100%' }}>
                <div className="auth-input-group">
                  <label className="auth-label">6-Digit Security Code</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="auth-input"
                  />
                </div>
                <button type="submit" disabled={isBusy} className="auth-submit-btn">
                  {isBusy ? 'Verifying...' : 'Verify & Sign In →'}
                </button>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setMode('SIGN_IN')}
                    style={{ background: 'none', border: 'none', color: '#64748B', fontSize: '12px', cursor: 'pointer', padding: 0 }}
                  >
                    ← Back to Sign In
                  </button>
                  <button
                    type="button"
                    onClick={handleResendMfaCode}
                    disabled={resendingOtp || resendCooldown > 0}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: resendingOtp || resendCooldown > 0 ? '#94A3B8' : '#0052FF',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: resendingOtp || resendCooldown > 0 ? 'not-allowed' : 'pointer',
                      padding: 0,
                    }}
                  >
                    {resendingOtp
                      ? 'Sending OTP...'
                      : resendCooldown > 0
                      ? `Resend OTP in ${resendCooldown}s`
                      : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            {mode === 'FORGOT_EMAIL' && (
              <form onSubmit={handleStartForgotPassword} className="auth-form" style={{ width: '100%' }}>
                <div className="auth-input-group">
                  <label className="auth-label">Account Email</label>
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="auth-input"
                  />
                </div>
                <button type="submit" disabled={isBusy} className="auth-submit-btn">
                  {isBusy ? 'Sending reset code...' : 'Send Recovery Code →'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('SIGN_IN')}
                  style={{ background: 'none', border: 'none', color: '#64748B', fontSize: '12px', cursor: 'pointer', marginTop: '8px' }}
                >
                  ← Back to Sign In
                </button>
              </form>
            )}

            {mode === 'FORGOT_CODE' && (
              <form onSubmit={handleVerifyResetCode} className="auth-form" style={{ width: '100%' }}>
                <div className="auth-input-group">
                  <label className="auth-label">6-Digit Recovery Code</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="auth-input"
                  />
                </div>
                <button type="submit" disabled={isBusy} className="auth-submit-btn">
                  {isBusy ? 'Verifying code...' : 'Verify Code →'}
                </button>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setMode('SIGN_IN')}
                    style={{ background: 'none', border: 'none', color: '#64748B', fontSize: '12px', cursor: 'pointer', padding: 0 }}
                  >
                    ← Back to Sign In
                  </button>
                  <button
                    type="button"
                    onClick={handleResendResetCode}
                    disabled={resendingOtp || resendCooldown > 0}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: resendingOtp || resendCooldown > 0 ? '#94A3B8' : '#0052FF',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: resendingOtp || resendCooldown > 0 ? 'not-allowed' : 'pointer',
                      padding: 0,
                    }}
                  >
                    {resendingOtp
                      ? 'Sending OTP...'
                      : resendCooldown > 0
                      ? `Resend OTP in ${resendCooldown}s`
                      : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            {mode === 'FORGOT_NEW_PWD' && (
              <form onSubmit={handleSubmitNewPassword} className="auth-form" style={{ width: '100%' }}>
                <div className="auth-input-group">
                  <label className="auth-label">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Create a strong new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="auth-input"
                  />
                </div>
                <button type="submit" disabled={isBusy} className="auth-submit-btn">
                  {isBusy ? 'Updating password...' : 'Save Password & Sign In →'}
                </button>
              </form>
            )}
          </div>

          {/* Footer Links */}
          <div className="auth-footer">
            <Link href="/legal" style={{ color: '#64748B', textDecoration: 'none' }}>Legal</Link>
            <Link href="/pricing" style={{ color: '#64748B', textDecoration: 'none' }}>Pricing</Link>
            <span className="auth-lang" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span>ENG</span>
            </span>
          </div>
        </div>

        {/* RIGHT COLUMN: DYNAMIC ANIMATED SHOWCASE PANE */}
        <div className="auth-showcase-pane">
          <div className="auth-ambient-grid" />
          <div className="auth-glow-orb orb-1" />
          <div className="auth-glow-orb orb-2" />
          <div className="auth-glow-orb orb-3" />

          <div className="auth-showcase-content" style={{ animation: 'fadeIn 0.3s ease' }}>
            <h2 className="auth-showcase-title">
              <span>The Intelligence Operating System</span><br />
              <span style={{ color: '#0052FF', fontWeight: 600 }}>for Modern Creators &amp; Brands.</span>
            </h2>
            <p className="auth-showcase-desc">
              100% Payment Protection, 72h deliverable review SLAs, automated 5% commission settlement, and verified audience demographics across 500,000+ creators.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TiaClerkSignIn() {
  return (
    <Suspense fallback={<Preloader fullScreen />}>
      <TiaClerkSignInContent />
    </Suspense>
  );
}
