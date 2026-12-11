import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import {
  buildMetaAuthorizeUrl,
  createSignedMetaOAuthState,
  META_OAUTH_STATE_COOKIE,
  resolveMetaCallbackUri,
  resolveRequestOrigin,
  sanitizeMetaReturnPath,
} from '@/lib/social/meta-oauth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const origin = resolveRequestOrigin(request);
  const url = new URL(request.url);
  const returnTo = sanitizeMetaReturnPath(url.searchParams.get('returnTo'));
  const rawPlatform = (url.searchParams.get('platform') || 'instagram').toLowerCase();
  const platform = rawPlatform === 'facebook' ? 'facebook' : 'instagram';
  const reauthorize = url.searchParams.get('reauthorize') === '1';

  const { userId } = await auth();
  if (!userId) {
    const signInUrl = new URL('/sign-in', origin);
    signInUrl.searchParams.set('redirect_url', returnTo);
    return NextResponse.redirect(signInUrl.toString());
  }

  try {
    const redirectUri = resolveMetaCallbackUri(request);
    const { stateToken, nonce } = createSignedMetaOAuthState({
      userId,
      platform,
      returnTo,
    });
    const authorizeUrl = buildMetaAuthorizeUrl({
      redirectUri,
      stateToken,
      reauthorize,
    });

    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(META_OAUTH_STATE_COOKIE, nonce, {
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
      'meta_error',
      err instanceof Error ? err.message : 'Unable to start Meta OAuth flow.'
    );
    return NextResponse.redirect(fallbackUrl.toString());
  }
}
