'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSignUp, useAuth, useClerk, useUser, useReverification } from '@clerk/nextjs';
import { Eye, EyeOff, Mail, Phone } from 'lucide-react';
import { Preloader } from '@/components/ui/Preloader';
import {
  isVerifiedExternalAccount,
  SOCIAL_PROVIDER_CONFIG,
} from '@/lib/social/scopes';
import {
  linkExternalAccountWithFallback,
  sanitizeSocialUiError,
} from '@/lib/social/client-oauth';

async function withClerkTimeout<T>(promise: Promise<T>, label: string, timeoutMs = 15000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timed out. Please check your connection and try again.`)),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function TiaClerkSignUpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clerk = useClerk();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { signUp, errors, fetchStatus } = useSignUp();
  const finalizingRef = useRef(false);
  const [redirecting, setRedirecting] = useState(false);

  const createExternalAccountWithReverify = useReverification(
    (params: {
      strategy: typeof SOCIAL_PROVIDER_CONFIG[keyof typeof SOCIAL_PROVIDER_CONFIG]['strategy'];
      redirectUrl: string;
      additionalScopes?: string[];
    }) => {
      if (!user) {
        throw new Error('Please finish signing in before linking social accounts.');
      }
      return user.createExternalAccount(params);
    }
  );

  const roleParam = searchParams.get('role');
  const stepParam = searchParams.get('step');
  const initialRole = roleParam === 'BRAND_ADMIN' ? 'BRAND_ADMIN' : 'CREATOR';

  const [role, setRole] = useState<'CREATOR' | 'BRAND_ADMIN'>(initialRole);
  const [step, setStep] = useState<1 | 2 | 'VERIFY_EMAIL' | 'VERIFY_PHONE' | 3>(
    stepParam === '3' && initialRole === 'CREATOR' ? 3 : 1
  );

  useEffect(() => {
    if (roleParam === 'CREATOR') setRole('CREATOR');
    else if (roleParam === 'BRAND_ADMIN') setRole('BRAND_ADMIN');
  }, [roleParam]);

  useEffect(() => {
    if (stepParam === '3' && role === 'CREATOR') {
      setStep(3);
    }
  }, [stepParam, role]);

  // Step 1: Credentials
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);

  // Step 2: Role-Specific Profile Details
  const [companyName, setCompanyName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Fashion & Apparel');
  const [contactName, setContactName] = useState('');
  const [campaignBudget, setCampaignBudget] = useState('₹50,000 - ₹2,00,000');

  const [creatorName, setCreatorName] = useState('');
  const [contentNiche, setContentNiche] = useState('Tech & AI');
  const [gender, setGender] = useState('Male');
  const [age, setAge] = useState('24');

  // Verification Codes
  const [verificationCode, setVerificationCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  // Step 3: Real Clerk External Accounts
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);
  const [directMetaConnected, setDirectMetaConnected] = useState<{
    handle: string;
    audience: string;
  } | null>(null);

  useEffect(() => {
    if (!isSignedIn || step !== 3) return;
    let active = true;

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const metaErr = params.get('ig_error') || params.get('meta_error');
      const metaOk = params.get('ig_connected') || params.get('meta_connected');
      if (metaErr) {
        setError(`Instagram & Facebook connection failed: ${metaErr}`);
      }
      if (metaErr || metaOk) {
        params.delete('ig_error');
        params.delete('ig_connected');
        params.delete('meta_error');
        params.delete('meta_connected');
        const qs = params.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${qs ? `?${qs}` : ''}`
        );
      }
    }

    (async () => {
      try {
        const res = await fetch('/api/social/sync-all', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = await res.json();
        const ig = data?.results?.instagram;
        const fb = data?.results?.facebook;
        const providers: string[] = Array.isArray(data?.linkedProviders)
          ? data.linkedProviders
          : [];
        if (
          providers.includes('instagram') ||
          providers.includes('facebook') ||
          ig?.status === 'connected' ||
          fb?.status === 'connected'
        ) {
          const followers = ig?.followers ?? fb?.followers ?? 0;
          setDirectMetaConnected({
            handle: ig?.handle || fb?.handle || 'Meta Connected',
            audience: followers > 0 ? `${followers.toLocaleString()} followers` : 'Connected',
          });
        }
      } catch {
        // Non-fatal hydration
      }
    })();

    return () => {
      active = false;
    };
  }, [isSignedIn, step]);

  const connectedSocials = useMemo(() => {
    const accounts = user?.externalAccounts ?? [];
    const findBy = (pred: (p: string) => boolean) => {
      const match = accounts.find(
        (a) => isVerifiedExternalAccount(a) && pred(String(a.provider).toLowerCase())
      );
      if (!match) return null;
      const handle =
        match.username ||
        match.emailAddress ||
        `${match.provider} linked`;
      return {
        handle,
        verified: true,
        audience: 'Connected',
        engagement: '',
      };
    };
    const clerkIg = findBy((p) => p.includes('instagram') || p.includes('facebook'));
    return {
      instagram:
        clerkIg ||
        (directMetaConnected
          ? {
              handle: directMetaConnected.handle,
              verified: true,
              audience: directMetaConnected.audience,
              engagement: '',
            }
          : null),
      youtube: findBy((p) => p.includes('google') || p.includes('youtube')),
      twitter: findBy((p) => p === 'x' || p === 'oauth_x' || p.includes('twitter')),
    };
  }, [user?.externalAccounts, directMetaConnected]);

  const isBusy = submitting || (clerk.loaded && fetchStatus === 'fetching');
  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const hasMinLength = password.length >= 6;
  const hasUpperLower = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);
  const passwordScore = [hasMinLength, hasUpperLower, hasNumber, hasSpecial].filter(Boolean).length;

  const getPasswordStrengthMeta = () => {
    if (!password) return { label: 'Empty', color: '#94A3B8', levelClass: '' };
    if (passwordScore === 1) return { label: 'Weak', color: '#F59E0B', levelClass: 'filled-weak' };
    if (passwordScore === 2) return { label: 'Fair', color: '#3B82F6', levelClass: 'filled-good' };
    if (passwordScore === 3) return { label: 'Good', color: '#0052FF', levelClass: 'filled-good' };
    return { label: 'Strong & Secure ✓', color: '#0052FF', levelClass: 'filled-strong' };
  };

  const strengthMeta = getPasswordStrengthMeta();

  const getLiveSignUpSnapshot = () => {
    const signalSnapshot = (clerk as any)?.__internal_state?.signUpSignal?.();
    const liveSignUp =
      signalSnapshot?.signUp ?? (clerk.client as any)?.signUp ?? signUp;
    const liveErrors = signalSnapshot?.errors ?? errors;
    return { liveSignUp, liveErrors };
  };

  const getClerkError = (err: any, fallback: string) => {
    const { liveErrors } = getLiveSignUpSnapshot();
    const msg =
      err?.errors?.[0]?.longMessage ||
      err?.errors?.[0]?.message ||
      err?.longMessage ||
      err?.message ||
      liveErrors?.fields?.emailAddress?.message ||
      liveErrors?.fields?.username?.message ||
      liveErrors?.fields?.phoneNumber?.message ||
      liveErrors?.fields?.password?.message ||
      liveErrors?.fields?.code?.message ||
      liveErrors?.global?.[0]?.message ||
      errors?.fields?.emailAddress?.message ||
      errors?.fields?.username?.message ||
      errors?.fields?.phoneNumber?.message ||
      errors?.fields?.password?.message ||
      errors?.fields?.code?.message ||
      errors?.global?.[0]?.message ||
      fallback;
    return typeof msg === 'string' ? msg.replace(/\bclerk(?:'s)?\b/gi, 'TIA') : fallback;
  };

  const ensureClerkReady = (): string | null => {
    if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
      return 'Authentication is temporarily unavailable. Please try again later.';
    }
    if (!clerk.loaded || !signUp) {
      return 'Authentication service is still initializing. Please refresh the page and try again.';
    }
    return null;
  };

  const advanceSignUpLifecycle = async () => {
    const { liveSignUp } = getLiveSignUpSnapshot();
    const activeSignUp = liveSignUp ?? signUp;
    const status = activeSignUp?.status;

    if (status === 'complete') {
      if (role !== 'CREATOR') {
        finalizingRef.current = true;
        setRedirecting(true);
      }
      await withClerkTimeout(
        activeSignUp.finalize({
          navigate: async ({ decorateUrl }: { decorateUrl: (path: string) => string }) => {
            if (role === 'CREATOR') {
              setStep(3);
              return;
            }
            const url = decorateUrl('/brand');
            if (url.startsWith('http')) window.location.href = url;
            else {
              router.replace(url);
            }
          },
        }),
        'Session activation'
      );
      return;
    }

    if (status === 'missing_requirements') {
      const unverified = activeSignUp?.unverifiedFields || [];
      if (unverified.includes('email_address')) {
        setVerificationCode('');
        setStatusMsg(`We sent a 6-digit verification code to ${email.trim()}.`);
        const { error: sendEmailErr } = await withClerkTimeout<{ error: any }>(
          activeSignUp.verifications.sendEmailCode(),
          'Sending email verification code'
        );
        if (sendEmailErr) {
          setError(getClerkError(sendEmailErr, 'Unable to send email verification code.'));
          return;
        }
        setResendCooldown(30);
        setStep('VERIFY_EMAIL');
        return;
      }
      if (unverified.includes('phone_number')) {
        setVerificationCode('');
        setStatusMsg(`We sent a 6-digit SMS verification code to ${countryCode}${phoneNumber.replace(/\D/g, '')}.`);
        const { error: sendPhoneErr } = await withClerkTimeout<{ error: any }>(
          activeSignUp.verifications.sendPhoneCode(),
          'Sending SMS verification code'
        );
        if (sendPhoneErr) {
          setError(getClerkError(sendPhoneErr, 'Unable to send SMS verification code.'));
          return;
        }
        setResendCooldown(30);
        setStep('VERIFY_PHONE');
        return;
      }

      const missing = activeSignUp?.missingFields || [];
      if (missing.length > 0) {
        setError(`Additional required fields needed: ${missing.join(', ')}`);
        return;
      }
    }

    setError(
      status
        ? `Sign-up stopped in unexpected state "${status}". Please review your details and try again.`
        : 'Unable to advance registration. Please review your details and try again.'
    );
  };

  const handleResendSignUpCode = async (channel: 'email' | 'phone') => {
    if (resendingCode || resendCooldown > 0) return;
    setError('');
    setResendingCode(true);
    try {
      const { liveSignUp } = getLiveSignUpSnapshot();
      const activeSignUp = (liveSignUp ?? signUp) as typeof signUp;
      const res = await withClerkTimeout<{ error: any }>(
        channel === 'email'
          ? activeSignUp.verifications.sendEmailCode()
          : activeSignUp.verifications.sendPhoneCode(),
        channel === 'email' ? 'Resending email code' : 'Resending SMS OTP'
      );
      if (res?.error) {
        setError(getClerkError(res.error, 'Unable to resend verification code. Please try again.'));
        return;
      }
      setStatusMsg(
        channel === 'email'
          ? `A new 6-digit verification code has been sent to ${email.trim()}.`
          : `A new 6-digit SMS OTP has been sent to ${countryCode}${phoneNumber.replace(/\D/g, '')}.`
      );
      setResendCooldown(30);
    } catch (err: any) {
      setError(getClerkError(err, 'Unable to resend verification code.'));
    } finally {
      setResendingCode(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError('');
    setSubmitting(true);
    try {
      const target = role === 'CREATOR' ? '/creator' : '/brand';
      const { error: ssoErr } = await signUp.sso({
        strategy: 'oauth_google',
        redirectUrl: target,
        redirectCallbackUrl: '/sso-callback',
        unsafeMetadata: {
          role,
        },
      });
      if (ssoErr) {
        setError(getClerkError(ssoErr, 'Google sign-up could not be initiated.'));
        setSubmitting(false);
      }
    } catch (err: any) {
      setError(getClerkError(err, 'Google sign-up failed.'));
      setSubmitting(false);
    }
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !isValidEmail(email)) {
      setError(role === 'BRAND_ADMIN' ? 'Please enter a valid work email (e.g. name@brand.com).' : 'Please enter a valid email address.');
      return;
    }
    if (!username || username.trim().length < 4) {
      setError('Username must be at least 4 characters (letters, numbers, or underscores).');
      return;
    }
    if (phoneNumber.replace(/\D/g, '').length < 8) {
      setError('Please enter a valid mobile number for verification.');
      return;
    }
    const clerkMinLen = Number((clerk as any)?.__internal_environment?.userSettings?.passwordSettings?.minLength);
    const minPasswordLen = clerkMinLen && clerkMinLen >= 6 ? Math.min(clerkMinLen, 6) : 6;
    if (!password || password.length < minPasswordLen) {
      setError(`Password must be at least ${minPasswordLen} characters long.`);
      return;
    }
    if (!agreedTerms) {
      setError('You must agree to the Terms of Service and Privacy Policy to proceed.');
      return;
    }

    setStep(2);
  };

  const handleStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (role === 'BRAND_ADMIN') {
      if (!companyName || companyName.trim().length < 2) {
        setError('Please enter your Company or Organization Name.');
        return;
      }
      if (!contactName || contactName.trim().length < 2) {
        setError('Please enter the contact person name.');
        return;
      }
    } else {
      if (!creatorName || creatorName.trim().length < 2) {
        setError('Please enter your Creator / Stage Name.');
        return;
      }
      const ageNum = parseInt(age, 10);
      if (isNaN(ageNum) || ageNum < 18) {
        setError('You must be at least 18 years old to execute advertising agreements.');
        return;
      }
    }

    const notReadyMsg = ensureClerkReady();
    if (notReadyMsg) {
      setError(notReadyMsg);
      return;
    }

    setSubmitting(true);
    try {
      const displayName = role === 'BRAND_ADMIN' ? contactName.trim() : creatorName.trim();
      const nameParts = displayName.split(/\s+/);
      const firstName = nameParts[0] || displayName;
      const lastName = nameParts.slice(1).join(' ') || undefined;
      const cleanPhoneE164 = `${countryCode}${phoneNumber.replace(/\D/g, '')}`;

      const baseSignUpPayload = {
        emailAddress: email.toLowerCase().trim(),
        username: username.trim(),
        password,
        firstName,
        lastName,
        unsafeMetadata: {
          role,
          country: 'India',
          phoneNumber: cleanPhoneE164,
          ...(role === 'BRAND_ADMIN'
            ? {
                organizationName: companyName.trim(),
                businessCategory,
                campaignBudget,
              }
            : {
                contentNiche,
                gender,
                age: parseInt(age, 10),
              }),
        },
      };

      const phoneAttrEnabled =
        (clerk as any)?.__internal_environment?.userSettings?.attributes?.phone_number?.enabled !== false;

      let { error: signUpErr } = await withClerkTimeout(
        signUp.password(
          phoneAttrEnabled
            ? { ...baseSignUpPayload, phoneNumber: cleanPhoneE164 }
            : baseSignUpPayload
        ),
        'Creating account'
      );

      // Fallback if instance disables top-level phone_number dynamically
      if (signUpErr && phoneAttrEnabled) {
        const errText = getClerkError(signUpErr, '');
        if (/phone|unknown parameter|not a valid parameter/i.test(errText)) {
          const retryRes = await withClerkTimeout(
            signUp.password(baseSignUpPayload),
            'Creating account'
          );
          signUpErr = retryRes.error;
        }
      }

      if (signUpErr) {
        setError(getClerkError(signUpErr, 'Unable to create account. Please review your details.'));
        return;
      }

      await advanceSignUpLifecycle();
    } catch (err: any) {
      setError(getClerkError(err, 'Failed to create account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const activeSignUp = getLiveSignUpSnapshot().liveSignUp ?? signUp;
      const res = await withClerkTimeout<{ error: any }>(
        activeSignUp.verifications.verifyEmailCode({ code: verificationCode.trim() }),
        'Verifying email code'
      );
      if (res.error) {
        setError(getClerkError(res.error, 'Invalid email verification code.'));
        return;
      }
      await advanceSignUpLifecycle();
    } catch (err: any) {
      setError(getClerkError(err, 'Email verification failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPhoneCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const activeSignUp = getLiveSignUpSnapshot().liveSignUp ?? signUp;
      const res = await withClerkTimeout<{ error: any }>(
        activeSignUp.verifications.verifyPhoneCode({ code: verificationCode.trim() }),
        'Verifying phone code'
      );
      if (res.error) {
        setError(getClerkError(res.error, 'Invalid SMS verification code.'));
        return;
      }
      await advanceSignUpLifecycle();
    } catch (err: any) {
      setError(getClerkError(err, 'Phone verification failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectConnectPlatform = async (platform: 'instagram' | 'youtube' | 'twitter') => {
    if (!user) {
      setError('Please finish signing in before linking social accounts.');
      return;
    }

    if (platform === 'instagram') {
      setError('');
      setConnectingPlatform('instagram');
      const returnTo = encodeURIComponent('/register?role=CREATOR&step=3');
      window.location.href = `/api/social/instagram/connect?returnTo=${returnTo}`;
      return;
    }

    const providerKey =
      platform === 'youtube' ? 'youtube' : 'x';
    const cfg = SOCIAL_PROVIDER_CONFIG[providerKey];

    setError('');
    setConnectingPlatform(platform);

    try {
      const redirectUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/register?role=CREATOR&step=3`
          : '/register?role=CREATOR&step=3';

      const ext = await linkExternalAccountWithFallback(
        createExternalAccountWithReverify,
        {
          strategy: cfg.strategy,
          redirectUrl,
          additionalScopes: cfg.requiredScopes,
        }
      );

      const target = ext?.verification?.externalVerificationRedirectURL;
      if (target) {
        window.location.href = target.toString();
        return;
      }

      await user.reload();
    } catch (err: any) {
      if (err?.code === 'reverification_cancelled') {
        setError(`${cfg.label} verification was cancelled.`);
        return;
      }
      setError(
        sanitizeSocialUiError(
          err,
          `${cfg.label} connection is currently unavailable. Please try again shortly.`
        )
      );
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handleFinishCreator = () => {
    router.push('/creator?tab=social-media');
    router.refresh();
  };

  const totalSteps = role === 'CREATOR' ? 3 : 2;

  useEffect(() => {
    if (!isSignedIn || step === 3 || finalizingRef.current) return;
    let active = true;
    setRedirecting(true);
    const metaRole =
      (user?.publicMetadata?.role as string | undefined) ||
      (user?.unsafeMetadata?.role as string | undefined) ||
      '';
    const fallbackHref = metaRole.startsWith('TIA_')
      ? '/admin'
      : metaRole.startsWith('BRAND_')
      ? '/brand'
      : metaRole === 'CREATOR'
      ? '/creator'
      : role === 'CREATOR'
      ? '/creator'
      : '/brand';

    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const dbRole = String(data?.user?.role || '');
        const resolvedHref = dbRole.startsWith('TIA_')
          ? '/admin'
          : dbRole.startsWith('BRAND_')
          ? '/brand'
          : dbRole === 'CREATOR'
          ? '/creator'
          : fallbackHref;
        router.replace(resolvedHref);
      })
      .catch(() => {
        if (active) router.replace(fallbackHref);
      });

    return () => {
      active = false;
    };
  }, [isSignedIn, step, user, role]);

  if (redirecting || (isSignedIn && step !== 3)) {
    return <Preloader fullScreen label="Opening your workspace..." />;
  }

  return (
    <div className="auth-viewport">
      <div className="auth-card">
        {/* LEFT COLUMN: ONBOARDING ENGINE */}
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
              <span>Already a member?</span>
              <Link href="/login" className="auth-switch-btn">Sign in</Link>
            </div>
          </div>

          <div className="auth-body">
            <div className="auth-step-viewport">
              {/* Error Message Box */}
              {error && (
                <div className="auth-error-box" style={{ marginBottom: '16px' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              {/* STEP 1: CREDENTIALS */}
              {step === 1 && (
                <div style={{ width: '100%', animation: 'fadeIn 0.2s ease' }}>
                  <h1 className="auth-title">
                    {role === 'BRAND_ADMIN' ? 'Create Your Brand Workspace' : 'Join as a Verified Creator'}
                  </h1>
                  <p className="auth-subtitle">
                    {role === 'BRAND_ADMIN'
                      ? 'Access 50,000+ audited creators with 100% upfront milestone payment protection.'
                      : 'Connect your channels, showcase audited analytics & get direct brand deals with 0% cuts.'}
                  </p>

                  {/* Google OAuth */}
                  <div className="auth-social-stack" style={{ marginBottom: '12px' }}>
                    <button type="button" onClick={handleGoogleSignUp} disabled={isBusy} className="auth-social-btn">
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
                    <span className="auth-divider-text">Or register with email</span>
                  </div>

                  <form onSubmit={handleStep1Submit} className="auth-form">
                    <div className="auth-input-group">
                      <label className="auth-label">
                        {role === 'BRAND_ADMIN' ? 'Work Email Address' : 'Email Address'}
                      </label>
                      <input
                        type="email"
                        required
                        placeholder={role === 'BRAND_ADMIN' ? 'name@company.com' : 'you@creator.com'}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="auth-input"
                        autoFocus
                      />
                    </div>

                    <div className="auth-input-group">
                      <label className="auth-label">Username</label>
                      <input
                        type="text"
                        required
                        minLength={4}
                        placeholder="e.g. aarav_media"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                        className="auth-input"
                      />
                    </div>

                    <div className="auth-input-group">
                      <label className="auth-label">Mobile Number</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <select
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="auth-input"
                          style={{ width: '108px', flexShrink: 0, padding: '12px 10px', background: '#FFFFFF', cursor: 'pointer' }}
                        >
                          <option value="+91">+91 IN</option>
                          <option value="+1">+1 US</option>
                          <option value="+44">+44 UK</option>
                          <option value="+971">+971 AE</option>
                          <option value="+65">+65 SG</option>
                        </select>
                        <input
                          type="tel"
                          required
                          placeholder="9876543210"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          className="auth-input"
                          style={{ flex: 1, minWidth: 0 }}
                        />
                      </div>
                    </div>

                    <div className="auth-input-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label className="auth-label">Create Secure Password</label>
                        {password && (
                          <span style={{ color: strengthMeta.color, fontSize: '11px', fontWeight: 600 }}>
                            {strengthMeta.label}
                          </span>
                        )}
                      </div>

                      <div className="auth-password-wrapper">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          placeholder="Minimum 6 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="auth-input"
                          style={{ paddingRight: '42px' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="auth-password-toggle"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>

                      <div className="auth-pwd-strength-box" style={{ marginTop: '8px' }}>
                        <div className="auth-pwd-meter-bars">
                          <div className={`auth-pwd-bar-segment ${passwordScore >= 1 ? strengthMeta.levelClass : ''}`} />
                          <div className={`auth-pwd-bar-segment ${passwordScore >= 2 ? strengthMeta.levelClass : ''}`} />
                          <div className={`auth-pwd-bar-segment ${passwordScore >= 3 ? strengthMeta.levelClass : ''}`} />
                          <div className={`auth-pwd-bar-segment ${passwordScore >= 4 ? strengthMeta.levelClass : ''}`} />
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginTop: '4px' }}>
                      <input
                        type="checkbox"
                        id="terms-check"
                        checked={agreedTerms}
                        onChange={(e) => setAgreedTerms(e.target.checked)}
                        style={{ marginTop: '3px', cursor: 'pointer', accentColor: '#0052FF' }}
                      />
                      <label htmlFor="terms-check" style={{ fontSize: '11.5px', color: '#64748B', lineHeight: 1.45, cursor: 'pointer' }}>
                        I agree to TIA <Link href="/terms" style={{ color: '#0052FF', fontWeight: 600 }}>Terms of Service</Link> and <Link href="/privacy" style={{ color: '#0052FF', fontWeight: 600 }}>Privacy Policy</Link>.
                      </label>
                    </div>

                    <button type="submit" className="auth-submit-btn" style={{ marginTop: '12px' }}>
                      {role === 'BRAND_ADMIN' ? 'Continue to Company Details →' : 'Continue to Creator Profile →'}
                    </button>
                  </form>
                </div>
              )}

              {/* STEP 2: PROFILE DETAILS */}
              {step === 2 && (
                <div style={{ width: '100%', animation: 'fadeIn 0.2s ease' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      style={{ background: 'none', border: 'none', color: '#0052FF', fontSize: '12px', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                    >
                      ← Back to Credentials
                    </button>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748B' }}>
                      Step 2 of {totalSteps}
                    </span>
                  </div>

                  <h1 className="auth-title">
                    {role === 'BRAND_ADMIN' ? 'Brand & Organization Profile' : 'Creator Identity & Niche'}
                  </h1>
                  <p className="auth-subtitle">
                    {role === 'BRAND_ADMIN'
                      ? 'Tell us about your brand to customize campaign workflows & creator matchmaking.'
                      : 'Set up your public creator portfolio to showcase to top hiring brands.'}
                  </p>

                  <form onSubmit={handleStep2Submit} className="auth-form">
                    {role === 'BRAND_ADMIN' ? (
                      <>
                        <div className="auth-input-group">
                          <label className="auth-label">Brand / Organization Name</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Nike India, Acme Studio, Zomato"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            className="auth-input"
                            autoFocus
                          />
                        </div>

                        <div className="auth-input-group">
                          <label className="auth-label">Business Industry / Category</label>
                          <select
                            value={businessCategory}
                            onChange={(e) => setBusinessCategory(e.target.value)}
                            className="auth-input"
                            style={{ cursor: 'pointer', background: '#FFFFFF' }}
                          >
                            <option value="Fashion & Apparel">Fashion &amp; Apparel</option>
                            <option value="Beauty & Personal Care">Beauty &amp; Personal Care</option>
                            <option value="Tech & Consumer Electronics">Tech &amp; Electronics</option>
                            <option value="FMCG, Food & Beverage">FMCG &amp; Food Beverage</option>
                            <option value="Fitness, Sports & Wellness">Fitness &amp; Wellness</option>
                            <option value="FinTech & Web3">FinTech &amp; Financial Services</option>
                            <option value="Gaming & Esports">Gaming &amp; Esports</option>
                            <option value="E-Commerce & Retail">E-Commerce &amp; Direct-to-Consumer</option>
                            <option value="Media & Entertainment">Media &amp; Entertainment</option>
                            <option value="General Enterprise">General Enterprise</option>
                          </select>
                        </div>

                        <div className="auth-input-group">
                          <label className="auth-label">Contact Person Name</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Priya Sharma (Marketing Lead)"
                            value={contactName}
                            onChange={(e) => setContactName(e.target.value)}
                            className="auth-input"
                          />
                        </div>

                        <div className="auth-input-group">
                          <label className="auth-label">Typical Monthly Campaign Budget</label>
                          <select
                            value={campaignBudget}
                            onChange={(e) => setCampaignBudget(e.target.value)}
                            className="auth-input"
                            style={{ cursor: 'pointer', background: '#FFFFFF' }}
                          >
                            <option value="₹25,000 - ₹50,000">₹25,000 – ₹50,000 (Emerging)</option>
                            <option value="₹50,000 - ₹2,00,000">₹50,000 – ₹2,00,000 (Growth)</option>
                            <option value="₹2,00,000 - ₹10,00,000">₹2,00,000 – ₹10,00,000 (Scale)</option>
                            <option value="₹10,00,000+">₹10,00,000+ (Enterprise Tier-1)</option>
                          </select>
                        </div>

                        <button type="submit" disabled={isBusy} className="auth-submit-btn" style={{ marginTop: '12px' }}>
                          {isBusy ? 'Creating Workspace...' : 'Create Account & Verify →'}
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="auth-input-group">
                          <label className="auth-label">Creator / Channel Display Name</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Rohan Tech, Ananya Vlogs"
                            value={creatorName}
                            onChange={(e) => setCreatorName(e.target.value)}
                            className="auth-input"
                            autoFocus
                          />
                        </div>

                        <div className="auth-input-group">
                          <label className="auth-label">Primary Content Niche</label>
                          <select
                            value={contentNiche}
                            onChange={(e) => setContentNiche(e.target.value)}
                            className="auth-input"
                            style={{ cursor: 'pointer', background: '#FFFFFF' }}
                          >
                            <option value="Tech & AI">Tech &amp; Consumer AI</option>
                            <option value="Fashion & Lifestyle">Fashion &amp; Lifestyle</option>
                            <option value="Beauty & Skincare">Beauty &amp; Skincare</option>
                            <option value="Fitness & Health">Fitness &amp; Sports</option>
                            <option value="Gaming & Esports">Gaming &amp; Esports</option>
                            <option value="Food & Travel">Food &amp; Travel</option>
                            <option value="Finance & Business">Finance &amp; Business</option>
                            <option value="Comedy & Entertainment">Comedy &amp; Entertainment</option>
                          </select>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                          <div className="auth-input-group">
                            <label className="auth-label">Gender</label>
                            <select
                              value={gender}
                              onChange={(e) => setGender(e.target.value)}
                              className="auth-input"
                              style={{ cursor: 'pointer', background: '#FFFFFF' }}
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Non-Binary">Non-Binary</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>

                          <div className="auth-input-group">
                            <label className="auth-label">Age (18+ Required)</label>
                            <input
                              type="number"
                              min="18"
                              max="100"
                              required
                              placeholder="24"
                              value={age}
                              onChange={(e) => setAge(e.target.value)}
                              className="auth-input"
                            />
                          </div>
                        </div>

                        <button type="submit" disabled={isBusy} className="auth-submit-btn" style={{ marginTop: '12px' }}>
                          {isBusy ? 'Saving Profile...' : 'Create Account & Verify →'}
                        </button>
                      </>
                    )}
                  </form>
                </div>
              )}

              {/* VERIFY EMAIL CODE */}
              {step === 'VERIFY_EMAIL' && (
                <div style={{ width: '100%', animation: 'fadeIn 0.2s ease' }}>
                  <div style={{ width: '44px', height: '44px', background: '#EFF6FF', border: '1px solid #BFDBFE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0052FF', marginBottom: '14px' }}>
                    <Mail size={20} />
                  </div>
                  <h1 className="auth-title">Verify your email</h1>
                  <p className="auth-subtitle">{statusMsg || `Enter the 6-digit code sent to ${email}.`}</p>

                  <form onSubmit={handleVerifyEmailCode} className="auth-form">
                    <div className="auth-input-group">
                      <label className="auth-label">Email Verification Code</label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        placeholder="123456"
                        value={verificationCode}
                        onChange={(e) => setVerificationCode(e.target.value)}
                        className="auth-input"
                        autoFocus
                      />
                    </div>
                    <button type="submit" disabled={isBusy} className="auth-submit-btn">
                      {isBusy ? 'Verifying code...' : 'Verify Email →'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResendSignUpCode('email')}
                      disabled={resendingCode || resendCooldown > 0}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: resendingCode || resendCooldown > 0 ? '#94A3B8' : '#0052FF',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: resendingCode || resendCooldown > 0 ? 'not-allowed' : 'pointer',
                        marginTop: '8px',
                      }}
                    >
                      {resendingCode
                        ? 'Sending OTP...'
                        : resendCooldown > 0
                        ? `Resend OTP in ${resendCooldown}s`
                        : 'Resend OTP'}
                    </button>
                  </form>
                </div>
              )}

              {/* VERIFY PHONE SMS CODE */}
              {step === 'VERIFY_PHONE' && (
                <div style={{ width: '100%', animation: 'fadeIn 0.2s ease' }}>
                  <div style={{ width: '44px', height: '44px', background: '#EFF6FF', border: '1px solid #BFDBFE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0052FF', marginBottom: '14px' }}>
                    <Phone size={20} />
                  </div>
                  <h1 className="auth-title">Verify your mobile number</h1>
                  <p className="auth-subtitle">{statusMsg || `Enter the 6-digit SMS OTP sent to ${countryCode}${phoneNumber}.`}</p>

                  <form onSubmit={handleVerifyPhoneCode} className="auth-form">
                    <div className="auth-input-group">
                      <label className="auth-label">SMS Verification Code</label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        placeholder="123456"
                        value={verificationCode}
                        onChange={(e) => setVerificationCode(e.target.value)}
                        className="auth-input"
                        autoFocus
                      />
                    </div>
                    <button type="submit" disabled={isBusy} className="auth-submit-btn">
                      {isBusy ? 'Verifying phone...' : 'Verify Mobile Number →'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResendSignUpCode('phone')}
                      disabled={resendingCode || resendCooldown > 0}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: resendingCode || resendCooldown > 0 ? '#94A3B8' : '#0052FF',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: resendingCode || resendCooldown > 0 ? 'not-allowed' : 'pointer',
                        marginTop: '8px',
                      }}
                    >
                      {resendingCode
                        ? 'Sending OTP...'
                        : resendCooldown > 0
                        ? `Resend SMS OTP in ${resendCooldown}s`
                        : 'Resend SMS OTP'}
                    </button>
                  </form>
                </div>
              )}

              {/* STEP 3: CREATOR SOCIAL CHANNELS */}
              {step === 3 && role === 'CREATOR' && (
                <div style={{ width: '100%', animation: 'fadeIn 0.2s ease' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#0052FF' }}>
                      Step 3 of 3 • Channel Verification
                    </span>
                  </div>

                  <h1 className="auth-title">Link your social channels</h1>
                  <p className="auth-subtitle">
                    Connect your public profiles to verify engagement, sync live analytics, and land higher-paying campaigns.
                  </p>

                  <div className="auth-social-unified-list" style={{ marginTop: '16px' }}>
                    <div className={`auth-social-row ${connectedSocials['instagram'] ? 'connected' : ''}`}>
                      <div className="auth-social-info">
                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'linear-gradient(45deg, #F58529, #DD2A7B, #8134AF, #515BD4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF', flexShrink: 0 }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                          </svg>
                        </div>
                        <div>
                          <div className="auth-social-name">
                            <span>Instagram &amp; Facebook</span>
                            {connectedSocials['instagram'] && (
                              <span className="auth-social-verified-tag">Verified ✓</span>
                            )}
                          </div>
                          <div className="auth-social-subtitle">
                            {connectedSocials['instagram']
                              ? `${connectedSocials['instagram'].handle} • ${connectedSocials['instagram'].audience}`
                              : 'Meta Graph Insights & Reels Analytics'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(connectedSocials['instagram']) || connectingPlatform !== null}
                        className={`auth-social-action-btn ${connectedSocials['instagram'] ? 'is-connected' : ''}`}
                        onClick={() => handleDirectConnectPlatform('instagram')}
                      >
                        {connectedSocials['instagram']
                          ? 'Connected ✓'
                          : connectingPlatform === 'instagram'
                            ? 'Connecting...'
                            : 'Connect'}
                      </button>
                    </div>

                    <div className="auth-social-row">
                      <div className="auth-social-info">
                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#FF0000', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF', flexShrink: 0 }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                          </svg>
                        </div>
                        <div>
                          <div className="auth-social-name">
                            <span>YouTube</span>
                          </div>
                          <div className="auth-social-subtitle">
                            Subscribers & Video Views • Coming Soon
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled
                        className="auth-social-action-btn"
                        style={{
                          backgroundColor: '#F1F5F9',
                          color: '#64748B',
                          borderColor: '#E2E8F0',
                          cursor: 'not-allowed',
                        }}
                      >
                        Coming Soon
                      </button>
                    </div>
                  </div>

                  <button type="button" onClick={handleFinishCreator} className="auth-submit-btn" style={{ marginTop: '20px' }}>
                    Complete &amp; Launch Creator Portal →
                  </button>

                  <div style={{ textAlign: 'center', marginTop: '10px' }}>
                    <button type="button" onClick={handleFinishCreator} className="auth-skip-btn">
                      Skip for now
                    </button>
                  </div>
                </div>
              )}

              {/* Required by Clerk bot sign-up protection */}
              <div id="clerk-captcha" />
            </div>
          </div>

          {/* Footer */}
          <div className="auth-footer">
            <span>© 2026 The Influencer&apos;s Agency • India&apos;s Verified Network</span>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <Link href="/legal" style={{ color: '#64748B', textDecoration: 'none' }}>Legal</Link>
              <Link href="/pricing" style={{ color: '#64748B', textDecoration: 'none' }}>Pricing</Link>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: DYNAMIC SHOWCASE PANE */}
        <div className="auth-showcase-pane">
          <div className="auth-ambient-grid" />
          <div className="auth-glow-orb orb-1" />
          <div className="auth-glow-orb orb-2" />
          <div className="auth-glow-orb orb-3" />

          <div className="auth-showcase-content" key={role} style={{ animation: 'fadeIn 0.3s ease' }}>
            {role === 'CREATOR' ? (
              <>
                <h2 className="auth-showcase-title">
                  <span>Monetize Your Influence.</span><br />
                  <span style={{ color: '#0052FF', fontWeight: 600 }}>Get Direct Brand Deals.</span>
                </h2>
                <p className="auth-showcase-desc">
                  Direct brand collaborations, 100% upfront milestone payment protection, and automated GST contracts with zero agency commission cuts.
                </p>
              </>
            ) : (
              <>
                <h2 className="auth-showcase-title">
                  <span>Discover Audited Creators.</span><br />
                  <span style={{ color: '#0052FF', fontWeight: 600 }}>Execute Protected Deals.</span>
                </h2>
                <p className="auth-showcase-desc">
                  Direct creator contracts, authentic audience metrics, automated milestone payment protection, and a flat 5% platform fee with zero agency markups.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TiaClerkSignUp() {
  return (
    <Suspense fallback={<Preloader fullScreen />}>
      <TiaClerkSignUpContent />
    </Suspense>
  );
}
