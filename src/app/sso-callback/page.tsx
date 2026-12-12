import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';
import { Suspense } from 'react';
import { Preloader } from '@/components/ui/Preloader';

export default function SSOCallbackPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
      }}
    >
      <Preloader fullScreen={false} label="Completing secure sign-in..." />
      <Suspense>
        <AuthenticateWithRedirectCallback
          signInUrl="/login"
          signUpUrl="/register"
          continueSignUpUrl="/register"
          signInFallbackRedirectUrl="/creator"
          signUpFallbackRedirectUrl="/creator"
        />
      </Suspense>
    </div>
  );
}
