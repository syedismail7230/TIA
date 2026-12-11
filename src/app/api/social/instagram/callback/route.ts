import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { auth } from '@clerk/nextjs/server';
import {
  exchangeInstagramCodeForLongLivedToken,
  INSTAGRAM_OAUTH_STATE_COOKIE,
  resolveInstagramCallbackUri,
  saveDirectInstagramToken,
  verifySignedInstagramOAuthState,
} from '@/lib/social/instagram-oauth';
import { resolveRequestOrigin } from '@/lib/social/oauth-store';
import { fetchDirectInstagramAnalytics } from '@/lib/social/fetchers';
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
  response.cookies.delete(INSTAGRAM_OAUTH_STATE_COOKIE);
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
  const cookieNonce = cookieStore.get(INSTAGRAM_OAUTH_STATE_COOKIE)?.value ?? null;

  let verifiedState;
  if (stateToken) {
    try {
      verifiedState = verifySignedInstagramOAuthState(stateToken, cookieNonce);
      returnTo = verifiedState.returnTo;
    } catch (err) {
      return buildReturnRedirect(origin, returnTo, {
        ig_error:
          err instanceof Error
            ? err.message
            : 'Invalid Instagram OAuth callback state.',
      });
    }
  } else {
    return buildReturnRedirect(origin, returnTo, {
      ig_error: errorDescription || error || 'Missing Instagram OAuth state parameter.',
    });
  }

  if (error || !code) {
    const message =
      error === 'access_denied'
        ? 'Instagram authorization was cancelled or denied.'
        : errorDescription || error || 'Authorization code missing from Instagram callback.';
    return buildReturnRedirect(origin, returnTo, { ig_error: message });
  }

  const { userId } = await auth();
  if (!userId || userId !== verifiedState.userId) {
    return buildReturnRedirect(origin, returnTo, {
      ig_error:
        'Your TIA session changed during authorization. Please sign in and reconnect.',
    });
  }

  try {
    const redirectUri = resolveInstagramCallbackUri(request);
    const tokenBundle = await exchangeInstagramCodeForLongLivedToken({
      code,
      redirectUri,
    });

    await saveDirectInstagramToken(userId, tokenBundle);

    try {
      const igSnapshot = await fetchDirectInstagramAnalytics(userId);
      await upsertSocialAnalyticsSnapshot(userId, igSnapshot);
    } catch {
      // Non-fatal: token saved cleanly; user can sync manually too
    }

    return buildReturnRedirect(origin, returnTo, { ig_connected: '1' });
  } catch (err) {
    return buildReturnRedirect(origin, returnTo, {
      ig_error:
        err instanceof Error
          ? err.message
          : 'Failed to finalize Instagram account connection.',
    });
  }
}
