import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function CreatorProfileRedirectPage() {
  const user = await getCurrentUser({ minimal: true });

  if (!user) {
    redirect('/login?redirect_url=/creator/profile');
  }

  const role = String(user.role || '').toUpperCase();
  if (role.startsWith('TIA_') && !user.creatorProfile) {
    redirect('/admin');
  }
  if (role.startsWith('BRAND_') && !user.creatorProfile) {
    redirect('/brand');
  }

  const handle =
    user.creatorProfile?.username ||
    user.email?.split('@')[0]?.replace(/[^a-zA-Z0-9._-]/g, '');

  if (handle) {
    redirect(`/creator/${encodeURIComponent(handle)}`);
  }

  redirect('/creator');
}
