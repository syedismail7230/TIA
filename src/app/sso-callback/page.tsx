import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';
import { Suspense } from 'react';

export default function SSOCallbackPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#F8FAFC',
        gap: '16px',
      }}
    >
      <img src="/logo-cropped.png" alt="The Influencer's Agency" style={{ height: '32px', width: 'auto' }} />
      <p style={{ fontSize: '13.5px', color: '#64748B', fontWeight: 500 }}>
        Completing secure sign-in...
      </p>
      <Suspense>
        <AuthenticateWithRedirectCallback
          signInUrl="/login"
          signUpUrl="/register"
          signInFallbackRedirectUrl="/creator"
          signUpFallbackRedirectUrl="/creator"
        />
      </Suspense>
    </div>
  );
}
