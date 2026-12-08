import { OAuthConsent } from '@clerk/nextjs';
import { Suspense } from 'react';

export default function OAuthConsentPage() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC', padding: '24px' }}>
      <Suspense>
        <OAuthConsent />
      </Suspense>
    </div>
  );
}
