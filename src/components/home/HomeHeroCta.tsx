'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Show, useUser } from '@clerk/nextjs';
import { ArrowRightIcon } from '@/components/ui/Icons';

export function resolveAccountHref(role?: string | null): string {
  const normalized = String(role || '').trim().toUpperCase();
  if (normalized === 'TIA_SUPER_ADMIN' || normalized === 'ADMIN') return '/admin';
  if (normalized.startsWith('BRAND')) return '/brand';
  return '/creator';
}

export function useResolvedAccountHref(): string {
  const { user: clerkUser, isSignedIn } = useUser();
  const metadataRole =
    (clerkUser?.publicMetadata?.role as string | undefined) ||
    (clerkUser?.unsafeMetadata?.role as string | undefined) ||
    null;
  const [dbRole, setDbRole] = useState<string | null>(null);

  useEffect(() => {
    if (!isSignedIn) {
      setDbRole(null);
      return;
    }
    let cancelled = false;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.user?.role) {
          setDbRole(String(data.user.role));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isSignedIn]);

  return resolveAccountHref(dbRole || metadataRole);
}

export function HomeHeroCta() {
  const accountHref = useResolvedAccountHref();

  return (
    <div className="hero-cta-group" style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
      <Show when="signed-in">
        <Link
          href={accountHref}
          className="tia-btn-primary hero-btn"
          style={{
            padding: '16px 32px',
            fontSize: '15px',
            fontWeight: 700,
            backgroundColor: '#0052FF',
            borderColor: '#0052FF',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <span>Open My Account</span>
          <ArrowRightIcon size={16} color="#FFFFFF" />
        </Link>
      </Show>
      <Show when="signed-out">
        <Link
          href="/register?role=BRAND_ADMIN"
          className="tia-btn-primary hero-btn"
          style={{
            padding: '16px 32px',
            fontSize: '15px',
            fontWeight: 700,
            backgroundColor: '#0052FF',
            borderColor: '#0052FF',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <span>Sign Up Now</span>
          <ArrowRightIcon size={16} color="#FFFFFF" />
        </Link>
      </Show>

      <Link
        href="/brand/creators"
        className="tia-btn-secondary hero-btn"
        style={{
          padding: '16px 28px',
          fontSize: '15px',
          fontWeight: 600,
          color: '#0052FF',
          borderColor: '#BFDBFE',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        Explore Creators
      </Link>
    </div>
  );
}

export function HomeMobileStickyCta() {
  const accountHref = useResolvedAccountHref();

  return (
    <div
      className="mobile-sticky-bottom-bar"
      style={{
        display: 'none',
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#FFFFFF',
        borderTop: '1px solid #E2E8F0',
        padding: '10px 16px',
        zIndex: 99,
        boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.08)',
      }}
    >
      <Show when="signed-in">
        <Link
          href={accountHref}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            backgroundColor: '#0052FF',
            color: '#FFFFFF',
            padding: '14px',
            fontSize: '14px',
            fontWeight: 700,
            width: '100%',
            textAlign: 'center',
          }}
        >
          <span>Open My Account</span>
          <ArrowRightIcon size={16} color="#FFFFFF" />
        </Link>
      </Show>
      <Show when="signed-out">
        <Link
          href="/register?role=BRAND_ADMIN"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            backgroundColor: '#0052FF',
            color: '#FFFFFF',
            padding: '14px',
            fontSize: '14px',
            fontWeight: 700,
            width: '100%',
            textAlign: 'center',
          }}
        >
          <span>Get Started Now</span>
          <ArrowRightIcon size={16} color="#FFFFFF" />
        </Link>
      </Show>
    </div>
  );
}
