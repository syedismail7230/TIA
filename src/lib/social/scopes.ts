import type { ClerkStrategyName, SupportedSocialProvider } from './types';

export const YOUTUBE_REQUIRED_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
] as const;

export const META_REQUIRED_SCOPES = [
  'pages_show_list',
  'pages_read_engagement',
  'instagram_basic',
  'instagram_manage_insights',
] as const;

export const INSTAGRAM_DIRECT_SCOPES = [
  'instagram_basic',
  'instagram_manage_insights',
] as const;

export const X_REQUIRED_SCOPES = [
  'tweet.read',
  'users.read',
  'offline.access',
] as const;

export const SOCIAL_PROVIDER_CONFIG: Record<
  SupportedSocialProvider,
  {
    label: string;
    strategy: ClerkStrategyName;
    requiredScopes: readonly string[];
    scopeDisplayNames: readonly string[];
  }
> = {
  youtube: {
    label: 'YouTube',
    strategy: 'oauth_google',
    requiredScopes: YOUTUBE_REQUIRED_SCOPES,
    scopeDisplayNames: ['youtube.readonly', 'yt-analytics.readonly'],
  },
  facebook: {
    label: 'Facebook',
    strategy: 'oauth_facebook',
    requiredScopes: META_REQUIRED_SCOPES,
    scopeDisplayNames: [
      'pages_show_list',
      'pages_read_engagement',
      'instagram_basic',
      'instagram_manage_insights',
    ],
  },
  instagram: {
    label: 'Instagram',
    strategy: 'oauth_facebook',
    requiredScopes: META_REQUIRED_SCOPES,
    scopeDisplayNames: ['instagram_basic', 'instagram_manage_insights', 'pages_show_list'],
  },
  x: {
    label: 'X (Twitter)',
    strategy: 'oauth_x',
    requiredScopes: X_REQUIRED_SCOPES,
    scopeDisplayNames: ['tweet.read', 'users.read', 'offline.access'],
  },
};

export function hasAllRequiredScopes(
  grantedScopes: string[],
  requiredScopes: readonly string[]
): boolean {
  if (grantedScopes.length === 0) return false;
  const normalized = new Set(grantedScopes.map((s) => s.trim().toLowerCase()));
  return requiredScopes.every((req) => normalized.has(req.toLowerCase()));
}

export function getMissingScopes(
  grantedScopes: string[],
  requiredScopes: readonly string[]
): string[] {
  const normalized = new Set(grantedScopes.map((s) => s.trim().toLowerCase()));
  return requiredScopes.filter((req) => !normalized.has(req.toLowerCase()));
}
