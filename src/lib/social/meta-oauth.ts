import type { User as ClerkUser } from '@clerk/nextjs/server';
import { META_REQUIRED_SCOPES } from './scopes';
import {
  clearDirectOAuthToken,
  createSignedOAuthState,
  decryptOAuthToken,
  encryptOAuthToken,
  getStoredDirectOAuthToken,
  resolveRequestOrigin,
  sanitizeOAuthReturnPath,
  saveDirectOAuthToken,
  verifySignedOAuthState,
  type StoredDirectOAuthToken,
} from './oauth-store';

export const META_OAUTH_STATE_COOKIE = 'tia_meta_oauth_state';
const META_GRAPH_VERSION = 'v21.0';

const META_STORAGE_TARGET = {
  dbPlatform: 'META_OAUTH',
  privateMetadataKey: 'metaOAuth' as const,
  memoryStore: new Map<string, StoredDirectOAuthToken>(),
};

export interface MetaOAuthConfig {
  appId: string;
  appSecret: string;
  redirectUriOverride?: string;
}

export interface MetaOAuthStatePayload {
  userId: string;
  platform: 'facebook' | 'instagram';
  returnTo: string;
  nonce: string;
  exp: number;
}

export interface StoredDirectMetaToken {
  accessToken: string;
  scopes: string[];
  expiresAt?: string | null;
  metaUserId?: string;
  metaName?: string;
  updatedAt: string;
}

export { resolveRequestOrigin };

export const encryptMetaToken = encryptOAuthToken;
export const decryptMetaToken = decryptOAuthToken;
export const sanitizeMetaReturnPath = (candidate: string | null | undefined) =>
  sanitizeOAuthReturnPath(candidate, '/creator?tab=social-media');

export function getMetaOAuthConfig(): MetaOAuthConfig {
  const appId = (process.env.META_APP_ID || '').trim();
  const appSecret = (process.env.META_APP_SECRET || '').trim();
  const redirectUriOverride = process.env.META_REDIRECT_URI?.trim() || undefined;
  return { appId, appSecret, redirectUriOverride };
}

export function resolveMetaCallbackUri(request: Request): string {
  const { redirectUriOverride } = getMetaOAuthConfig();
  if (redirectUriOverride) return redirectUriOverride;
  return `${resolveRequestOrigin(request)}/api/social/meta/callback`;
}

export function createSignedMetaOAuthState(params: {
  userId: string;
  platform: 'facebook' | 'instagram';
  returnTo: string;
}): { stateToken: string; nonce: string } {
  return createSignedOAuthState(params);
}

export function verifySignedMetaOAuthState(
  stateToken: string,
  cookieNonce?: string | null
): MetaOAuthStatePayload {
  const verified = verifySignedOAuthState(stateToken, cookieNonce);
  return {
    ...verified,
    platform: verified.platform === 'facebook' ? 'facebook' : 'instagram',
  };
}

export function getRequestedMetaScopes(): string[] {
  const configured = process.env.META_OAUTH_SCOPES?.trim();
  if (configured) {
    const parsed = configured
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length > 0) return parsed;
  }
  return [...META_REQUIRED_SCOPES];
}

export function buildMetaAuthorizeUrl(params: {
  redirectUri: string;
  stateToken: string;
  reauthorize?: boolean;
}): string {
  const { appId } = getMetaOAuthConfig();
  if (!appId) {
    throw new Error('Meta App ID (META_APP_ID) is not configured on the server.');
  }

  const url = new URL(`https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth`);
  url.searchParams.set('client_id', appId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('state', params.stateToken);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', getRequestedMetaScopes().join(','));
  if (params.reauthorize) {
    url.searchParams.set('auth_type', 'rerequest');
  }
  return url.toString();
}

export async function exchangeMetaCodeForLongLivedToken(params: {
  code: string;
  redirectUri: string;
}): Promise<{
  accessToken: string;
  expiresAt: string | null;
  scopes: string[];
  metaUserId?: string;
  metaName?: string;
}> {
  const { appId, appSecret } = getMetaOAuthConfig();
  if (!appId || !appSecret) {
    throw new Error('Meta App credentials (META_APP_ID / META_APP_SECRET) are missing.');
  }

  const tokenUrl = new URL(`https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token`);
  tokenUrl.searchParams.set('client_id', appId);
  tokenUrl.searchParams.set('client_secret', appSecret);
  tokenUrl.searchParams.set('redirect_uri', params.redirectUri);
  tokenUrl.searchParams.set('code', params.code);

  const shortRes = await fetch(tokenUrl.toString(), { cache: 'no-store' });
  const shortData = (await shortRes.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: { message?: string };
  };

  if (!shortRes.ok || !shortData.access_token) {
    throw new Error(
      shortData?.error?.message || 'Failed to exchange Meta authorization code for token.'
    );
  }

  let finalToken = shortData.access_token;
  let expiresInSec = shortData.expires_in ?? 3600;

  try {
    const longUrl = new URL(`https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token`);
    longUrl.searchParams.set('grant_type', 'fb_exchange_token');
    longUrl.searchParams.set('client_id', appId);
    longUrl.searchParams.set('client_secret', appSecret);
    longUrl.searchParams.set('fb_exchange_token', shortData.access_token);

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

  let scopes: string[] = [...META_REQUIRED_SCOPES];
  let metaUserId: string | undefined;
  let metaName: string | undefined;

  try {
    const encodedToken = encodeURIComponent(finalToken);
    const [permRes, meRes] = await Promise.all([
      fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/me/permissions?access_token=${encodedToken}`,
        { cache: 'no-store' }
      ),
      fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/me?fields=id,name&access_token=${encodedToken}`,
        { cache: 'no-store' }
      ),
    ]);

    if (permRes.ok) {
      const permData = (await permRes.json()) as {
        data?: Array<{ permission: string; status: string }>;
      };
      const granted = (permData.data ?? [])
        .filter((p) => p.status === 'granted' && p.permission)
        .map((p) => p.permission);
      if (granted.length > 0) {
        scopes = granted;
      }
    }

    if (meRes.ok) {
      const meData = (await meRes.json()) as { id?: string; name?: string };
      metaUserId = meData.id;
      metaName = meData.name;
    }
  } catch {
    // Non-fatal metadata enrichment
  }

  return {
    accessToken: finalToken,
    expiresAt,
    scopes,
    metaUserId,
    metaName,
  };
}

export async function saveDirectMetaToken(
  clerkUserId: string,
  data: {
    accessToken: string;
    scopes: string[];
    expiresAt: string | null;
    metaUserId?: string;
    metaName?: string;
  }
): Promise<void> {
  await saveDirectOAuthToken(META_STORAGE_TARGET, clerkUserId, {
    accessToken: data.accessToken,
    scopes: data.scopes,
    expiresAt: data.expiresAt,
    accountId: data.metaUserId,
    accountName: data.metaName,
  });
}

export async function getStoredDirectMetaToken(
  clerkUserId: string,
  preloadedClerkUser?: ClerkUser
): Promise<StoredDirectMetaToken | null> {
  const stored = await getStoredDirectOAuthToken(
    META_STORAGE_TARGET,
    clerkUserId,
    preloadedClerkUser
  );
  if (!stored) return null;
  return {
    accessToken: stored.accessToken,
    scopes: stored.scopes,
    expiresAt: stored.expiresAt,
    metaUserId: stored.accountId,
    metaName: stored.accountName,
    updatedAt: stored.updatedAt,
  };
}

export async function clearDirectMetaConnection(clerkUserId: string): Promise<void> {
  await clearDirectOAuthToken(META_STORAGE_TARGET, clerkUserId, ['FACEBOOK', 'INSTAGRAM']);
}
