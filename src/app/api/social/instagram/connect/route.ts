import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import {
  buildInstagramAuthorizeUrl,
  createSignedInstagramOAuthState,
  INSTAGRAM_OAUTH_STATE_COOKIE,
  resolveInstagramCallbackUri,
} from '@/lib/social/instagram-oauth';
import {
  resolveRequestOrigin,
  sanitizeOAuthReturnPath,
} from '@/lib/social/oauth-store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const origin = resolveRequestOrigin(request);
  const url = new URL(request.url);
  const returnTo = sanitizeOAuthReturnPath(url.searchParams.get('returnTo'));
  const forceAuth = url.searchParams.get('reauthorize') === '1';

  const { userId } = await auth();
  if (!userId) {
    const signInUrl = new URL('/sign-in', origin);
    signInUrl.searchParams.set('redirect_url', returnTo);
    return NextResponse.redirect(signInUrl.toString());
  }

  try {
    const redirectUri = resolveInstagramCallbackUri(request);
    const { stateToken, nonce } = createSignedInstagramOAuthState({
      userId,
      returnTo,
    });
    const authorizeUrl = buildInstagramAuthorizeUrl({
      redirectUri,
      stateToken,
      forceAuth,
    });

    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(INSTAGRAM_OAUTH_STATE_COOKIE, nonce, {
      httpOnly: true,
      sameSite: 'lax',
      secure: origin.startsWith('https://'),
      path: '/',
      maxAge: 600,
    });
    return response;
  } catch (err) {
    const fallbackUrl = new URL(returnTo, origin);
    fallbackUrl.searchParams.set(
      'ig_error',
      err instanceof Error ? err.message : 'Unable to start Instagram OAuth flow.'
    );
    return NextResponse.redirect(fallbackUrl.toString());
  }
}
