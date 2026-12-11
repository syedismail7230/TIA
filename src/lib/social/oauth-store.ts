import crypto from 'crypto';
import { clerkClient } from '@clerk/nextjs/server';
import type { User as ClerkUser } from '@clerk/nextjs/server';
import prisma from '@/lib/db/prisma';
import { syncClerkUserToPrisma } from '@/lib/auth/clerk-sync';

const DEFAULT_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export interface OAuthStatePayload {
  userId: string;
  platform: string;
  returnTo: string;
  nonce: string;
  exp: number;
}

export interface StoredDirectOAuthToken {
  accessToken: string;
  scopes: string[];
  expiresAt?: string | null;
  accountId?: string;
  accountName?: string;
  updatedAt: string;
}

interface ClerkPrivateOAuthRecord {
  encryptedToken: string;
  scopes: string[];
  expiresAt?: string | null;
  accountId?: string;
  accountName?: string;
  updatedAt: string;
}

export interface DirectOAuthStorageTarget {
  dbPlatform: string;
  privateMetadataKey: 'metaOAuth' | 'instagramOAuth';
  memoryStore: Map<string, StoredDirectOAuthToken>;
}

function getTokenEncryptionKey(): Buffer {
  const secret =
    process.env.META_TOKEN_ENCRYPTION_KEY ||
    process.env.CLERK_SECRET_KEY ||
    process.env.JWT_SECRET ||
    process.env.META_APP_SECRET ||
    process.env.INSTAGRAM_CLIENT_SECRET ||
    'tia_meta_oauth_fallback_secret_2026';
  return crypto.createHash('sha256').update(secret).digest();
}

function getStateSigningSecret(): Buffer {
  const secret =
    process.env.JWT_SECRET ||
    process.env.CLERK_SECRET_KEY ||
    process.env.META_APP_SECRET ||
    process.env.INSTAGRAM_CLIENT_SECRET ||
    'tia_meta_state_fallback_secret_2026';
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptOAuthToken(plainToken: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getTokenEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptOAuthToken(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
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

export function sanitizeOAuthReturnPath(
  candidate: string | null | undefined,
  defaultPath = '/creator?tab=social-media'
): string {
  if (!candidate || typeof candidate !== 'string') {
    return defaultPath;
  }
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return defaultPath;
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

export function createSignedOAuthState(params: {
  userId: string;
  platform: string;
  returnTo: string;
  ttlMs?: number;
}): { stateToken: string; nonce: string } {
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload: OAuthStatePayload = {
    userId: params.userId,
    platform: params.platform,
    returnTo: sanitizeOAuthReturnPath(params.returnTo),
    nonce,
    exp: Date.now() + (params.ttlMs ?? DEFAULT_OAUTH_STATE_TTL_MS),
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

export function verifySignedOAuthState(
  stateToken: string,
  cookieNonce?: string | null
): OAuthStatePayload {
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
  ) as OAuthStatePayload;

  if (!payload.userId || !payload.nonce || typeof payload.exp !== 'number') {
    throw new Error('Incomplete OAuth state payload.');
  }
  if (Date.now() > payload.exp) {
    throw new Error('Authorization session expired. Please try connecting again.');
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

export function isOAuthTokenExpired(expiresAt?: string | Date | null): boolean {
  if (!expiresAt) return false;
  const ms = expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime();
  if (!Number.isFinite(ms)) return false;
  return Date.now() >= ms;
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

export async function saveDirectOAuthToken(
  target: DirectOAuthStorageTarget,
  clerkUserId: string,
  data: {
    accessToken: string;
    scopes: string[];
    expiresAt: string | null;
    accountId?: string;
    accountName?: string;
  }
): Promise<void> {
  const updatedAt = new Date().toISOString();
  const encryptedToken = encryptOAuthToken(data.accessToken);

  target.memoryStore.set(clerkUserId, {
    accessToken: data.accessToken,
    scopes: data.scopes,
    expiresAt: data.expiresAt,
    accountId: data.accountId,
    accountName: data.accountName,
    updatedAt,
  });

  const client = await clerkClient();
  const clerkUser = await client.users.getUser(clerkUserId);

  const clerkRecord: ClerkPrivateOAuthRecord = {
    encryptedToken,
    scopes: data.scopes,
    expiresAt: data.expiresAt,
    accountId: data.accountId,
    accountName: data.accountName,
    updatedAt,
  };

  await Promise.allSettled([
    client.users.updateUserMetadata(clerkUserId, {
      privateMetadata: {
        [target.privateMetadataKey]: clerkRecord,
      },
    }),
    (async () => {
      const creatorId = await resolveCreatorIdForUser(clerkUser);
      if (!creatorId) return;

      const saved = await prisma.socialAccount.upsert({
        where: {
          platform_platformAccountId: {
            platform: target.dbPlatform,
            platformAccountId: clerkUserId,
          },
        },
        create: {
          creatorId,
          platform: target.dbPlatform,
          platformAccountId: clerkUserId,
          username: data.accountName || data.accountId || `${target.dbPlatform.toLowerCase()}_connected`,
          connectionStatus: 'CONNECTED',
          permissionStatus: 'AUTHORIZED',
          accountMetadata: JSON.stringify({
            accountId: data.accountId ?? null,
            accountName: data.accountName ?? null,
          }),
          lastSyncedAt: new Date(),
        },
        update: {
          creatorId,
          username: data.accountName || data.accountId || `${target.dbPlatform.toLowerCase()}_connected`,
          connectionStatus: 'CONNECTED',
          permissionStatus: 'AUTHORIZED',
          accountMetadata: JSON.stringify({
            accountId: data.accountId ?? null,
            accountName: data.accountName ?? null,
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

export async function getStoredDirectOAuthToken(
  target: DirectOAuthStorageTarget,
  clerkUserId: string,
  preloadedClerkUser?: ClerkUser
): Promise<StoredDirectOAuthToken | null> {
  try {
    const dbAccount = await prisma.socialAccount.findUnique({
      where: {
        platform_platformAccountId: {
          platform: target.dbPlatform,
          platformAccountId: clerkUserId,
        },
      },
      include: { token: true },
    });

    if (
      dbAccount &&
      dbAccount.connectionStatus === 'CONNECTED' &&
      dbAccount.token?.accessToken &&
      !isOAuthTokenExpired(dbAccount.token.expiresAt)
    ) {
      const accessToken = decryptOAuthToken(dbAccount.token.accessToken);
      let accountId: string | undefined;
      let accountName: string | undefined;
      if (dbAccount.accountMetadata) {
        try {
          const parsed = JSON.parse(dbAccount.accountMetadata) as {
            accountId?: string;
            accountName?: string;
            metaUserId?: string;
            metaName?: string;
          };
          accountId = parsed.accountId ?? parsed.metaUserId ?? undefined;
          accountName = parsed.accountName ?? parsed.metaName ?? undefined;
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
        accountId,
        accountName,
        updatedAt: dbAccount.token.updatedAt.toISOString(),
      };
    }
  } catch {
    // Fall through to Clerk privateMetadata / memory
  }

  try {
    const user =
      preloadedClerkUser ?? (await (await clerkClient()).users.getUser(clerkUserId));
    const record = user.privateMetadata?.[target.privateMetadataKey] as
      | ClerkPrivateOAuthRecord
      | undefined;

    if (record?.encryptedToken && !isOAuthTokenExpired(record.expiresAt)) {
      return {
        accessToken: decryptOAuthToken(record.encryptedToken),
        scopes: Array.isArray(record.scopes) ? record.scopes : [],
        expiresAt: record.expiresAt ?? null,
        accountId: record.accountId,
        accountName: record.accountName,
        updatedAt: record.updatedAt,
      };
    }
  } catch {
    // Fall through to memory cache
  }

  const mem = target.memoryStore.get(clerkUserId);
  if (mem && !isOAuthTokenExpired(mem.expiresAt)) {
    return mem;
  }

  return null;
}

export async function clearDirectOAuthToken(
  target: DirectOAuthStorageTarget,
  clerkUserId: string,
  disconnectPlatforms: string[]
): Promise<void> {
  target.memoryStore.delete(clerkUserId);

  const client = await clerkClient();
  await Promise.allSettled([
    client.users.updateUserMetadata(clerkUserId, {
      privateMetadata: {
        [target.privateMetadataKey]: null,
      },
    }),
    (async () => {
      const account = await prisma.socialAccount.findUnique({
        where: {
          platform_platformAccountId: {
            platform: target.dbPlatform,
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
        if (disconnectPlatforms.length > 0) {
          await prisma.socialAccount.updateMany({
            where: {
              creatorId: account.creatorId,
              platform: { in: disconnectPlatforms },
            },
            data: { connectionStatus: 'DISCONNECTED' },
          });
        }
      }
    })(),
  ]);
}
