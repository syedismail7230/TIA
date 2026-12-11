import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { auth } from '@clerk/nextjs/server';
import {
  exchangeMetaCodeForLongLivedToken,
  META_OAUTH_STATE_COOKIE,
  resolveMetaCallbackUri,
  resolveRequestOrigin,
  saveDirectMetaToken,
  verifySignedMetaOAuthState,
} from '@/lib/social/meta-oauth';
import { fetchMetaAnalytics } from '@/lib/social/fetchers';
import { upsertSocialAnalyticsSnapshot } from '@/lib/social/repository';

export const dynamic = 'force-dynamic';

function buildReturnRedirect(
  origin: string,
  returnTo: string,
  params: Record<string, string>
): NextResponse {
  const target = new URL(returnTo, origin);
  for (const [key, value] of Object.entries(params)) {
    target.searchParams.set(key, value);
  }
  const response = NextResponse.redirect(target.toString());
  response.cookies.delete(META_OAUTH_STATE_COOKIE);
  return response;
}

export async function GET(request: Request) {
  const origin = resolveRequestOrigin(request);
  const reqUrl = new URL(request.url);
  const code = reqUrl.searchParams.get('code');
  const stateToken = reqUrl.searchParams.get('state');
  const error = reqUrl.searchParams.get('error');
  const errorDescription = reqUrl.searchParams.get('error_description');

  let returnTo = '/creator?tab=social-media';
  const cookieStore = await cookies();
  const cookieNonce = cookieStore.get(META_OAUTH_STATE_COOKIE)?.value ?? null;

  let verifiedState;
  if (stateToken) {
    try {
      verifiedState = verifySignedMetaOAuthState(stateToken, cookieNonce);
      returnTo = verifiedState.returnTo;
    } catch (err) {
      return buildReturnRedirect(origin, returnTo, {
        meta_error:
          err instanceof Error ? err.message : 'Invalid Meta OAuth callback state.',
      });
    }
  } else {
    return buildReturnRedirect(origin, returnTo, {
      meta_error: errorDescription || error || 'Missing Meta OAuth state parameter.',
    });
  }

  if (error || !code) {
    const message =
      error === 'access_denied'
        ? 'Meta permissions were cancelled or denied.'
        : errorDescription || error || 'Authorization code missing from Meta callback.';
    return buildReturnRedirect(origin, returnTo, { meta_error: message });
  }

  const { userId } = await auth();
  if (!userId || userId !== verifiedState.userId) {
    return buildReturnRedirect(origin, returnTo, {
      meta_error: 'Your TIA session changed during authorization. Please sign in and reconnect.',
    });
  }

  try {
    const redirectUri = resolveMetaCallbackUri(request);
    const tokenBundle = await exchangeMetaCodeForLongLivedToken({
      code,
      redirectUri,
    });

    await saveDirectMetaToken(userId, tokenBundle);

    // Populate initial Facebook Page snapshot immediately (and IG only if instagram_basic granted)
    try {
      const metaBundle = await fetchMetaAnalytics(userId);
      const writes = [upsertSocialAnalyticsSnapshot(userId, metaBundle.facebook)];
      if (metaBundle.instagram.status !== 'not_connected') {
        writes.push(upsertSocialAnalyticsSnapshot(userId, metaBundle.instagram));
      }
      await Promise.all(writes);
    } catch {
      // Non-fatal: token is saved; user can still hit Sync Analytics Now
    }

    return buildReturnRedirect(origin, returnTo, {
      meta_connected: verifiedState.platform,
    });
  } catch (err) {
    return buildReturnRedirect(origin, returnTo, {
      meta_error:
        err instanceof Error ? err.message : 'Failed to finalize Meta account connection.',
    });
  }
}
