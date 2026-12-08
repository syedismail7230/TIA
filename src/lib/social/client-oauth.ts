import type { ClerkStrategyName } from './types';

export interface ExternalAccountLinkResult {
  verification?: {
    externalVerificationRedirectURL?: URL | null;
  } | null;
}

export function sanitizeSocialUiError(err: unknown, fallback: string): string {
  const raw =
    (err as { errors?: Array<{ longMessage?: string; message?: string }> })?.errors?.[0]
      ?.longMessage ||
    (err as { errors?: Array<{ message?: string }> })?.errors?.[0]?.message ||
    (err instanceof Error ? err.message : '');

  if (!raw) return fallback;

  if (/shared development credentials|additional.*scopes.*not supported/i.test(raw)) {
    return 'Extended analytics permissions require custom OAuth app credentials for this provider.';
  }

  return raw.replace(/\bclerk(?:'s)?\b/gi, 'TIA');
}

export async function linkExternalAccountWithFallback<
  TResult extends ExternalAccountLinkResult,
>(
  createExternalAccount: (params: {
    strategy: ClerkStrategyName;
    redirectUrl: string;
    additionalScopes?: string[];
  }) => Promise<TResult>,
  params: {
    strategy: ClerkStrategyName;
    redirectUrl: string;
    additionalScopes: readonly string[];
  }
): Promise<TResult> {
  try {
    return await createExternalAccount({
      strategy: params.strategy,
      redirectUrl: params.redirectUrl,
      additionalScopes: [...params.additionalScopes],
    });
  } catch (err) {
    const msg =
      (err as { errors?: Array<{ longMessage?: string; message?: string }> })?.errors?.[0]
        ?.longMessage ||
      (err as { errors?: Array<{ message?: string }> })?.errors?.[0]?.message ||
      (err instanceof Error ? err.message : '');

    if (/shared development credentials|additional.*scopes.*not supported/i.test(msg)) {
      return await createExternalAccount({
        strategy: params.strategy,
        redirectUrl: params.redirectUrl,
      });
    }

    throw err;
  }
}
