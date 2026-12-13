// ============================================================================
// TIA EDGE MIDDLEWARE (CLERK AUTHENTICATION)
// Covers: Clerk Middleware, Route Guarding, Rate Limiting,
// Reverse Proxy Headers, Distributed Tracing (x-request-id), CORS
// ============================================================================

import { NextResponse } from 'next/server';
import type { NextFetchEvent, NextRequest } from 'next/server';
import { clerkMiddleware } from '@clerk/nextjs/server';
import { jwtVerify } from 'jose';

const LEGACY_PLACEHOLDER_FRAGMENT = 'tia_production_grade_jwt_secret_key';

function getEdgeJwtSecretBytes(): Uint8Array | null {
  const rawJwtSecret = process.env.JWT_SECRET;
  if (rawJwtSecret && !rawJwtSecret.includes(LEGACY_PLACEHOLDER_FRAGMENT)) {
    return new TextEncoder().encode(rawJwtSecret);
  }
  const clerkSecret = process.env.CLERK_SECRET_KEY;
  if (clerkSecret && clerkSecret.trim().length > 0) {
    return new TextEncoder().encode(`tia_hmac_session:${clerkSecret.trim()}`);
  }
  if (process.env.NODE_ENV === 'production') {
    return null;
  }
  return new TextEncoder().encode('tia-local-dev-only-ephemeral-secret-not-for-prod');
}

const SESSION_COOKIE_NAME = 'tia_session_token';
const IMPERSONATOR_COOKIE_NAME = 'tia_admin_impersonator';

// ----------------------------------------------------------------------------
// In-Memory Token Bucket Rate Limiter (Edge Compatible)
// ----------------------------------------------------------------------------
interface RateLimitBucket {
  tokens: number;
  lastRefill: number;
}

const rateLimitMap = new Map<string, RateLimitBucket>();
const RATE_LIMIT_CAPACITY = 60; // Max 60 requests per window
const REFILL_RATE_PER_SECOND = 1; // 1 token added per second (60/min steady-state)
const STRICT_AUTH_CAPACITY = 10; // Stricter for auth & sensitive routes (10/min)

function isRateLimited(key: string, capacity: number = RATE_LIMIT_CAPACITY): { limited: boolean; remaining: number } {
  const now = Date.now();
  let bucket = rateLimitMap.get(key);

  if (!bucket) {
    bucket = { tokens: capacity - 1, lastRefill: now };
    rateLimitMap.set(key, bucket);
    return { limited: false, remaining: capacity - 1 };
  }

  const elapsedSeconds = (now - bucket.lastRefill) / 1000;
  bucket.tokens = Math.min(capacity, bucket.tokens + elapsedSeconds * REFILL_RATE_PER_SECOND);
  bucket.lastRefill = now;

  if (bucket.tokens < 1) {
    return { limited: true, remaining: 0 };
  }

  bucket.tokens -= 1;
  return { limited: false, remaining: Math.floor(bucket.tokens) };
}

// Allowed CORS origins
const ALLOWED_ORIGINS = [
  'https://www.theinfluencers.agency',
  'https://theinfluencers.agency',
  'https://tia-omega-silk.vercel.app',
  'http://localhost:3000',
  'http://localhost:3001',
];

function applySecurityHeaders(response: NextResponse, requestId: string, origin: string) {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(self), microphone=(), geolocation=(), interest-cohort=()'
  );

  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  response.headers.set('x-request-id', requestId);
  if (ALLOWED_ORIGINS.includes(origin) || process.env.NODE_ENV !== 'production') {
    if (origin) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Credentials', 'true');
    }
  }
}

async function handleMiddlewareRequest(
  request: NextRequest,
  resolveClerkAuth?: () => Promise<{
    isAuthenticated: boolean;
    userId: string | null;
    sessionClaims: Record<string, unknown> | null;
  }>
): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const origin = request.headers.get('origin') || '';
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';

  const requestId =
    request.headers.get('x-request-id') || `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

  // 1. Handle CORS Preflight early
  if (request.method === 'OPTIONS') {
    const isAllowed = ALLOWED_ORIGINS.includes(origin) || process.env.NODE_ENV !== 'production';
    const preflightRes = new NextResponse(null, { status: 204 });
    if (isAllowed && origin) {
      preflightRes.headers.set('Access-Control-Allow-Origin', origin);
      preflightRes.headers.set('Access-Control-Allow-Credentials', 'true');
      preflightRes.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      preflightRes.headers.set(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With, Idempotency-Key, x-request-id'
      );
      preflightRes.headers.set('Access-Control-Max-Age', '86400');
    }
    return preflightRes;
  }

  // 2. Rate Limiting for API routes
  if (pathname.startsWith('/api/')) {
    const isStrictRoute = pathname.includes('/auth/') || pathname.includes('/payments/');
    const limitCapacity = isStrictRoute ? STRICT_AUTH_CAPACITY : RATE_LIMIT_CAPACITY;
    const rateKey = `${ip}:${isStrictRoute ? 'strict' : 'general'}`;

    const { limited } = isRateLimited(rateKey, limitCapacity);

    if (limited) {
      return NextResponse.json(
        {
          success: false,
          error: 'Too Many Requests',
          message: 'Rate limit exceeded. Please throttle your requests.',
          retryAfterSeconds: 30,
        },
        {
          status: 429,
          headers: {
            'Retry-After': '30',
            'X-RateLimit-Limit': String(limitCapacity),
            'X-RateLimit-Remaining': '0',
            'x-request-id': requestId,
          },
        }
      );
    }
  }

  // 3. Edge-Level Protected Route Guarding (Clerk Auth + Admin Impersonation)
  // Public creator portfolios (/creator/<username>) remain accessible for QR scans & sharing;
  // /creator (dashboard) and /creator/profile (authenticated self-view) remain protected.
  const isPublicCreatorProfileRoute =
    /^\/creator\/[^/]+\/?$/.test(pathname) && pathname !== '/creator/profile';
  const isPublicBrandListingRoute = pathname.startsWith('/brand-listing');

  const isProtectedRoute =
    pathname.startsWith('/admin') ||
    (pathname.startsWith('/brand') && !isPublicBrandListingRoute) ||
    (pathname.startsWith('/creator') && !isPublicCreatorProfileRoute) ||
    pathname.startsWith('/workspace') ||
    pathname.startsWith('/oauth/consent');

  if (isProtectedRoute) {
    let clerkAuthenticated = false;
    let clerkRole = '';
    if (resolveClerkAuth) {
      try {
        const clerkAuth = await resolveClerkAuth();
        clerkAuthenticated = Boolean(clerkAuth.isAuthenticated && clerkAuth.userId);
        const claims = clerkAuth.sessionClaims as Record<string, any> | null;
        clerkRole = String(claims?.metadata?.role || claims?.publicMetadata?.role || '');
      } catch {
        clerkAuthenticated = false;
      }
    }

    // Admin Impersonation check (set only by TIA_SUPER_ADMIN from /admin)
    let isImpersonating = false;
    let impersonatedRole = '';
    const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const impersonatorToken = request.cookies.get(IMPERSONATOR_COOKIE_NAME)?.value;
    if (impersonatorToken && sessionToken) {
      try {
        const edgeSecret = getEdgeJwtSecretBytes();
        if (edgeSecret) {
          await jwtVerify(impersonatorToken, edgeSecret);
          const verifiedTarget = await jwtVerify(sessionToken, edgeSecret);
          isImpersonating = true;
          impersonatedRole = String(verifiedTarget.payload?.role || '');
        }
      } catch {
        isImpersonating = false;
      }
    }

    if (!clerkAuthenticated && !isImpersonating) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect_url', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (pathname.startsWith('/admin')) {
      const resolvedRole = isImpersonating ? impersonatedRole : clerkRole;
      if (resolvedRole && !resolvedRole.startsWith('TIA_') && resolvedRole !== 'TIA_SUPER_ADMIN') {
        return NextResponse.redirect(new URL('/login?error=forbidden', request.url));
      }
    }
  }

  const response = NextResponse.next();
  applySecurityHeaders(response, requestId, origin);
  return response;
}

const clerkProtectedMiddleware = clerkMiddleware(async (auth, request: NextRequest) => {
  return handleMiddlewareRequest(request, async () => {
    const clerkAuth = await auth();
    return {
      isAuthenticated: Boolean(clerkAuth.isAuthenticated && clerkAuth.userId),
      userId: clerkAuth.userId ?? null,
      sessionClaims: (clerkAuth.sessionClaims as Record<string, unknown> | null) ?? null,
    };
  });
});

export default async function middleware(request: NextRequest, event: NextFetchEvent) {
  const hasClerkKeys = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
  );

  if (!hasClerkKeys) {
    console.error(
      '[TIA Middleware] Missing NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY or CLERK_SECRET_KEY in environment variables.'
    );
    return handleMiddlewareRequest(request);
  }

  try {
    return await clerkProtectedMiddleware(request, event);
  } catch (error) {
    console.error('[TIA Middleware] Clerk middleware invocation failed:', error);
    return handleMiddlewareRequest(request);
  }
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
