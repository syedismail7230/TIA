'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useClerk } from '@clerk/nextjs';

interface ActiveSessionNoticeProps {
  message: string;
  ctaLabel: string;
  ctaHref: string;
}

export function ActiveSessionNotice({
  message,
  ctaLabel,
  ctaHref,
}: ActiveSessionNoticeProps) {
  const clerk = useClerk();
  const [signingOut, setSigningOut] = useState(false);

  const handleSwitchAccount = async () => {
    setSigningOut(true);
    try {
      await clerk.signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div
      className="auth-viewport"
      style={{
        width: '100%',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F8FAFC',
        padding: '24px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '400px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          padding: '32px 28px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '16px',
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.04)',
        }}
      >
        <img
          src="/logo-cropped.png"
          alt="The Influencer's Agency"
          style={{ height: '36px', width: 'auto' }}
        />
        <p style={{ color: '#475569', fontSize: '14px', margin: 0, fontWeight: 500 }}>
          {message}
        </p>
        <Link href={ctaHref} className="tia-btn-primary" style={{ width: '100%' }}>
          {ctaLabel}
        </Link>
        <button
          type="button"
          onClick={handleSwitchAccount}
          disabled={signingOut}
          style={{
            background: 'none',
            border: 'none',
            color: '#64748B',
            fontSize: '12.5px',
            fontWeight: 600,
            cursor: signingOut ? 'not-allowed' : 'pointer',
            textDecoration: 'underline',
          }}
        >
          {signingOut ? 'Signing out...' : 'Sign out and use another account'}
        </button>
      </div>
    </div>
  );
}
