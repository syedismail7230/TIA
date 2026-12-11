import type { User as ClerkUser } from '@clerk/nextjs/server';
import {
  clearDirectOAuthToken,
  createSignedOAuthState,
  getStoredDirectOAuthToken,
  resolveRequestOrigin,
  sanitizeOAuthReturnPath,
  saveDirectOAuthToken,
  verifySignedOAuthState,
  type OAuthStatePayload,
  type StoredDirectOAuthToken,
} from './oauth-store';

export const INSTAGRAM_OAUTH_STATE_COOKIE = 'tia_ig_oauth_state';
const IG_GRAPH_VERSION = 'v21.0';

export const INSTAGRAM_BUSINESS_REQUIRED_SCOPES = ['instagram_business_basic'] as const;

const INSTAGRAM_STORAGE_TARGET = {
  dbPlatform: 'INSTAGRAM_OAUTH',
  privateMetadataKey: 'instagramOAuth' as const,
  memoryStore: new Map<string, StoredDirectOAuthToken>(),
};

export interface InstagramOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUriOverride?: string;
}

export function getInstagramOAuthConfig(): InstagramOAuthConfig {
  const clientId = (
    process.env.INSTAGRAM_CLIENT_ID ||
    process.env.INSTAGRAM_APP_ID ||
    ''
  ).trim();
  const clientSecret = (
    process.env.INSTAGRAM_CLIENT_SECRET ||
    process.env.INSTAGRAM_APP_SECRET ||
    ''
  ).trim();
  const redirectUriOverride =
    process.env.INSTAGRAM_OAUTH_REDIRECT_URI?.trim() || undefined;
  return { clientId, clientSecret, redirectUriOverride };
}

export function resolveInstagramCallbackUri(request: Request): string {
  const { redirectUriOverride } = getInstagramOAuthConfig();
  if (redirectUriOverride) return redirectUriOverride;
  return `${resolveRequestOrigin(request)}/api/social/instagram/callback`;
}

export function getRequestedInstagramScopes(): string[] {
  const configured = process.env.INSTAGRAM_OAUTH_SCOPES?.trim();
  if (configured) {
    const parsed = configured
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length > 0) return parsed;
  }
  return [...INSTAGRAM_BUSINESS_REQUIRED_SCOPES];
}

export function createSignedInstagramOAuthState(params: {
  userId: string;
  returnTo: string;
}): { stateToken: string; nonce: string } {
  return createSignedOAuthState({
    userId: params.userId,
    platform: 'instagram',
    returnTo: sanitizeOAuthReturnPath(params.returnTo, '/creator?tab=social-media'),
  });
}

export function verifySignedInstagramOAuthState(
  stateToken: string,
  cookieNonce?: string | null
): OAuthStatePayload {
  return verifySignedOAuthState(stateToken, cookieNonce);
}

export function buildInstagramAuthorizeUrl(params: {
  redirectUri: string;
  stateToken: string;
  forceAuth?: boolean;
}): string {
  const { clientId } = getInstagramOAuthConfig();
  if (!clientId) {
    throw new Error(
      'Instagram App ID (INSTAGRAM_CLIENT_ID) is not configured on the server.'
    );
  }

  const url = new URL('https://www.instagram.com/oauth/authorize');
  url.searchParams.set('enable_fb_login', '0');
  if (params.forceAuth !== false) {
    url.searchParams.set('force_authentication', '1');
  }
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', getRequestedInstagramScopes().join(','));
  url.searchParams.set('state', params.stateToken);
  return url.toString();
}

export async function exchangeInstagramCodeForLongLivedToken(params: {
  code: string;
  redirectUri: string;
}): Promise<{
  accessToken: string;
  expiresAt: string | null;
  scopes: string[];
  accountId?: string;
  accountName?: string;
}> {
  const { clientId, clientSecret } = getInstagramOAuthConfig();
  if (!clientId || !clientSecret) {
    throw new Error(
      'Instagram App credentials (INSTAGRAM_CLIENT_ID / INSTAGRAM_CLIENT_SECRET) are missing.'
    );
  }

  // Strip optional Instagram trailing `#_` fragment if passed
  const cleanCode = params.code.replace(/#_$/, '');

  const formBody = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'authorization_code',
    redirect_uri: params.redirectUri,
    code: cleanCode,
  });

  const shortRes = await fetch('https://api.instagram.com/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody.toString(),
    cache: 'no-store',
  });

  const shortJson = (await shortRes.json()) as {
    access_token?: string;
    user_id?: string | number;
    permissions?: string[] | string;
    data?: Array<{
      access_token?: string;
      user_id?: string | number;
      permissions?: string[] | string;
    }>;
    error_message?: string;
    error?: { message?: string };
  };

  const payload = shortJson.data?.[0] ?? shortJson;
  if (!shortRes.ok || !payload.access_token) {
    throw new Error(
      shortJson.error_message ||
        shortJson.error?.message ||
        'Failed to exchange Instagram authorization code for token.'
    );
  }

  let finalToken = payload.access_token;
  let expiresInSec = 3600;

  // Exchange for 60-day long-lived Instagram user token
  try {
    const longUrl = new URL('https://graph.instagram.com/access_token');
    longUrl.searchParams.set('grant_type', 'ig_exchange_token');
    longUrl.searchParams.set('client_secret', clientSecret);
    longUrl.searchParams.set('access_token', payload.access_token);

    const longRes = await fetch(longUrl.toString(), { cache: 'no-store' });
    const longData = (await longRes.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (longRes.ok && longData.access_token) {
      finalToken = longData.access_token;
      expiresInSec = longData.expires_in ?? 5184000;
    }
  } catch {
    // Keep short-lived token if long-lived exchange fails transiently
  }

  const expiresAt = expiresInSec
    ? new Date(Date.now() + expiresInSec * 1000).toISOString()
    : null;

  let scopes = getRequestedInstagramScopes();
  if (Array.isArray(payload.permissions) && payload.permissions.length > 0) {
    scopes = payload.permissions.map((s) => String(s).trim()).filter(Boolean);
  } else if (typeof payload.permissions === 'string' && payload.permissions.trim()) {
    scopes = payload.permissions
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  let accountId = payload.user_id ? String(payload.user_id) : undefined;
  let accountName: string | undefined;

  try {
    const meRes = await fetch(
      `https://graph.instagram.com/${IG_GRAPH_VERSION}/me?fields=id,user_id,username,name&access_token=${encodeURIComponent(
        finalToken
      )}`,
      { cache: 'no-store' }
    );
    if (meRes.ok) {
      const meData = (await meRes.json()) as {
        id?: string;
        user_id?: string;
        username?: string;
        name?: string;
      };
      accountId = meData.user_id || meData.id || accountId;
      accountName = meData.username ? `@${meData.username}` : meData.name;
    }
  } catch {
    // Non-fatal profile enrichment
  }

  return {
    accessToken: finalToken,
    expiresAt,
    scopes,
    accountId,
    accountName,
  };
}

export async function saveDirectInstagramToken(
  clerkUserId: string,
  data: {
    accessToken: string;
    scopes: string[];
    expiresAt: string | null;
    accountId?: string;
    accountName?: string;
  }
): Promise<void> {
  await saveDirectOAuthToken(INSTAGRAM_STORAGE_TARGET, clerkUserId, data);
}

export async function getStoredDirectInstagramToken(
  clerkUserId: string,
  preloadedClerkUser?: ClerkUser
): Promise<StoredDirectOAuthToken | null> {
  return getStoredDirectOAuthToken(
    INSTAGRAM_STORAGE_TARGET,
    clerkUserId,
    preloadedClerkUser
  );
}

export async function clearDirectInstagramConnection(clerkUserId: string): Promise<void> {
  await clearDirectOAuthToken(INSTAGRAM_STORAGE_TARGET, clerkUserId, ['INSTAGRAM']);
}
