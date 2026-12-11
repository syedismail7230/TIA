import { auth, clerkClient } from '@clerk/nextjs/server';
import type { OAuthProvider } from '@clerk/shared/types';
import {
  getMissingScopes,
  isVerifiedExternalAccount,
  matchesSocialPlatform,
} from './scopes';
import { getStoredDirectMetaToken } from './meta-oauth';
import { getStoredDirectInstagramToken } from './instagram-oauth';
import type { SupportedSocialProvider } from './types';

export class SocialTokenError extends Error {
  readonly code:
    | 'AUTH_REQUIRED'
    | 'NOT_CONNECTED'
    | 'MISSING_SCOPES'
    | 'TOKEN_UNAVAILABLE';
  readonly status: number;
  readonly provider: SupportedSocialProvider;
  readonly missingScopes?: string[];

  constructor(params: {
    message: string;
    code:
      | 'AUTH_REQUIRED'
      | 'NOT_CONNECTED'
      | 'MISSING_SCOPES'
      | 'TOKEN_UNAVAILABLE';
    status: number;
    provider: SupportedSocialProvider;
    missingScopes?: string[];
  }) {
    super(params.message);
    this.name = 'SocialTokenError';
    this.code = params.code;
    this.status = params.status;
    this.provider = params.provider;
    this.missingScopes = params.missingScopes;
  }
}

export interface ClerkOAuthTokenResult {
  userId: string;
  provider: OAuthProvider;
  token: string;
  scopes: string[];
  externalAccountId: string;
}

export async function requireAuthenticatedClerkUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) {
    throw new SocialTokenError({
      message: 'Authentication required. Please sign in to connect or sync social accounts.',
      code: 'AUTH_REQUIRED',
      status: 401,
      provider: 'youtube',
    });
  }
  return userId;
}

export async function getClerkOAuthToken(params: {
  userId: string;
  provider: OAuthProvider;
  fallbackProviders?: OAuthProvider[];
  logicalPlatform: SupportedSocialProvider;
  requiredScopes?: readonly string[];
}): Promise<ClerkOAuthTokenResult> {
  // Check TIA direct Instagram Login token first when resolving Instagram
  if (params.logicalPlatform === 'instagram') {
    const directIg = await getStoredDirectInstagramToken(params.userId);
    if (directIg?.accessToken) {
      return {
        userId: params.userId,
        provider: 'instagram' as OAuthProvider,
        token: directIg.accessToken,
        scopes: directIg.scopes,
        externalAccountId: directIg.accountId || `instagram_direct_${params.userId}`,
      };
    }
  }

  // Check TIA direct Meta OAuth token for Facebook / Page-linked Instagram
  if (params.logicalPlatform === 'facebook' || params.logicalPlatform === 'instagram') {
    const directMeta = await getStoredDirectMetaToken(params.userId);
    if (directMeta?.accessToken) {
      const grantedScopes = directMeta.scopes;
      if (
        params.requiredScopes &&
        params.requiredScopes.length > 0 &&
        grantedScopes.length > 0
      ) {
        const missing = getMissingScopes(grantedScopes, params.requiredScopes);
        if (missing.length > 0) {
          throw new SocialTokenError({
            message: `Missing required analytics permissions (${missing.join(', ')}). Please reauthorize access.`,
            code: 'MISSING_SCOPES',
            status: 403,
            provider: params.logicalPlatform,
            missingScopes: missing,
          });
        }
      }

      return {
        userId: params.userId,
        provider: 'facebook' as OAuthProvider,
        token: directMeta.accessToken,
        scopes: grantedScopes,
        externalAccountId: directMeta.metaUserId || `meta_direct_${params.userId}`,
      };
    }
  }

  const client = await clerkClient();

  // Deduplicate canonical provider names without triggering oauth_ deprecation warnings
  const candidates = Array.from(
    new Set(
      [params.provider, ...(params.fallbackProviders ?? [])].map((p) =>
        String(p).replace(/^oauth_/, '') as OAuthProvider
      )
    )
  );

  let lastNotFound = false;

  for (const candidate of candidates) {
    try {
      const response = await client.users.getUserOauthAccessToken(
        params.userId,
        candidate
      );
      const tokenRecord = response.data?.[0];

      if (!tokenRecord?.token) {
        lastNotFound = true;
        continue;
      }

      const grantedScopes = (tokenRecord.scopes ?? [])
        .flatMap((s) => s.split(/[\s,]+/))
        .map((s) => s.trim())
        .filter(Boolean);

      if (params.requiredScopes && params.requiredScopes.length > 0 && grantedScopes.length > 0) {
        const missing = getMissingScopes(grantedScopes, params.requiredScopes);
        if (missing.length > 0) {
          throw new SocialTokenError({
            message: `Missing required analytics permissions (${missing.join(', ')}). Please reauthorize access.`,
            code: 'MISSING_SCOPES',
            status: 403,
            provider: params.logicalPlatform,
            missingScopes: missing,
          });
        }
      }

      return {
        userId: params.userId,
        provider: candidate,
        token: tokenRecord.token,
        scopes: grantedScopes,
        externalAccountId: tokenRecord.externalAccountId,
      };
    } catch (error) {
      if (error instanceof SocialTokenError) {
        throw error;
      }

      const status =
        typeof (error as { status?: unknown })?.status === 'number'
          ? (error as { status: number }).status
          : undefined;
      const message =
        error instanceof Error ? error.message : 'Unable to retrieve OAuth token from Clerk.';

      // Clerk returns 400/404/422 when the user hasn't connected the provider yet
      if (
        status === 400 ||
        status === 404 ||
        status === 422 ||
        /not found|no external account|oauth access token/i.test(message)
      ) {
        lastNotFound = true;
        continue;
      }

      throw new SocialTokenError({
        message: `Failed to retrieve OAuth access token: ${message}`,
        code: 'TOKEN_UNAVAILABLE',
        status: status ?? 502,
        provider: params.logicalPlatform,
      });
    }
  }

  if (lastNotFound) {
    let clerkUser;
    try {
      clerkUser = await client.users.getUser(params.userId);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 404) {
        throw new SocialTokenError({
          message:
            'Session user was not found in the active environment. Please sign out, verify deployment auth keys match, and sign in again.',
          code: 'TOKEN_UNAVAILABLE',
          status: 401,
          provider: params.logicalPlatform,
        });
      }
      throw new SocialTokenError({
        message: 'Unable to load account profile for social sync.',
        code: 'TOKEN_UNAVAILABLE',
        status: status ?? 502,
        provider: params.logicalPlatform,
      });
    }

    const matchingAccount = (clerkUser.externalAccounts ?? []).find(
      (acc) =>
        isVerifiedExternalAccount(acc) &&
        matchesSocialPlatform(String(acc.provider), params.logicalPlatform)
    );

    if (!matchingAccount) {
      throw new SocialTokenError({
        message: `No connected ${params.logicalPlatform} account found for this profile.`,
        code: 'NOT_CONNECTED',
        status: 404,
        provider: params.logicalPlatform,
      });
    }

    throw new SocialTokenError({
      message: `Your ${params.logicalPlatform} account is linked, but an active analytics token is unavailable. Click "Reauthorize / Grant Analytics Access" to refresh permissions.`,
      code: 'MISSING_SCOPES',
      status: 403,
      provider: params.logicalPlatform,
    });
  }

  throw new SocialTokenError({
    message: `OAuth token unavailable for ${params.logicalPlatform}.`,
    code: 'TOKEN_UNAVAILABLE',
    status: 502,
    provider: params.logicalPlatform,
  });
}

export async function getLinkedSocialProvidersForUser(
  userId: string
): Promise<{
  providers: SupportedSocialProvider[];
  rawProviders: string[];
}> {
  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const rawProviders = (user.externalAccounts ?? [])
    .filter((acc) => isVerifiedExternalAccount(acc))
    .map((acc) => String(acc.provider).toLowerCase());

  const detected = new Set<SupportedSocialProvider>();
  for (const provider of rawProviders) {
    if (provider.includes('google') || provider.includes('youtube')) {
      detected.add('youtube');
    } else if (provider.includes('facebook')) {
      detected.add('facebook');
      // Meta Graph API discovers IG Business/Creator via connected Facebook Pages too
      detected.add('instagram');
    } else if (provider.includes('instagram')) {
      detected.add('instagram');
    } else if (provider === 'x' || provider === 'oauth_x' || provider.includes('twitter')) {
      detected.add('x');
    }
  }

  const [directMeta, directIg] = await Promise.all([
    getStoredDirectMetaToken(userId, user),
    getStoredDirectInstagramToken(userId, user),
  ]);
  if (directMeta?.accessToken) {
    detected.add('facebook');
    if (directMeta.scopes.some((s) => s.toLowerCase() === 'instagram_basic')) {
      detected.add('instagram');
    }
    if (!rawProviders.includes('meta_direct')) {
      rawProviders.push('meta_direct');
    }
  }
  if (directIg?.accessToken) {
    detected.add('instagram');
    if (!rawProviders.includes('instagram_direct')) {
      rawProviders.push('instagram_direct');
    }
  }

  return {
    providers: Array.from(detected),
    rawProviders,
  };
}
