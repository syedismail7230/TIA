/**
 * Detects Clerk's auto-generated default avatar URLs (e.g. `https://img.clerk.com/...`
 * where the base64 JSON payload specifies `"type":"default"` or `"type":"initials"`).
 * Those URLs render a purple-to-blue gradient placeholder silhouette when a user
 * has not uploaded a real profile photo (`clerkUser.hasImage === false`).
 */
export function isClerkDefaultAvatar(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.includes('img.clerk.com/')) return false;

  try {
    const afterHost = trimmed.split('img.clerk.com/')[1] || '';
    const token = afterHost.split(/[?#]/)[0] || '';
    if (!token || typeof atob !== 'function') return false;

    const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const decoded = atob(padded);
    const parsed = JSON.parse(decoded);
    return parsed?.type === 'default';
  } catch {
    return false;
  }
}

/**
 * Strips empty strings and Clerk's generated purple-gradient default avatars so
 * UI avatars cleanly fall back to solid brand initials unless a real photo exists.
 */
export function sanitizeAvatarUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || isClerkDefaultAvatar(trimmed)) return undefined;
  return trimmed;
}
