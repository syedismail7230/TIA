'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Preloader } from '@/components/ui/Preloader';

export default function CreatorProfileRedirectPage() {
  const router = useRouter();
  const [statusLabel, setStatusLabel] = useState('Opening your unique creator profile...');

  useEffect(() => {
    let active = true;
    async function redirectToUniqueProfile() {
      try {
        const res = await fetch('/api/auth/me');
        if (!active) return;

        if (!res.ok) {
          setStatusLabel('Redirecting to sign in...');
          router.replace('/login?redirect_url=/creator/profile');
          return;
        }

        const data = await res.json();
        const user = data?.user;
        if (!user) {
          router.replace('/login?redirect_url=/creator/profile');
          return;
        }

        const role = String(user.role || '').toUpperCase();
        if (role.startsWith('TIA_') && !user.creatorProfile) {
          router.replace('/admin');
          return;
        }
        if (role.startsWith('BRAND_') && !user.creatorProfile) {
          router.replace('/brand');
          return;
        }

        const handle =
          user.creatorProfile?.username ||
          user.email?.split('@')[0]?.replace(/[^a-zA-Z0-9._-]/g, '');

        if (handle) {
          router.replace(`/creator/${encodeURIComponent(handle)}`);
          return;
        }

        router.replace('/creator');
      } catch {
        if (active) {
          router.replace('/login?redirect_url=/creator/profile');
        }
      }
    }

    void redirectToUniqueProfile();
    return () => {
      active = false;
    };
  }, [router]);

  return <Preloader fullScreen label={statusLabel} />;
}
