import crypto from 'crypto';
import { clerkClient } from '@clerk/nextjs/server';
import type { User as ClerkUser } from '@clerk/nextjs/server';
import prisma from '@/lib/db/prisma';
import { syncClerkUserToPrisma } from '@/lib/auth/clerk-sync';
import { META_REQUIRED_SCOPES } from './scopes';

export const META_OAUTH_STATE_COOKIE = 'tia_meta_oauth_state';
const META_STATE_TTL_MS = 10 * 60 * 1000;
const META_GRAPH_VERSION = 'v21.0';
const META_DB_PLATFORM = 'META_OAUTH';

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

interface ClerkPrivateMetaOAuthRecord {
  encryptedToken: string;
  scopes: string[];
  expiresAt?: string | null;
  metaUserId?: string;
  metaName?: string;
  updatedAt: string;
}

// Process-local fallback if both Postgres and Clerk metadata writes are temporarily unavailable
const fallbackMemoryTokenStore = new Map<string, StoredDirectMetaToken>();

export function getMetaOAuthConfig(): MetaOAuthConfig {
  const appId = (process.env.META_APP_ID || process.env.INSTAGRAM_CLIENT_ID || '').trim();
  const appSecret = (
    process.env.META_APP_SECRET ||
    process.env.INSTAGRAM_CLIENT_SECRET ||
    ''
  ).trim();
  const redirectUriOverride = process.env.META_REDIRECT_URI?.trim() || undefined;
  return { appId, appSecret, redirectUriOverride };
}

function getTokenEncryptionKey(): Buffer {
  const secret =
    process.env.META_TOKEN_ENCRYPTION_KEY ||
    process.env.CLERK_SECRET_KEY ||
    process.env.JWT_SECRET ||
    process.env.META_APP_SECRET ||
    'tia_meta_oauth_fallback_secret_2026';
  return crypto.createHash('sha256').update(secret).digest();
}

function getStateSigningSecret(): Buffer {
  const secret =
    process.env.JWT_SECRET ||
    process.env.CLERK_SECRET_KEY ||
    process.env.META_APP_SECRET ||
    'tia_meta_state_fallback_secret_2026';
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptMetaToken(plainToken: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getTokenEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptMetaToken(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    // Support plain tokens if ever seeded manually during local debugging
    return payload;
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getTokenEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function sanitizeMetaReturnPath(candidate: string | null | undefined): string {
  if (!candidate || typeof candidate !== 'string') {
    return '/creator?tab=social-media';
  }
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/creator?tab=social-media';
  }
  return trimmed;
}

export function resolveRequestOrigin(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto =
    request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  if (forwardedHost) {
    const safeProto = forwardedHost.startsWith('localhost') ? 'http' : forwardedProto;
    return `${safeProto}://${forwardedHost}`;
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return process.env.NEXT_PUBLIC_APP_URL || 'https://www.theinfluencers.agency';
  }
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
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload: MetaOAuthStatePayload = {
    userId: params.userId,
    platform: params.platform,
    returnTo: sanitizeMetaReturnPath(params.returnTo),
    nonce,
    exp: Date.now() + META_STATE_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getStateSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return {
    stateToken: `${encodedPayload}.${sig}`,
    nonce,
  };
}

export function verifySignedMetaOAuthState(
  stateToken: string,
  cookieNonce?: string | null
): MetaOAuthStatePayload {
  const dotIdx = stateToken.lastIndexOf('.');
  if (dotIdx <= 0) {
    throw new Error('Invalid OAuth state parameter.');
  }
  const encodedPayload = stateToken.slice(0, dotIdx);
  const sig = stateToken.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', getStateSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new Error('OAuth state signature verification failed.');
  }

  const payload = JSON.parse(
    Buffer.from(encodedPayload, 'base64url').toString('utf8')
  ) as MetaOAuthStatePayload;

  if (!payload.userId || !payload.nonce || typeof payload.exp !== 'number') {
    throw new Error('Incomplete OAuth state payload.');
  }
  if (Date.now() > payload.exp) {
    throw new Error('Meta authorization session expired. Please try connecting again.');
  }
  if (cookieNonce) {
    const a = Buffer.from(payload.nonce);
    const b = Buffer.from(cookieNonce);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new Error('OAuth state nonce mismatch.');
    }
  }

  return payload;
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
  // Request strictly Business/Creator analytics scopes (never `email`)
  url.searchParams.set('scope', META_REQUIRED_SCOPES.join(','));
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

  // Attempt exchange for 60-day long-lived token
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

  // Fetch granted permissions & Meta identity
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

async function resolveCreatorIdForUser(clerkUser: ClerkUser): Promise<string | null> {
  try {
    const dbUser = await syncClerkUserToPrisma(clerkUser);
    if (!dbUser) return null;
    if (dbUser.creatorProfile?.id) return dbUser.creatorProfile.id;

    const baseHandle = (
      clerkUser.username ||
      dbUser.email.split('@')[0] ||
      `creator_${clerkUser.id.slice(-6)}`
    )
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 28);

    const existing = await prisma.creator.findUnique({
      where: { username: baseHandle },
      select: { id: true, userId: true },
    });
    if (existing && existing.userId === dbUser.id) return existing.id;

    const uniqueUsername = existing
      ? `${baseHandle}_${clerkUser.id.slice(-4).toLowerCase()}`
      : baseHandle;

    const created = await prisma.creator.create({
      data: {
        userId: dbUser.id,
        displayName: dbUser.name,
        username: uniqueUsername,
      },
      select: { id: true },
    });
    return created.id;
  } catch {
    return null;
  }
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
  const updatedAt = new Date().toISOString();
  const encryptedToken = encryptMetaToken(data.accessToken);

  fallbackMemoryTokenStore.set(clerkUserId, {
    accessToken: data.accessToken,
    scopes: data.scopes,
    expiresAt: data.expiresAt,
    metaUserId: data.metaUserId,
    metaName: data.metaName,
    updatedAt,
  });

  const client = await clerkClient();
  const clerkUser = await client.users.getUser(clerkUserId);

  const metaRecord: ClerkPrivateMetaOAuthRecord = {
    encryptedToken,
    scopes: data.scopes,
    expiresAt: data.expiresAt,
    metaUserId: data.metaUserId,
    metaName: data.metaName,
    updatedAt,
  };

  // Persist server-only encrypted record in Clerk privateMetadata + Postgres SocialToken
  await Promise.allSettled([
    client.users.updateUserMetadata(clerkUserId, {
      privateMetadata: {
        metaOAuth: metaRecord,
      },
    }),
    (async () => {
      const creatorId = await resolveCreatorIdForUser(clerkUser);
      if (!creatorId) return;

      const saved = await prisma.socialAccount.upsert({
        where: {
          platform_platformAccountId: {
            platform: META_DB_PLATFORM,
            platformAccountId: clerkUserId,
          },
        },
        create: {
          creatorId,
          platform: META_DB_PLATFORM,
          platformAccountId: clerkUserId,
          username: data.metaName || data.metaUserId || 'meta_connected',
          connectionStatus: 'CONNECTED',
          permissionStatus: 'AUTHORIZED',
          accountMetadata: JSON.stringify({
            metaUserId: data.metaUserId ?? null,
            metaName: data.metaName ?? null,
          }),
          lastSyncedAt: new Date(),
        },
        update: {
          creatorId,
          username: data.metaName || data.metaUserId || 'meta_connected',
          connectionStatus: 'CONNECTED',
          permissionStatus: 'AUTHORIZED',
          accountMetadata: JSON.stringify({
            metaUserId: data.metaUserId ?? null,
            metaName: data.metaName ?? null,
          }),
          lastSyncedAt: new Date(),
        },
        select: { id: true },
      });

      await prisma.socialToken.upsert({
        where: { socialAccountId: saved.id },
        create: {
          socialAccountId: saved.id,
          accessToken: encryptedToken,
          scope: data.scopes.join(','),
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        },
        update: {
          accessToken: encryptedToken,
          scope: data.scopes.join(','),
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        },
      });
    })(),
  ]);
}

function isTokenExpired(expiresAt?: string | Date | null): boolean {
  if (!expiresAt) return false;
  const ms = expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime();
  if (!Number.isFinite(ms)) return false;
  return Date.now() >= ms;
}

export async function getStoredDirectMetaToken(
  clerkUserId: string,
  preloadedClerkUser?: ClerkUser
): Promise<StoredDirectMetaToken | null> {
  // 1. Check PostgreSQL SocialAccount/SocialToken
  try {
    const dbAccount = await prisma.socialAccount.findUnique({
      where: {
        platform_platformAccountId: {
          platform: META_DB_PLATFORM,
          platformAccountId: clerkUserId,
        },
      },
      include: { token: true },
    });

    if (
      dbAccount &&
      dbAccount.connectionStatus === 'CONNECTED' &&
      dbAccount.token?.accessToken &&
      !isTokenExpired(dbAccount.token.expiresAt)
    ) {
      const accessToken = decryptMetaToken(dbAccount.token.accessToken);
      let metaUserId: string | undefined;
      let metaName: string | undefined;
      if (dbAccount.accountMetadata) {
        try {
          const parsed = JSON.parse(dbAccount.accountMetadata) as {
            metaUserId?: string;
            metaName?: string;
          };
          metaUserId = parsed.metaUserId ?? undefined;
          metaName = parsed.metaName ?? undefined;
        } catch {
          // ignore malformed JSON
        }
      }
      return {
        accessToken,
        scopes: (dbAccount.token.scope || '')
          .split(/[\s,]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        expiresAt: dbAccount.token.expiresAt ? dbAccount.token.expiresAt.toISOString() : null,
        metaUserId,
        metaName,
        updatedAt: dbAccount.token.updatedAt.toISOString(),
      };
    }
  } catch {
    // Fall through to Clerk privateMetadata / memory
  }

  // 2. Check Clerk server-only privateMetadata
  try {
    const user =
      preloadedClerkUser ?? (await (await clerkClient()).users.getUser(clerkUserId));
    const record = user.privateMetadata?.metaOAuth as
      | ClerkPrivateMetaOAuthRecord
      | undefined;

    if (record?.encryptedToken && !isTokenExpired(record.expiresAt)) {
      return {
        accessToken: decryptMetaToken(record.encryptedToken),
        scopes: Array.isArray(record.scopes) ? record.scopes : [],
        expiresAt: record.expiresAt ?? null,
        metaUserId: record.metaUserId,
        metaName: record.metaName,
        updatedAt: record.updatedAt,
      };
    }
  } catch {
    // Fall through to memory cache
  }

  // 3. In-memory fallback
  const mem = fallbackMemoryTokenStore.get(clerkUserId);
  if (mem && !isTokenExpired(mem.expiresAt)) {
    return mem;
  }

  return null;
}

export async function clearDirectMetaConnection(clerkUserId: string): Promise<void> {
  fallbackMemoryTokenStore.delete(clerkUserId);

  const client = await clerkClient();
  await Promise.allSettled([
    client.users.updateUserMetadata(clerkUserId, {
      privateMetadata: {
        metaOAuth: null,
      },
    }),
    (async () => {
      const account = await prisma.socialAccount.findUnique({
        where: {
          platform_platformAccountId: {
            platform: META_DB_PLATFORM,
            platformAccountId: clerkUserId,
          },
        },
        select: { id: true, creatorId: true },
      });
      if (account) {
        await prisma.socialToken.deleteMany({ where: { socialAccountId: account.id } });
        await prisma.socialAccount.update({
          where: { id: account.id },
          data: { connectionStatus: 'DISCONNECTED' },
        });
        await prisma.socialAccount.updateMany({
          where: {
            creatorId: account.creatorId,
            platform: { in: ['FACEBOOK', 'INSTAGRAM'] },
          },
          data: { connectionStatus: 'DISCONNECTED' },
        });
      }
    })(),
  ]);
}
